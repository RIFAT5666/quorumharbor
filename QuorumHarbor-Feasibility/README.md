# QuorumHarbor feasibility checkpoint

Use this directory in an isolated workspace. It contains a synthetic feasibility harness, public Primus source and three prebuilt role modules. It has no product UI or wallet interaction. See `evidence/browser-run.json` for per-drill timings, verdicts, rejection assertions, module hashes and role export lists.

## Replay the bundled modules

You need Node.js 24 and Playwright 1.62.1. Install the packages and browser locally in the extracted workspace, then run the complete gate.

```sh
npm install --ignore-scripts --no-package-lock
npx playwright install chromium
QUORUM_EVIDENCE=evidence/replay.json npm test
```

You can instead set `QUORUM_CHROME` to a locally installed Chrome executable and `QUORUM_PLAYWRIGHT` to a local Playwright package directory. To keep the recorded baseline intact, set `QUORUM_EVIDENCE=evidence/replay.json` when running. The suite checks three passes through all eight input combinations in each scenario, a dedicated boundary and error drill, and one Chrome mobile-emulation case. It starts a static server on an ephemeral loopback port and closes it after the test. The host must permit local socket binding and browser launch. It needs no network after browser dependencies are installed.

## Rebuild the role modules

Use Rust 1.100.1 and its `wasm32-unknown-unknown` target to match the recorded build. If needed, install that toolchain and target first. In a fresh extracted checkpoint:

```sh
./prepare-upstream.sh
cargo +1.100.1 fetch --locked
rustup run 1.100.1 ./build.sh --offline
QUORUM_EVIDENCE=evidence/rebuild-check.json npm test
```

The source preparation verifies the enclosed GitHub archive's SHA-256, then extracts the exact official commit to `upstream/`. It never patches Primus. The Rust lockfile pins transitive crate versions. Chrome and compiler versions, OS, CPU and local source paths can affect timings or binary hashes. Compare verdicts and rejection coverage when rebuilding elsewhere.

## Role handoff

The test driver creates five separate browser contexts for each drill. The organizer sends a public invitation and separate evaluator setup. Each guardian context gets just its own synthetic two-bit fixture and encrypts it in its own WASM instance. The evaluator context receives the three ciphertext packets and public evaluation material. It sends two ciphertexts to the organizer. The driver sends each guardian's digest notice separately to the organizer. The organizer opens the result locally and exposes two Boolean verdicts. The plaintext oracle is held by the Node test process and never passed to the evaluator. The test harness automates transfers using serialized inputs across contexts. A product file UI would use this same packet contract.

Participant identifiers, timing, packet sizes and cohort digests are metadata. The prototype has no proof of vote validity, ciphertext provenance or honest evaluation. Only use synthetic inputs. See the feasibility report for custody, inference and integrity limits.

Primus Labs authored the bundled Primus FHE source. Its dual-license notices are preserved in `vendor/`. The application gate, fixture scenarios and browser test code are specific to QuorumHarbor.
