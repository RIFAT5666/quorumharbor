# Security and trust model

QuorumHarbor is a synthetic readiness rehearsal. The example parameters were copied from an upstream functional test fixture, with no independently validated security level, parameter analysis or decryption failure bound. Do not use it for actual wallet recovery or sensitive information.

## Use boundary

The only inputs are an assigned slot and two imaginary yes/no answers. A satisfied verdict means at least two synthetic bit reports satisfied that scenario under the intended circuit. No wallet possession, credential validity, real availability or recoverability is established. No wallet connection, blockchain transaction, external compute service or fund transfer occurs.

## Trust boundaries

- Trust the delivered application code, browser environment and devices. The organizer's secret stays in its dedicated WASM worker. Closing the tab loses the key. Closing the worker is not a certified memory-wipe guarantee.
- Guardians send ciphertexts directly to the evaluator. Only separate digest notices are routed to the organizer. Anyone who obtains both the organizer secret and guardian packets may attempt to decrypt individual answers. Organizer and evaluator must not collude.
- Guardian signing keys are generated in the guardian worker and are non-extractable. Only public registration and signatures leave that worker. Guardian inputs are self-reports. A modified client can bypass the UI and bit restrictions. There is no zero-knowledge proof that a ciphertext encrypts a bit. The evaluator is trusted for correct circuit execution and accepted inputs; a malicious evaluator could produce other well-formed ciphertexts. The organizer's shape and digest checks do not certify evaluation.
- Session metadata, slot participation, timing and packet lengths are visible to parties handling the relevant envelopes. SHA-256 digests check consistency and order. ECDSA P-256 signatures authenticate the signed digest, slot and policy context against the registered session key. Registration proofs establish possession of the signing key. A trusted organizer must confirm the sender and slot through an agreed authenticated channel, then securely deliver the roster to the evaluator. Signing does not establish a real-world identity or bind raw BFV ciphertext to a specific encryption key cryptographically.
- Expiry is a local clock check. One evaluation and one opening are enforced in normal role instances, but a modified or restarted client can circumvent workflow restrictions. Keep the rehearsal purpose and cohort fixed. Use fresh keys for independent rehearsals and avoid adaptive queries. Aggregate bits can reveal individual information with side knowledge; knowing one ready and one not-ready answer discloses the remaining answer from the majority bit.
- Final exports contain session ID, fixed policy and scenario names, opened time, expiry, guided/manual mode, two outcomes, aggregate-derived coordination recommendations and limitations. No answers, counts, keys, ciphertexts or guardian identifiers are included. Comparison data is held only in the current browser tab session. Handle exported reports according to the group's agreed disclosure boundary.

## Verification scope

Cryptographic functional correctness is established for the tested synthetic inputs and pinned fixtures. There is no independently certified remote computation, verified participant identity, formal adversarial analysis or claim of production-grade wallet security. The static host serves the application; it does not execute or certify evaluations. The browser itself must support WebAssembly, Web Workers and Web Crypto.
