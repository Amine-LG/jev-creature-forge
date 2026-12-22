"""Process-local secrets for the localhost studio.

The browser may provide a TypeSafe key for the lifetime of this process.  The
key is deliberately never written to disk, included in API responses, or
copied into receipts.  For non-interactive use the key file
``~/.config/creature-forge/env`` is read into this process only: it is never
exported to ``os.environ``, so child processes do not inherit it.  It takes
precedence over an older ``TYPESAFE_API_KEY`` left in the shell.
"""
from __future__ import annotations

import os
from pathlib import Path

_runtime_api_key: str | None = None


def key_file() -> Path:
    return Path(os.environ.get("FORGE_KEY_FILE", "~/.config/creature-forge/env")).expanduser()


def file_api_key() -> str:
    """Read TYPESAFE_API_KEY from the key file as data; the file is never executed."""
    try:
        text = key_file().read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        return ""
    for line in text.splitlines():
        name, separator, value = line.strip().removeprefix("export ").partition("=")
        if separator and name.strip() == "TYPESAFE_API_KEY":
            return normalize_api_key(value)
    return ""


def normalize_api_key(value: str) -> str:
    value = value.strip()
    # Accept the matching quotes commonly copied from a shell assignment.
    if len(value) >= 2 and value[0] == value[-1] and value[0] in {"'", '"'}:
        value = value[1:-1].strip()
    if value and (not value.isascii() or any(c.isspace() or ord(c) < 33 or ord(c) > 126 for c in value)):
        raise ValueError("Paste only the API key, without spaces or a shell command.")
    return value


def get_api_key() -> str:
    if _runtime_api_key is not None:
        return _runtime_api_key
    return file_api_key() or normalize_api_key(os.environ.get("TYPESAFE_API_KEY", ""))


def set_runtime_api_key(value: str) -> None:
    global _runtime_api_key
    normalized = normalize_api_key(value)
    if not normalized:
        raise ValueError("Paste a non-empty API key, or use Forget session key.")
    _runtime_api_key = normalized


def clear_runtime_api_key() -> None:
    global _runtime_api_key
    _runtime_api_key = None


def api_key_status() -> dict[str, str | bool]:
    if _runtime_api_key:
        return {"key_configured": True, "key_source": "session"}
    try:
        if file_api_key():
            return {"key_configured": True, "key_source": "file"}
    except ValueError:
        return {"key_configured": True, "key_source": "file"}
    if os.environ.get("TYPESAFE_API_KEY", "").strip():
        return {"key_configured": True, "key_source": "environment"}
    return {"key_configured": False, "key_source": "none"}
