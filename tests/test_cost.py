"""What is shown as cost is the tokens of Jev's answers times the published price of that day. A choice by hand calls nobody."""
import pytest

from backend import forge, price
from backend.config import MODEL
from jev_stub import Jev, collect, forged, jev  # noqa: F401  (fixture)


@pytest.mark.parametrize("when, per_million", [("2026-12-23T10:00:00+00:00", .021), ("2026-12-31T23:59:59+00:00", .021), ("2027-01-01T00:00:00+00:00", .042), ("2027-06-01", .042), ("2026-01-01", .021)])
def test_the_price_of_the_day_of_the_call(when, per_million):
    assert price.per_million(MODEL, when) == per_million and price.cost(MODEL, 1_000_000, when) == per_million and price.cost(MODEL, None, when) == 0


def test_the_receipt_is_priced_by_its_own_time():
    row = {"requested_model": MODEL, "timestamp": "2027-01-02T00:00:00+00:00", "state": {}, "questions": {}, "response": {"usage": {"input_tokens": 500_000, "output_tokens": 9_000}}}
    assert forge.public_receipt(row)["estimated_cost_usd"] == .021 and forge.spent(forge.public_receipt(row)) == {"calls": 1, "cost_usd": .021}


def test_every_round_tells_what_it_cost_and_together_they_are_the_total(jev):
    events = collect(forge.generate("a small grey thing")); told = [e["spent"] for e in events if e["type"] == "decisions"]; totals = events[-1]["totals"]
    assert len(told) == len(Jev.calls) == totals["requests"] and sum(s["cost_usd"] for s in told) == pytest.approx(totals["estimated_cost_usd"]) and totals["estimated_cost_usd"] > 0


def test_a_choice_by_hand_has_nothing_to_pay(jev):
    from fastapi.testclient import TestClient
    from backend.app import app
    made = forged("a small grey thing", kind="unknown"); page = TestClient(app, base_url="http://127.0.0.1", headers={"x-creature-forge": "1"}); calls = len(Jev.calls)
    got = page.post("/api/phenotype", json={"genome": made["genome"], "history": made["decisions"]}).json()
    assert got["phenotype"]["plan"] and "totals" not in got and "spent" not in got and len(Jev.calls) == calls

