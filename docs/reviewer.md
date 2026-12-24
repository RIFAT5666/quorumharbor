# Independent reviewer workflow

## Guided run

1. Open the app. Select **Try an example** from the integrated homepage.
2. The product starts a fresh encryption session, registers three fresh public signing keys, seals and signs answers in three fresh guardian workers, accepts the three ciphertext pairs in a separate evaluator worker, runs both encrypted majority circuits, and opens the two verdict bits in the organizer worker.
3. Verify that routine contact is satisfied and primary channel unavailable is not satisfied. The six milestone states reflect real operations. Export the readiness report as HTML or JSON.
4. Start another rehearsal and run the guided example again. Compare the two independently generated session IDs and final outcomes in **Compare rehearsals**.

The guided fixture is public for reproducibility. Use the manual path to exercise genuinely independent browser profiles.

## Manual run in separate browser contexts

1. Organizer: create a rehearsal, initialize its private context and download a guardian invitation. Keep this tab open. Agree guardian slots A, B and C and a trusted channel.
2. Open three independent guardian portals. Each guardian imports the invitation, selects their slot and creates a signing key. Export the public registration and confirm the assigned sender/slot with the organizer through the agreed channel. The organizer imports the three registrations. A duplicate or replacement registration is rejected.
3. Organizer exports the evaluator setup containing the complete registered key roster. Send it to the separate evaluator. The evaluator imports the file and verifies the three proof-of-possession registrations.
4. Each guardian answers the two imaginary scenarios. Use A ready/ready, B ready/not ready and C not ready/not ready. Click Seal and sign answers. Send the signed encrypted reply directly to the evaluator and the separate signed notice to the organizer.
5. Evaluator imports all three signed replies, verifies their signatures against the registered roster, then computes the encrypted policies. Before all three arrive, evaluation stays disabled. Export the encrypted result to the organizer.
6. Organizer imports all three signed notices, then the result, and opens the two outcomes. Expected result is satisfied / not satisfied. Save the minimized HTML or JSON report, which also contains aggregate-only coordination steps.
7. Start another rehearsal in the same organizer tab to compare independent outcomes. For the opposite mixed result, use A not ready/ready, B ready/not ready and C not ready/ready.

For signing-specific rejection evidence, run `node tests/signing-test.mjs` and `npm test` after building. The browser suite constructs a valid signature from an unauthorized replacement key, alters a registration proof, substitutes a slot and changes actual ciphertext content. It verifies all are rejected.

## Source reproduction

See the preserved feasibility harness README. A fresh source rebuild requires Rust 1.100.1 with `wasm32-unknown-unknown` and the locked public Cargo crates. The existing checkpoint proof contains the byte-identical rebuild result. To build the release using the supplied verified modules, `npm run build` is sufficient. See the test commands in the root README.

No account, wallet or Developer Hub project is needed to run the product. Use synthetic inputs only.
