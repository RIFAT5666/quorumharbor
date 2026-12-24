#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p web/wasm
for role in organizer guardian evaluator; do
  cargo build --locked --release --target wasm32-unknown-unknown --features "$role" "$@"
  cp target/wasm32-unknown-unknown/release/quorumharbor_gate.wasm "web/wasm/$role.wasm"
done
