# Confidential computation architecture

The static app serves HTML, CSS, JavaScript and three role-specific WASM binaries. The site does not receive rehearsal packets. Participants transfer JSON files through an agreed authenticated channel.

```mermaid
flowchart TD
  O[Organizer worker: secret key] -->|public context and encryption key| GA[Guardian A worker]
  O -->|public context and encryption key| GB[Guardian B worker]
  O -->|public context and encryption key| GC[Guardian C worker]
  O -->|public context and relinearization key| E[Evaluator worker]
  GA -->|2 encrypted responses| E
  GB -->|2 encrypted responses| E
  GC -->|2 encrypted responses| E
  GA -.->|digest notice| O
  GB -.->|digest notice| O
  GC -.->|digest notice| O
  E -->|2 encrypted verdicts and cohort manifest| O
  O --> R[2 policy verdicts and minimized report]
```

## Genuine BFV operations

The Rust wrapper under `QuorumHarbor-Feasibility/src/lib.rs` calls upstream `primus_bfv` at `15eb8a37d10edbfc63164f2474f2ebb0bd490917`. The bundled upstream archive SHA-256 is `53a001382fb603d0a1b3b10b403ef9329f67ea2024fa5115de2ac1cb149ad07f`. The source archive, lockfile, licenses and reproducible role build script remain bundled. No source patch was applied to Primus. The initial feasibility archive was validated against all 23 listed entries before the product was built. The three public role modules are identical to those in the checkpoint.

Each guardian uses a public key and fresh browser Web Crypto randomness to encrypt a constant polynomial for each answer. The circuit for each triple is `ab + c × (a + b − 2ab)`. When both a and b are ready, it returns one. When exactly one is ready, the result equals c. When neither is ready, the result is zero. The two depth-two circuits execute four BFV ciphertext multiplications with relinearization, ciphertext add/subtract, and scaling by two. The evaluator produces two 1,224-byte verdict ciphertexts. Opening uses the organizer-only binary. The code checks each bit and zero padding.

| Experimental configuration | Value |
|---|---|
| Ring degree | 32 |
| Plaintext modulus | 193 |
| Ciphertext primes | 1,125,899,906,826,241 and 1,125,899,906,629,633 |
| Error distribution | Gaussian, standard deviation 0.849 |
| Secret distribution | Sparse ternary |
| Multiplication | Exact backend, level zero, radix log base 8 |
| Bounded import allowance | 32,768 words |

See [pinned official BFV docs](https://github.com/primus-labs/primus-fhe/blob/15eb8a37d10edbfc63164f2474f2ebb0bd490917/crates/primus_bfv/README.md) and [official multiplication fixture](https://github.com/primus-labs/primus-fhe/blob/15eb8a37d10edbfc63164f2474f2ebb0bd490917/crates/primus_bfv/examples/ciphertext_multiplication.rs).

## Role and session isolation

- `public/role-worker.mjs` creates one worker per role and serializes operation requests. It sends an explicit readiness handshake when the corresponding module is loaded. `public/gate.mjs` implements the checkpoint's validated envelope and WASM interface, with a 24-hour local session expiry. The role-specific binary is selected by worker URL.
- The UI creates a fresh organizer worker for each rehearsal. Organizer secret material remains in WASM memory. The app sends public setup and reads final verdicts only. Worker termination is not certified memory erasure.
- Each manual guardian portal is opened in an independent browser context and imports only public invitation material. It seals the synthetic bits and clears the UI inputs. It exports a ciphertext reply for the evaluator and an independent digest notice for the organizer.
- The evaluator accepts exactly one packet per A/B/C slot, refuses incomplete cohorts and recomputation, and runs only the evaluator binary. It exports the encrypted result and closes its worker.
- The organizer verifies matching notices in slot order, session expiry and result consistency, and then performs the one permitted opening. The organizer worker closes after opening. The comparison view stores at most eight minimized reports in the tab's `sessionStorage`. No secret key is persisted.
- The guided example uses public synthetic fixture values in one tab and five role workers. The manual product test uses five independently isolated browser contexts and the real exported files.

## Packet boundaries

Each file is an exact JSON envelope with `format`, `kind` and `payload`. Imports are bounded to 512 KiB; inner serialized objects are bounded to 65,536 bytes. Keys, session manifest, reply digests, cohort order and result integrity are bound by SHA-256 equality checks. The manifest contains fresh random nonce, public context hashes, fixed scenario policy, expiry, and session identifier. A manual organizer notice adds the ID to the checkpoint's slot/digest pair. Result import checks the notice manifest and digest before invoking the organizer's strict checks. The evaluator performs Primus ciphertext import checks, slot uniqueness and exact cohort size. These consistency checks are not signatures or proofs.

The application has no runtime external library service or developer hub dependency. Free static hosting is sufficient. The build uses Node's standard library only.
