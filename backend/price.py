"""What a call to Jev costs: the tokens of its answer times the published price of that day (price.json)."""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

PRICES = json.loads(Path(__file__).with_name("price.json").read_text("utf-8"))["usd_per_million_input_tokens"]


def per_million(model: str, when: str | None = None) -> float:
    """The price on that UTC day (`when` as utc_now() writes it), today without one. Before the first date, the first price."""
    day = (when or datetime.now(timezone.utc).isoformat())[:10]; since = sorted(PRICES[model].items())
    return next((price for start, price in reversed(since) if start <= day), since[0][1])


def cost(model: str, input_tokens: int | None, when: str | None = None) -> float:
    return (input_tokens or 0) * per_million(model, when) / 1_000_000
