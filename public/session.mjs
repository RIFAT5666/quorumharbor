export const slots = ['A', 'B', 'C'];
export const scenarios = [
  { id: 'routine-contact', name: 'Routine contact', description: 'Could you respond through your agreed everyday contact channel?' , icon: 'sun' },
  { id: 'primary-channel-unavailable', name: 'Primary channel unavailable', description: 'Could you coordinate through the backup contact plan if the usual channel was unavailable?' , icon: 'cloud' },
];
export class RoleClient {
  constructor(role) {
    this.worker = new Worker(new URL(`./role-worker.mjs?role=${role}`, import.meta.url), { type: 'module' });
    this.pending = new Map();
    this.sequence = 0;
    this.ready = new Promise((resolve, reject) => {
      this.resolveReady = resolve;
      this.rejectReady = reject;
      this.readyTimer = setTimeout(() => reject(new Error('role_worker_timeout')), 15000);
    });
    // The module worker awaits WASM instantiation before attaching its message listener.
    // Await the explicit ready handshake to avoid losing early messages.
    this.worker.addEventListener('message', ({ data }) => {
      if (data.ready) { clearTimeout(this.readyTimer); this.resolveReady(); return; }
      const request = this.pending.get(data.id);
      if (!request) return;
      this.pending.delete(data.id);
      if (data.error) request.reject(new Error(data.error));
      else request.resolve(data.result);
    });
    this.worker.addEventListener('error', event => {
      const error = new Error(event.message || 'role_worker_failed');
      this.failure = error;
      clearTimeout(this.readyTimer); this.rejectReady(error);
      for (const request of this.pending.values()) request.reject(error);
      this.pending.clear();
    });
  }
  async call(method, ...args) {
    await this.ready;
    if (this.failure) return Promise.reject(this.failure);
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, method, args });
    });
  }
  close() {
    clearTimeout(this.readyTimer);
    this.worker.terminate();
    this.failure = new Error('session_closed');
    for (const request of this.pending.values()) request.reject(this.failure);
    this.pending.clear();
  }
}
export function envelope(kind, payload) {
  return { format: 'quorumharbor-2', kind, payload };
}
export async function readPacket(file, kind) {
  if (!file || file.size > 512 * 1024 || file.size === 0) throw new Error('file_size');
  let packet;
  try { packet = JSON.parse(await file.text()); } catch { throw new Error('file_json'); }
  if (!packet || Object.keys(packet).sort().join(',') !== 'format,kind,payload' || packet.format !== 'quorumharbor-2' || packet.kind !== kind || !packet.payload || typeof packet.payload !== 'object') throw new Error('file_kind');
  return packet.payload;
}
export function findings(verdicts) {
  if (!verdicts || verdicts.length!==2) return [];
  return [verdicts[0] ? 'Agree a repeat date for the routine contact drill.' : 'Review shared contact instructions and schedule another routine practice.', verdicts[1] ? 'Keep the backup coordination plan documented and arrange a fresh rehearsal when it changes.' : 'Agree on a backup communication route and practice it as a group.'];
}
export function createReport(manifest, verdicts, openedAt, mode) {
  if (!Array.isArray(verdicts) || verdicts.length !== 2 || !verdicts.every(bit => bit === 0 || bit === 1)) throw new Error('invalid_verdict');
  return {
    product: 'QuorumHarbor', version: 2, type: 'Synthetic recovery readiness rehearsal',
    sessionId: manifest.id, policy: '2-of-3', mode, expiresAt: new Date(manifest.expires).toISOString(), openedAt,
    scenarios: scenarios.map((scenario, i) => ({ scenario: scenario.name, outcome: verdicts[i] ? 'Policy satisfied' : 'Policy not satisfied' })),
    recommendations: findings(verdicts),
    limitations: ['Synthetic self-reports only; no wallet keys, recovery or transactions.', 'Experimental Primus parameters. No production security assurance.', 'Honest roles and organizer–evaluator non-collusion assumed. Registered signing keys authenticate packets, not real-world identity or truthful responses. Evaluation is not independently certified.', 'Aggregate results can reveal information through side knowledge and comparison.'],
  };
}
export function download(data, name, mime = 'application/json') {
  const url = URL.createObjectURL(new Blob([mime === 'application/json' ? JSON.stringify(data, null, 2) : data], { type: mime }));
  const link = document.createElement('a'); link.href = url; link.download = name;
  link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
