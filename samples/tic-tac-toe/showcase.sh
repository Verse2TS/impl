#!/usr/bin/env bash
# Builds the browser showcase for the tic-tac-toe sample.
#
# Steps:
#   1. Transpile tic-tac-toe.verse to tic-tac-toe.ts with verse2ts.
#   2. Bundle glue.ts (which imports the transpiled module and the
#      runtime) into one browser script.
#   3. Put the script inline into the template. This writes the
#      final, self-contained tic-tac-toe.html.
#
# Then open tic-tac-toe.html in a browser.

set -euo pipefail

# The directory of this script and the repo root.
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$DIR/../.." && pwd)"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "1/3 transpile tic-tac-toe.verse -> tic-tac-toe.ts"
bun "$ROOT/src/cli/index.ts" "$DIR/tic-tac-toe.verse" \
  -o "$DIR/tic-tac-toe.ts" \
  --runtime "$ROOT/src/runtime/index.ts"

echo "2/3 bundle glue.ts"
bun build "$DIR/glue.ts" --outfile "$TMP/glue.js" --target browser

echo "3/3 write tic-tac-toe.html with the script inline"
awk -v glue="$TMP/glue.js" '
  /<!--GLUE-->/ {
    while ((getline line < glue) > 0) print line
    close(glue)
    next
  }
  { print }
' "$DIR/tic-tac-toe.template.html" > "$DIR/tic-tac-toe.html"

echo "done. Open $DIR/tic-tac-toe.html in a browser."
