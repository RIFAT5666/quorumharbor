# QuorumHarbor

![QuorumHarbor wordmark](public/brand/wordmark.png)

**Recovery readiness, without revealing the details.**

QuorumHarbor lets three guardians independently rehearse an imaginary wallet recovery plan. A separate evaluator runs two genuine Primus BFV 2-of-3 majority circuits over encrypted answers. The organizer opens only the two policy verdicts.

Each guardian also generates a non-extractable ECDSA P-256 signing key. The organizer registers one public key per slot using an agreed authenticated channel. The evaluator verifies the signed ciphertext digest and session binding before accepting a reply. The two scenarios are routine contact and failure of the primary communication channel. A useful result is a group that meets the routine policy and falls short of the fallback policy, prompting the group to reconsider how it would coordinate.

> Synthetic self-reports only. Keep all seed phrases, wallet keys and recovery information outside QuorumHarbor. The experimental library and parameters have no production security assurance. A satisfied policy establishes only a result over the rehearsal inputs.

## Try it

**[Open QuorumHarbor](https://quorumharbor.vercel.app/)** · [Submission PDF](QuorumHarbor.pdf) · [Production test evidence](evidence/production-test.json)

![Actual production desktop](evidence/production-desktop.png)

Run the guided example in the Studio. It generates fresh encryption and signing keys, launches five independent role workers, registers three public keys, encrypts and signs three synthetic fixture pairs, computes the ciphertext majority circuits, and opens two verdicts. Expected outcomes: routine policy satisfied; primary channel unavailable policy not satisfied. The fixed fixture is intentionally public; this same-tab mode demonstrates functionality, while manual mode uses independent browser sessions.

For independent browser handoffs, see [Reviewer workflow](docs/reviewer.md). For implementation details and provenance, see [Architecture](docs/architecture.md), [Security and trust](docs/security.md), and [Verification](docs/verification.md).

## Local run

Use Node.js 24 or newer and a modern Chromium browser. No hosted service, blockchain, API credentials, database or Developer Hub project is required.

```sh
npm run build
npm start
```

Open `http://127.0.0.1:4173`. The production build verifies byte-for-byte that the three release WASM modules match the original checkpoint and emits `dist/SHA256SUMS`. HTTP on loopback and HTTPS deployments provide the secure context required by Web Crypto.

## Reproduce tests

```sh
cd QuorumHarbor-Feasibility
npm install --ignore-scripts --no-package-lock
npx playwright install chromium
QUORUM_EVIDENCE=evidence/replay.json npm test
cd ..
npm run build
npm test
node tests/signing-test.mjs
```

Set `QUORUM_CHROME` to your installed Chrome binary when using it instead of bundled Chromium. The product test uses installed Chrome at the standard macOS path when available or Playwright Chromium otherwise. Override the path with `QUORUM_CHROME`. Test outputs are synthetic and saved under `evidence/`. To test a deployed origin, run `QUORUM_ORIGIN=https://your-production-origin npm test`.

## Primus integration

The organizer, guardian and evaluator WASM modules contain unmodified upstream `primus_bfv` 0.1.0 at the pinned revision [`15eb8a37d10edbfc63164f2474f2ebb0bd490917`](https://github.com/primus-labs/primus-fhe/tree/15eb8a37d10edbfc63164f2474f2ebb0bd490917). For each scenario the evaluator computes `ab + c(a+b-2ab)` using two ciphertext multiplications with relinearization. Four total ciphertext multiplications produce two encrypted verdicts. The organizer validates the decrypted constant coefficients are bits and the remaining coefficients are zero. See the portable [feasibility checkpoint](QuorumHarbor-Feasibility/README.md) for the Rust wrapper and source rebuild instructions.

The release uses the verified checkpoint binaries without changing the circuit or cryptographic fixture. The product transport extends the rehearsal expiry from three minutes to 24 hours for manual handoffs and runs the role bridge in dedicated Web Workers. Version 2 uses signed application envelopes. Original checkpoint `fe3d39b78d69c2fcc262b797d0a426f8396af5db` preserves the prior product workflow.

## Release evidence

The supplied feasibility gate was independently replayed: 26 encrypted drills, 52/52 correct verdicts and 18/18 expected rejections. The redesigned workflow verifies signed handoffs, public-key registration, aggregate-only coordination findings and mobile navigation. The test suite passed 13/13 independent signing checks and 21/21 live product checks. The three production binaries matched the checkpoint byte-for-byte. View [desktop results](evidence/production-results.png), [mobile studio](evidence/production-mobile.png), and [mobile results](evidence/production-mobile-results.png).

## Attribution

Project owner and collaborator release namespace: `RIFAT5666`. The concept, discovery research, original feasibility wrapper, test fixtures and prior evidence were provided by the project owner and research collaborator. This product UI, workflow integration, design, packaging and release verification were developed in the independent QuorumHarbor workspace with Codex assistance. Primus Labs authored the bundled upstream FHE implementation; dual-license notices are included in `QuorumHarbor-Feasibility/vendor/`. The original checkpoint was supplied with permission for reuse. Local administrative research materials are kept outside the public release.
