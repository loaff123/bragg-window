#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export CAPTURE="${CAPTURE:-preview}"
mkdir -p "$CAPTURE"
node cli.mjs
node cli.mjs --json > "$CAPTURE/demo.json"
node cli.mjs --verify "$CAPTURE/demo.json"
node cli.mjs --demo six
node cli.mjs --demo seven
node tests/check.mjs
"${PYTHON:-python3}" -B tests/reference.py
node tests/study.mjs "$CAPTURE/performance.json" > "$CAPTURE/study.json"
cmp study.json "$CAPTURE/study.json"
cat "$CAPTURE/performance.json"
if [ "${BROWSER_TESTS:-0}" = 1 ]; then
  node tests/browser.cjs
fi
