#!/bin/bash
# Double-click this file to start Creature Forge.
cd "$(dirname "$0")" || exit 1
for p in python3.14 python3.13 python3.12 python3.11 python3; do
  if command -v "$p" >/dev/null 2>&1 && "$p" -c 'import sys; sys.exit(sys.version_info < (3, 11))' 2>/dev/null; then exec "$p" start.py "$@"; fi
done
echo; echo "Creature Forge needs Python 3.11 or newer."
echo "Get it from https://www.python.org/downloads/ and start again."; echo
exit 1
