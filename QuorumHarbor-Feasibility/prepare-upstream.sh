#!/bin/sh
set -eu
cd "$(dirname "$0")"
archive=vendor/primus-fhe-15eb8a37d10edbfc63164f2474f2ebb0bd490917.tar.gz
expected=53a001382fb603d0a1b3b10b403ef9329f67ea2024fa5115de2ac1cb149ad07f
if command -v sha256sum >/dev/null 2>&1; then
  actual=$(sha256sum "$archive" | cut -d ' ' -f 1)
else
  actual=$(shasum -a 256 "$archive" | cut -d ' ' -f 1)
fi
test "$actual" = "$expected"
if [ -e upstream ]; then
  printf '%s\n' 'Use a fresh checkpoint directory to extract the verified source.' >&2
  exit 1
fi
mkdir upstream
tar -xzf "$archive" --strip-components=1 -C upstream
