"""Bodies of insects and other land animals whose parts are sculpted by rule. Read by bodyplan.py, which explains what each name means."""
from __future__ import annotations

FEATURES: dict = {}
NEAR: dict = {}
HEAD_SIZE: dict = {}


def head(a, animal: str | None, natural: bool) -> str | None:
    """The head part that belongs to this library animal, or None."""
    return None


def shape(plan: dict, a, state: dict) -> None:
    """Lay the plan out for bodies of this book; leave all others alone."""
