"""A Score answer names one of a few designed levels. It is not a measurement.

TypeSafe's own advice: do not compute a magnitude between two levels from the expectation. So the genome stores the
most probable level as a whole number (3.0, never 2.6), and the builder looks that level up in a table of designed
targets. The full distribution and Jev's raw mean stay in the decision record.
"""
from __future__ import annotations


def settled(probabilities: dict, score: float | None = None) -> int:
    """The most probable level. When two levels tie, the one nearer the raw mean wins, then the lower one."""
    levels = {int(k): float(p) for k, p in (probabilities or {}).items()}
    if not levels: return round(score or 0)
    best = max(levels.values()); tied = [k for k, p in levels.items() if best - p < 1e-9]
    return min(tied, key=lambda k: (abs(k - score) if score is not None else 0, k))


def split(probabilities: dict) -> tuple[int, int, float]:
    """The two leading levels and the gap between them, for code that wants to know whether Jev was unsure."""
    ranked = sorted(((float(p), -int(k)) for k, p in probabilities.items()), reverse=True) + [(0.0, 0)]
    return -ranked[0][1], -ranked[1][1], ranked[0][0] - ranked[1][0]


def target(table, value) -> float:
    """The designed target for a stored level. Older creatures stored fractions; they snap to the nearest level."""
    return table[min(max(round(float(value)), 0), len(table) - 1)]
