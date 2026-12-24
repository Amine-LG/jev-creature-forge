#!/usr/bin/env bash
# Optional portability check: copy ONLY this project, install into an isolated venv.
# No keys, inherited workspaces or live model calls. Leaves its evidence directory.
set -eu
forge_source=$(cd "$(dirname "$0")/.." && pwd)
forge_test=$(mktemp -d /tmp/creature-forge-portable.XXXXXX)
forge_python=${FORGE_PYTHON:-}
if [ -z "$forge_python" ]; then
  for candidate in python3.12 python3.11; do
    if command -v "$candidate" >/dev/null 2>&1; then forge_python=$candidate; break; fi
  done
fi
if [ -z "$forge_python" ]; then
  printf 'Creature Forge requires Python 3.11 or newer. Set FORGE_PYTHON to a supported interpreter.\n' >&2
  exit 2
fi
cp -r "$forge_source/backend" "$forge_source/jev_lab" "$forge_source/static" "$forge_source/tests" "$forge_source/library" "$forge_source/docs" "$forge_source/scripts" "$forge_source/tools" "$forge_source/requirements.txt" "$forge_source/requirements-dev.txt" "$forge_source/pyproject.toml" "$forge_source/package.json" "$forge_source/package-lock.json" "$forge_source/README.md" "$forge_source/CHANGELOG.md" "$forge_source/constraints.txt" "$forge_source/LICENSE" "$forge_source/NOTICE" "$forge_source/ARCHITECTURE.md" "$forge_source/ASSETS.md" "$forge_source/SECURITY.md" "$forge_source/Dockerfile" "$forge_source/compose.yaml" "$forge_source/.dockerignore" "$forge_test/"
cd "$forge_test"
"$forge_python" -m venv .venv
.venv/bin/python -m pip install -q -e '.[dev]'
.venv/bin/python -m tests.portable_smoke
.venv/bin/python -m pytest tests -q
printf 'PORTABLE_DIR=%s\n' "$forge_test"
