# Verification evidence

## Preserved feasibility results

The provided checkpoint baseline and independent source rebuild each recorded 26 encrypted drills, 52/52 verdicts matched to a plaintext reference, 18/18 expected rejections, and all four possible pairs of verdicts. A clean source rebuild with Rust 1.100.1 produced byte-identical role WASM binaries. The baseline evidence is preserved in `QuorumHarbor-Feasibility/evidence/browser-run.json` and `rebuild-check.json`; see the separate build logs.

## Release replay

The checkpoint archive SHA-256 is `314fd4965e1116b68c3bbb31aa053130a5edfb94ecd9d9de6fc1261c3a9aa2fb`. All 23 entries in its checksum manifest passed before integration. The unmodified browser harness was replayed locally with Chrome 159 and Node 26: **26 drills, 52/52 verdict checks, 18/18 rejections**. The evidence is `QuorumHarbor-Feasibility/evidence/replay.json`. This replay used the prebuilt modules; no new Rust compiler run was required.

| Role | SHA-256 |
|---|---|
| Organizer | `15c10fd2884265a59bc33e984ce388fa28ccf44d35a1f6feeb10be210aa3f224` |
| Guardian | `54a1f799577f2fa80364095083f96ab9abf30a44e807dc545bb029df7c4d293b` |
| Evaluator | `847009b4540b1cbeafaa737e91f88003ea5fbfa42108648ff91219c072c572e1` |

The product test, `tests/product-test.mjs`, exercises real exported files across five independent browser contexts, duplicate reply and digest rejection, invalid result consistency rejection, incomplete cohort gating, mixed threshold results, minimized export, milestones, guided execution, independent comparison, introduction and network interactions, desktop and Pixel 7 emulation with reduced motion. Results and screenshots are under `evidence/`. The local static server uses production-equivalent CSP. Physical mobile hardware and independent browser engines are outside these runs.

Prior release production test: **15/15 product workflow checks passed** at [quorumharbor.vercel.app](https://quorumharbor.vercel.app/), using Chrome 159 with separate profiles and Pixel 7 emulation. Prior evidence is available at the preserved release commit `fe3d39b78d69c2fcc262b797d0a426f8396af5db`. The current [production evidence](../evidence/production-test.json) records all 21 redesigned checks and four actual production screenshots. The deployed role WASM files were downloaded from the production origin and each was byte-identical to the corresponding verified local binary.

The public release build is deterministic for identical input files and verifies role-binary hashes against the checkpoint. It can be deployed on a free static host. The original supplied report and administrative discovery materials are preserved locally and excluded from public Git. Because the original checkpoint checksum list includes the locally held report, public source verification should use `docs/source-checksums.txt` from within `QuorumHarbor-Feasibility`.

## Version 2 authenticated envelopes

The unchanged cryptographic gate evidence remains under `QuorumHarbor-Feasibility/evidence/`. Version 2 adds 13 independent Web Crypto signing checks and 21 browser workflow checks. These exercise valid registration and signing, non-extractable private keys, stale and changed policy/session/slot/digest rejection, unregistered and replacement keys, altered proof and ciphertext rejection, duplicate replies, five independent browser contexts, aggregate-only reports, keyboard navigation, reduced motion and mobile emulation. See `evidence/signing-test.json`, `evidence/product-test.json` and the updated production evidence.

The live version 2 static build matched all 16 asset hashes and the three checkpoint WASM binaries. Production recorded 21/21 workflow checks on Chrome 159, separately from the 13/13 independent signing checks. Two consecutive static build manifests matched.
