// Each worker loads only the corresponding pinned Primus WASM binary.
import './gate.mjs';
let queue = Promise.resolve();
globalThis.addEventListener('message', ({ data }) => {
  queue = queue.then(async () => {
    try {
      if (!Object.hasOwn(globalThis.gate, data.method)) throw new Error('role_operation');
      const result = await globalThis.gate[data.method](...data.args);
      globalThis.postMessage({ id: data.id, result });
    } catch (error) {
      globalThis.postMessage({ id: data.id, error: error.message });
    }
  });
});

globalThis.postMessage({ ready: true });
