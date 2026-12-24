# Independent reviewer workflow

## Guided run

1. Open the app. Skip the introduction or replay it using **How it works**.
2. Choose **Run guided example**. The product starts a fresh encryption session, seals answers in three fresh guardian workers, accepts the three ciphertext pairs in a separate evaluator worker, runs both encrypted majority circuits, and opens the two verdict bits in the organizer worker.
3. Verify that routine contact is satisfied and primary channel unavailable is not satisfied. The six milestone states reflect real operations. Export the readiness report as HTML or JSON.
4. Start another rehearsal and run the guided example again. Compare the two independently generated session IDs and final outcomes in **Compare rehearsals**.

The guided fixture is public for reproducibility. Use the manual path to exercise genuinely independent browser profiles.

## Manual run with separate browser contexts

1. Organizer: create a rehearsal and initialize encryption. Keep the tab open, and download **Guardian invitation** and **Evaluator setup**. Share only the invitation with guardians. Send evaluator setup to the designated evaluator. The session expires locally after 24 hours.
2. Open three separate browser sessions (one per guardian) and the evaluator in a fourth. Use the Guardian portal and Evaluator links in the site header. The organizer stays in its original session.
3. Each guardian imports the invitation, chooses their agreed slot and imaginary bits. For the boundary test use A ready/ready, B ready/not ready, C not ready/not ready. Encrypt both answers. Send each **Encrypted reply** to the evaluator and each **Digest notice** to the organizer. Never route individual ciphertext packets to the organizer.
4. Evaluator imports setup and all three sealed replies. Check that evaluation stays disabled before all three slots arrive. Try importing a duplicate of the first reply and observe a rejection. Evaluate both policies and export the encrypted result.
5. Organizer imports the three notices (any order) and the encrypted result. Open the two final verdicts locally. Expected result: satisfied / not satisfied. Download the minimized report. Verify it contains two outcomes and no individual answers, counts, keys or ciphertexts.
6. For the opposite mixed outcome, repeat in a fresh session with A not ready/ready, B ready/not ready, C not ready/ready. Expected result: not satisfied / satisfied. The two reports can be compared in the original organizer tab.

## Source reproduction

See the preserved feasibility harness README. A fresh source rebuild requires Rust 1.100.1 with `wasm32-unknown-unknown` and the locked public Cargo crates. The existing checkpoint proof contains the byte-identical rebuild result. To build the release using the supplied verified modules, `npm run build` is sufficient. See the test commands in the root README.

No account, wallet or Developer Hub project is needed to run the product. Use synthetic inputs only.
