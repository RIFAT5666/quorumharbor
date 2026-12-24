const version = 'quorumharbor-gate-1';
const scenarios = ['routine-contact', 'primary-channel-unavailable'];
const slots = ['A', 'B', 'C'];
const encoder = new TextEncoder();
const maximumObjectBytes = 65536;
const role = new URL(location.href).searchParams.get('role');

function requireThat(condition, code) {
  if (!condition) throw new Error(code);
}

function hasKeys(object, keys) {
  return object && typeof object === 'object'
    && Object.keys(object).sort().join(',') === keys.slice().sort().join(',');
}

const hex = (value, length) => typeof value === 'string'
  && value.length === length && /^[\da-f]+$/.test(value);

async function hash(value) {
  const bytes = encoder.encode(JSON.stringify(value));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
}

function encode(bytes) {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

function decode(text) {
  requireThat(typeof text === 'string' && text.length > 0
    && text.length <= 4 * Math.ceil(maximumObjectBytes / 3), 'packet_encoding');
  let binary;
  try {
    binary = atob(text);
  } catch {
    throw new Error('packet_encoding');
  }
  requireThat(binary.length <= maximumObjectBytes && btoa(binary) === text, 'packet_encoding');
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

function pack(parts) {
  const bytes = new Uint8Array(parts.reduce((length, part) => length + part.length + 4, 0));
  const view = new DataView(bytes.buffer);
  let offset = 0;
  for (const part of parts) {
    view.setUint32(offset, part.length, true);
    bytes.set(part, offset + 4);
    offset += 4 + part.length;
  }
  return bytes;
}

function unpack(bytes, count) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts = [];
  let offset = 0;
  for (let index = 0; index < count; index++) {
    requireThat(offset + 4 <= bytes.length, 'wasm_framing');
    const size = view.getUint32(offset, true);
    offset += 4;
    requireThat(size > 0 && offset + size <= bytes.length, 'wasm_framing');
    parts.push(bytes.subarray(offset, offset + size));
    offset += size;
  }
  requireThat(offset === bytes.length, 'wasm_framing');
  return parts;
}

requireThat(['organizer', 'guardian', 'evaluator'].includes(role), 'role');
let instance;
const compiled = await WebAssembly.compileStreaming(fetch(new URL(`./wasm/${role}.wasm`, import.meta.url)));
instance = await WebAssembly.instantiate(compiled, {
  quorum_entropy: {
    fill(pointer, length) {
      crypto.getRandomValues(new Uint8Array(instance.exports.memory.buffer, pointer, length));
    },
  },
});

function invoke(operation, bytes = new Uint8Array(), rejection = 'wasm_rejected') {
  const wasm = instance.exports;
  const pointer = wasm.reserve(bytes.length);
  if (bytes.length > 0) {
    requireThat(pointer !== 0, 'packet_size');
    new Uint8Array(wasm.memory.buffer, pointer, bytes.length).set(bytes);
  }
  requireThat(wasm[operation]() === 1, rejection);
  return new Uint8Array(wasm.memory.buffer, wasm.output_pointer(), wasm.output_size()).slice();
}

const manifestValues = manifest => [
  manifest.version, manifest.nonce, manifest.policy, manifest.scenarios, manifest.expires,
  manifest.contextHash, manifest.keyHash, manifest.relinHash,
];

export async function validateManifest(manifest) {
  requireThat(hasKeys(manifest, [
    'version', 'nonce', 'policy', 'scenarios', 'expires', 'contextHash', 'keyHash', 'relinHash', 'id',
  ]) && manifest.version === version && manifest.policy === '2-of-3'
    && JSON.stringify(manifest.scenarios) === JSON.stringify(scenarios)
    && hex(manifest.nonce, 32)
    && [manifest.contextHash, manifest.keyHash, manifest.relinHash, manifest.id]
      .every(value => hex(value, 64))
    && Number.isSafeInteger(manifest.expires), 'manifest_shape');
  requireThat(manifest.id === await hash(manifestValues(manifest)), 'manifest_digest');
  requireThat(Date.now() < manifest.expires, 'expired_drill');
}

function ciphertexts(value) {
  requireThat(Array.isArray(value) && value.length === 2, 'packet_shape');
  return value.map(decode);
}

const replyValues = reply => [version, 'reply', reply.id, reply.slot, reply.ciphertexts];
const resultValues = result => [version, 'result', result.id, result.replies, result.ciphertexts];

let activeManifest;
let evaluationSetup;
let opened = false;
let evaluated = false;
const replies = new Map();

const methods = {
  organizer: {
    async start() {
      const start = performance.now();
      const [context, publicKey, relin] = unpack(invoke('start_drill'), 3).map(encode);
      const manifest = {
        version,
        nonce: crypto.randomUUID().replaceAll('-', ''),
        policy: '2-of-3',
        scenarios,
        expires: Date.now() + 24 * 60 * 60 * 1000,
        contextHash: await hash(context),
        keyHash: await hash(publicKey),
        relinHash: await hash(relin),
      };
      manifest.id = await hash(manifestValues(manifest));
      activeManifest = manifest;
      return {
        guardian: { manifest, context, publicKey },
        evaluator: { manifest, context, relin },
        milliseconds: performance.now() - start,
      };
    },
    async open(result, expectedReplies) {
      const start = performance.now();
      requireThat(hasKeys(result, ['id', 'replies', 'ciphertexts', 'digest']), 'result_shape');
      requireThat(result.id === activeManifest.id, 'wrong_result_session');
      await validateManifest(activeManifest);
      requireThat(!opened, 'already_opened');
      requireThat(Array.isArray(expectedReplies) && expectedReplies.length === 3
        && expectedReplies.every(value => hex(value, 64))
        && JSON.stringify(result.replies) === JSON.stringify(expectedReplies), 'wrong_cohort');
      const encrypted = ciphertexts(result.ciphertexts);
      requireThat(result.digest === await hash(resultValues(result)), 'result_digest');
      requireThat(!opened, 'already_opened');
      const verdicts = Array.from(invoke('open_verdicts', pack(encrypted), 'invalid_verdict'));
      opened = true;
      return { verdicts, milliseconds: performance.now() - start };
    },
  },
  guardian: {
    async seal(setup, slot, answers) {
      const start = performance.now();
      requireThat(hasKeys(setup, ['manifest', 'context', 'publicKey']), 'guardian_setup');
      await validateManifest(setup.manifest);
      requireThat(slots.includes(slot) && Array.isArray(answers)
        && answers.length === 2 && answers.every(bit => bit === 0 || bit === 1), 'guardian_input');
      const context = decode(setup.context);
      const key = decode(setup.publicKey);
      requireThat(setup.manifest.contextHash === await hash(setup.context)
        && setup.manifest.keyHash === await hash(setup.publicKey), 'guardian_key_binding');

      const input = pack([context, key, Uint8Array.from(answers)]);
      let encrypted;
      try {
        encrypted = unpack(invoke('encrypt_answers', input), 2).map(encode);
      } finally {
        input.fill(0);
      }
      const reply = { id: setup.manifest.id, slot, ciphertexts: encrypted };
      reply.digest = await hash(replyValues(reply));
      return { reply, notice: { slot, digest: reply.digest }, milliseconds: performance.now() - start };
    },
  },
  evaluator: {
    async start(setup) {
      requireThat(!evaluationSetup && hasKeys(setup, ['manifest', 'context', 'relin']), 'evaluator_setup');
      await validateManifest(setup.manifest);
      const context = decode(setup.context);
      const relin = decode(setup.relin);
      requireThat(setup.manifest.contextHash === await hash(setup.context)
        && setup.manifest.relinHash === await hash(setup.relin), 'evaluator_key_binding');
      evaluationSetup = { manifest: setup.manifest, context, relin };
    },
    async accept(reply) {
      requireThat(evaluationSetup && !evaluated, 'evaluator_closed');
      requireThat(hasKeys(reply, ['id', 'slot', 'ciphertexts', 'digest']), 'packet_shape');
      requireThat(reply.id === evaluationSetup.manifest.id, 'wrong_reply_session');
      requireThat(slots.includes(reply.slot), 'unknown_slot');
      await validateManifest(evaluationSetup.manifest);
      const encrypted = ciphertexts(reply.ciphertexts);
      requireThat(reply.digest === await hash(replyValues(reply)), 'reply_digest');
      invoke('check_answers', pack([evaluationSetup.context, ...encrypted]), 'invalid_ciphertext');
      requireThat(!evaluated && !replies.has(reply.slot), 'duplicate_or_closed');
      replies.set(reply.slot, { encrypted, digest: reply.digest });
    },
    async evaluate() {
      const start = performance.now();
      requireThat(evaluationSetup && !evaluated, 'evaluator_closed');
      requireThat(replies.size === slots.length, 'incomplete_cohort');
      await validateManifest(evaluationSetup.manifest);
      requireThat(!evaluated, 'evaluator_closed');
      const selected = slots.map(slot => replies.get(slot));
      const input = pack([
        evaluationSetup.context, evaluationSetup.relin, ...selected.flatMap(reply => reply.encrypted),
      ]);
      const ciphertexts = unpack(invoke('evaluate_quorums', input), 2).map(encode);
      evaluated = true;
      const result = {
        id: evaluationSetup.manifest.id,
        replies: selected.map(reply => reply.digest),
        ciphertexts,
      };
      result.digest = await hash(resultValues(result));
      return { result, milliseconds: performance.now() - start };
    },
  },
};

globalThis.gate = Object.assign(methods[role], {
  evidence() {
    return {
      role,
      exports: WebAssembly.Module.exports(compiled).map(item => item.name).sort(),
      sessionMarker: globalThis.sessionStorage?.getItem('gate-session') ?? null,
      secureContext: isSecureContext,
    };
  },
});
