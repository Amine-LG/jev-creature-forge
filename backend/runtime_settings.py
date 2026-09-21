"""Process-local secrets for the localhost studio.

The browser may provide a TypeSafe key for the lifetime of this process.  The
key is deliberately never written to disk, included in API responses, or
copied into receipts.  An environment variable remains the non-interactive
fallback.
"""
from __future__ import annotations

import os

_runtime_api_key: str | None = None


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
    return normalize_api_key(os.environ.get("TYPESAFE_API_KEY", ""))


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
    if os.environ.get("TYPESAFE_API_KEY", "").strip():
        return {"key_configured": True, "key_source": "environment"}
    return {"key_configured": False, "key_source": "none"}
