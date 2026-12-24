import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { platform, arch, cpus } from 'node:os';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const playwrightPath = process.env.QUORUM_PLAYWRIGHT || 'playwright';
const { chromium, devices } = require(playwrightPath);
const playwrightVersion = require(`${playwrightPath}/package.json`).version;
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const elapsed = start => Number((performance.now() - start).toFixed(2));
const roleExports = {
  organizer: ['start_drill', 'open_verdicts'],
  guardian: ['encrypt_answers'],
  evaluator: ['check_answers', 'evaluate_quorums'],
};
const functionNames = Object.values(roleExports).flat();
const slotNames = ['A', 'B', 'C'];
const exclusions = [];
const samples = [];
const network = new Set();
const roleEvidence = {};
const start = performance.now();
const { server, origin } = await serve();
let browser;

async function createRole(role, contexts, options = {}) {
  const context = await browser.newContext(options);
  contexts.push(context);
  const page = await context.newPage();
  const marker = randomUUID();
  page.on('request', request => network.add(`${request.method()} ${request.url()}`));
  await page.goto(`${origin}/?role=${role}`);
  const hadNoMarker = await page.evaluate(marker => {
    const hadNoMarker = sessionStorage.getItem('gate-session') === null;
    sessionStorage.setItem('gate-session', marker);
    return hadNoMarker;
  }, marker);
  assert.equal(hadNoMarker, true);
  await page.waitForFunction(() => Boolean(globalThis.gate), { timeout: 10000 });
  const evidence = await call(page, 'evidence');
  assert.equal(evidence.sessionMarker, marker);
  assert.equal(evidence.secureContext, true);
  assert.equal(evidence.role, role);
  assert.deepEqual(
    evidence.exports.filter(name => functionNames.includes(name)).sort(),
    roleExports[role].slice().sort(),
  );
  roleEvidence[role] ??= { exports: evidence.exports, secureContext: evidence.secureContext };
  return page;
}

function call(page, method, ...parameters) {
  return page.evaluate(([method, parameters]) => globalThis.gate[method](...parameters), [method, parameters]);
}

async function rejects(label, code, operation) {
  await assert.rejects(operation, new RegExp(`Error: ${code}\\b`));
  exclusions.push({ label, code });
}

async function drill(name, first, second, mode = 'standard') {
  const drillStart = performance.now();
  const contexts = [];
  try {
    const mobile = mode === 'mobile' ? devices['Pixel 7'] : {};
    const [organizer, evaluator, ...guardians] = await Promise.all([
      createRole('organizer', contexts, mobile),
      createRole('evaluator', contexts, mobile),
      ...slotNames.map(() => createRole('guardian', contexts, mobile)),
    ]);
    const markers = await Promise.all(
      [organizer, evaluator, ...guardians].map(page => call(page, 'evidence')),
    );
    assert.equal(new Set(markers.map(item => item.sessionMarker)).size, 5);
    const setup = await call(organizer, 'start');
    assert.equal(Object.hasOwn(setup.guardian, 'relin'), false);
    assert.equal(Object.hasOwn(setup.evaluator, 'publicKey'), false);
    let secondOrganizer;
    let secondSetup;

    if (mode === 'negative') {
      secondOrganizer = await createRole('organizer', contexts);
      secondSetup = await call(secondOrganizer, 'start');
      assert.notEqual(setup.guardian.manifest.keyHash, secondSetup.guardian.manifest.keyHash);
      const replacedKey = { ...setup.guardian, publicKey: secondSetup.guardian.publicKey };
      await rejects('Different organizer public key substituted', 'guardian_key_binding',
        call(guardians[0], 'seal', replacedKey, 'A', [0, 1]));
      const replacedRelin = { ...setup.evaluator, relin: secondSetup.evaluator.relin };
      await rejects('Different relinearization key substituted', 'evaluator_key_binding',
        call(evaluator, 'start', replacedRelin));
      await rejects('Out-of-domain guardian input', 'guardian_input',
        call(guardians[0], 'seal', setup.guardian, 'A', [1, 2]));
    }

    await call(evaluator, 'start', setup.evaluator);
    const submissions = await Promise.all(guardians.map((guardian, index) =>
      call(guardian, 'seal', setup.guardian, slotNames[index], [first[index], second[index]]),
    ));

    if (mode === 'negative') {
      const firstReply = submissions[0].reply;
      const wrong = await call(guardians[0], 'seal', secondSetup.guardian, 'A', [1, 1]);
      await rejects('Guardian reply encrypted in another key session', 'wrong_reply_session',
        call(evaluator, 'accept', wrong.reply));
      const same = await call(guardians[0], 'seal', setup.guardian, 'A', [first[0], second[0]]);
      for (let i = 0; i < 2; i++) {
        assert.notEqual(firstReply.ciphertexts[i], same.reply.ciphertexts[i]);
      }
      await rejects('Unexpected cleartext field', 'packet_shape',
        call(evaluator, 'accept', { ...firstReply, answers: [0, 0] }));
      await rejects('Base64 encoding invalid', 'packet_encoding',
        call(evaluator, 'accept', { ...firstReply, ciphertexts: ['!!!', firstReply.ciphertexts[1]] }));
      await rejects('Reply digest mismatches ciphertext', 'reply_digest',
        call(evaluator, 'accept', { ...firstReply, digest: '0'.repeat(64) }));
      const malformed = { ...firstReply, ciphertexts: ['AQIDBA==', firstReply.ciphertexts[1]] };
      malformed.digest = digest(JSON.stringify([
        'quorumharbor-gate-1', 'reply', malformed.id, malformed.slot, malformed.ciphertexts,
      ]));
      await rejects('Truncated binary passes envelope digest but fails Primus import', 'invalid_ciphertext',
        call(evaluator, 'accept', malformed));
      await call(evaluator, 'accept', firstReply);
      await rejects('Second ciphertext for an occupied slot', 'duplicate_or_closed',
        call(evaluator, 'accept', same.reply));
      await rejects('Evaluation with two guardians missing', 'incomplete_cohort', call(evaluator, 'evaluate'));
      await call(evaluator, 'accept', submissions[1].reply);
      await rejects('Evaluation with one guardian missing', 'incomplete_cohort', call(evaluator, 'evaluate'));
      await call(evaluator, 'accept', submissions[2].reply);
    } else {
      await Promise.all(submissions.map(({ reply }) => call(evaluator, 'accept', reply)));
    }

    const evaluation = await call(evaluator, 'evaluate');
    const notices = submissions.map(({ notice }) => notice.digest);
    assert.deepEqual(Object.keys(evaluation.result).sort(), ['ciphertexts', 'digest', 'id', 'replies']);
    assert.equal(evaluation.result.ciphertexts.length, 2);
    if (mode === 'negative') {
      await rejects('Result presented to a different secret-key session', 'wrong_result_session',
        call(secondOrganizer, 'open', evaluation.result, notices));
      await rejects('Result references a different accepted cohort snapshot', 'wrong_cohort',
        call(organizer, 'open', evaluation.result, notices.toReversed()));
      await rejects('Result digest is inconsistent', 'result_digest',
        call(organizer, 'open', { ...evaluation.result, digest: '0'.repeat(64) }, notices));
      await organizer.clock.setFixedTime(new Date(setup.guardian.manifest.expires + 1));
      await rejects('Expired result refused before decryption', 'expired_drill',
        call(organizer, 'open', evaluation.result, notices));
      // The real-time run was unexpired. Reset the injected test clock to its valid window.
      await organizer.clock.setFixedTime(new Date(setup.guardian.manifest.expires - 60000));
    }

    const opening = await call(organizer, 'open', evaluation.result, notices);
    assert.deepEqual(Object.keys(opening).sort(), ['milliseconds', 'verdicts']);
    // Independent oracle. The browser evaluator never receives the raw fixture arrays.
    const expected = [first, second].map(answers => Number(answers.filter(value => value === 1).length >= 2));
    assert.deepEqual(opening.verdicts, expected);

    if (mode === 'negative') {
      await rejects('A result cannot be opened a second time', 'already_opened',
        call(organizer, 'open', evaluation.result, notices));
      await rejects('Evaluation cannot publish twice in one drill', 'evaluator_closed',
        call(evaluator, 'evaluate'));
      await rejects('New ciphertext submitted after evaluation', 'evaluator_closed',
        call(evaluator, 'accept', submissions[0].reply));
    }

    samples.push({
      name,
      mode,
      scenarioVectors: [first, second].map(vector => vector.join('')),
      expected,
      observed: opening.verdicts,
      resultCiphertexts: evaluation.result.ciphertexts.length,
      resultCiphertextBytes: evaluation.result.ciphertexts.map(ct => Buffer.from(ct, 'base64').length),
      distinctRoleSessions: 5,
      session: setup.guardian.manifest.id,
      publicKeyFingerprint: setup.guardian.manifest.keyHash,
      milliseconds: {
        setup: setup.milliseconds,
        guardianSeals: submissions.map(submission => submission.milliseconds),
        evaluate: evaluation.milliseconds,
        open: opening.milliseconds,
        drillHarness: elapsed(drillStart),
      },
    });
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
}

function stats(values) {
  const list = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(list.length / 2);
  const median = list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2;
  return { min: Number(list[0].toFixed(2)), median: Number(median.toFixed(2)), max: Number(list.at(-1).toFixed(2)) };
}

let failure;
try {
  browser = await chromium.launch({
    executablePath: process.env.QUORUM_CHROME || undefined,
    headless: true,
    timeout: 15000,
  });
  // Three independent fresh-key passes over all eight triples in each scenario.
  for (let round = 0; round < 3; round++) {
    for (let value = 0; value < 8; value++) {
      const other = round === 0 ? value ^ 7 : (value + round) % 8;
      const bits = n => [2, 1, 0].map(index => (n >> index) & 1);
      await drill(`sweep-${round + 1}-${value.toString(2).padStart(3, '0')}`, bits(value), bits(other));
    }
  }
  await drill('malformed-and-stale', [1, 1, 0], [1, 0, 0], 'negative');
  await drill('mobile-emulation', [0, 1, 0], [1, 0, 1], 'mobile');

  assert.equal(new Set(samples.map(sample => sample.session)).size, samples.length);
  assert.equal(new Set(samples.map(sample => sample.publicKeyFingerprint)).size, samples.length);
  assert.equal(exclusions.length, 18);
  assert.equal(new Set(samples.map(sample => sample.observed.join(','))).size, 4);
  for (const entry of network) {
    const [method, url] = entry.split(' ');
    assert.equal(method, 'GET');
    assert.equal(new URL(url).origin, origin);
    assert.match(new URL(url).pathname, /^(\/|\/gate\.mjs|\/wasm\/(organizer|evaluator|guardian)\.wasm)$/);
  }
} catch (error) {
  failure = error;
} finally {
  const browserVersion = browser?.version();
  await browser?.close();
  server.close();
  await mkdir('evidence', { recursive: true });
  const wasm = {};
  for (const role of Object.keys(roleExports)) {
    const bytes = await readFile(`web/wasm/${role}.wasm`);
    wasm[role] = { bytes: bytes.length, sha256: digest(bytes) };
  }
  const evidence = {
    status: failure ? 'FAIL' : 'PASS',
    source: '15eb8a37d10edbfc63164f2474f2ebb0bd490917',
    executedAt: new Date().toISOString(),
    platform: { os: platform(), arch: arch(), cpu: cpus()[0]?.model, node: process.version, playwright: playwrightVersion, chromium: browserVersion },
    wasm,
    cases: samples,
    rejections: exclusions,
    roleEvidence,
    network: [...network].map(entry => entry.replace(origin, 'loopback')),
    runtimeMilliseconds: {
      browserSuite: elapsed(start),
      ...(samples.length ? {
        setup: stats(samples.map(sample => sample.milliseconds.setup)),
        guardianSeal: stats(samples.flatMap(sample => sample.milliseconds.guardianSeals)),
        evaluateTwoScenarios: stats(samples.map(sample => sample.milliseconds.evaluate)),
        openTwoVerdicts: stats(samples.map(sample => sample.milliseconds.open)),
        drillHarness: stats(samples.map(sample => sample.milliseconds.drillHarness)),
      } : {}),
    },
    ...(failure ? { error: failure.message } : {}),
  };
  const evidencePath = process.env.QUORUM_EVIDENCE || 'evidence/browser-run.json';
  await writeFile(evidencePath, JSON.stringify(evidence, null, 2) + '\n');
  console.log(JSON.stringify({
    status: evidence.status, drillRuns: samples.length, verdictChecks: samples.length * 2,
    rejections: exclusions.length, browser: browserVersion, timings: evidence.runtimeMilliseconds,
    ...(failure ? { error: failure.message } : {}),
  }, null, 2));
}

if (failure) throw failure;
