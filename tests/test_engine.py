import asyncio
import json
from pathlib import Path
from types import SimpleNamespace

import pytest
from jev_lab.core import BudgetExceeded, BudgetLedger, SemanticEngine
from backend.schema import GENES

FAMILIES = json.loads((Path(__file__).parents[1] / "static/anatomy-contract.json").read_text())["families"]


@pytest.mark.parametrize("kind", ["TypeSafeAPIConnectionError", "TypeSafeAPITimeoutError"])
def test_sdk_connection_error_is_actionable(kind):
    from jev_lab.core import JevRequestError
    assert "internet connection" in str(JevRequestError({"error_type": kind}))


def test_secret_redaction_covers_keys_and_nested_values():
    from jev_lab.core import redact
    assert redact({"test-secret": ["test-secret"]}, "test-secret") == {"[REDACTED]": ["[REDACTED]"]}


def test_every_anatomical_constant_has_a_valid_typed_value():
    for family in FAMILIES.values():
        for key, value in family['natural'].items():
            gene = GENES[key]
            if key.startswith("has_"):
                assert isinstance(value, bool)
            elif gene.options:
                assert value in gene.options
            elif gene.primitive == 'noul':
                assert isinstance(value, bool)


def test_caps_persist_across_instances_and_import_is_idempotent(tmp_path, monkeypatch):
    import jev_lab.core as core
    monkeypatch.setattr(core, 'PHASE_CAP', 3)
    source = BudgetLedger(tmp_path / 'source.sqlite3')
    source.reserve('a', 1)
    with pytest.raises(BudgetExceeded):
        BudgetLedger(source.path).reserve('a', 1)
    target = BudgetLedger(tmp_path / 'target.sqlite3')
    assert target.import_history(source.path) == 1
    assert target.import_history(source.path) == 0
    target.reserve('b', 2)
    target.reserve('b', 2)
    with pytest.raises(BudgetExceeded):
        target.reserve('c', 2)
    assert target.counts()['phase_reserved'] == 3


def test_fresh_pass_cap_is_persistent_and_reported(tmp_path):
    ledger = BudgetLedger(tmp_path / 'budget.sqlite3', pass_id='pass-a', pass_cap=2)
    ledger.reserve('first', 3)
    ledger.reserve('first', 3)
    counts = BudgetLedger(ledger.path, pass_id='pass-a', pass_cap=2).counts()
    assert counts['pass_reserved'] == 2
    assert counts['pass_start'] == 0
    assert counts['pass_cap'] == 2
    with pytest.raises(BudgetExceeded, match='user approval'):
        ledger.reserve('first', 3)


def test_retry_is_counted_and_both_receipts_are_preserved(tmp_path):
    """Offline transport fixture only; deliberately not a live Jev test."""
    class Limited(Exception):
        status = 429
        headers = {'retry-after': '0'}
        body = 'key-for-offline-test'

    class Client:
        calls = 0
        async def system_one(self, state, questions, model):
            self.calls += 1
            if self.calls == 1:
                raise Limited('key-for-offline-test')
            raw = {'model': model, 'answers': {'q': {'noul': .6}}, 'usage': {}}
            return SimpleNamespace(raw_http_response=SimpleNamespace(json=lambda: raw), model_dump=lambda **kw: raw)
        async def aclose(self):
            pass

    async def run():
        ledger = BudgetLedger(tmp_path / 'budget.sqlite3')
        engine = SemanticEngine(ledger=ledger, run_id='retry', cap=2, output=tmp_path,
                                api_key='key-for-offline-test')
        await engine.client.aclose()
        engine.client = Client()
        result = await engine.evaluate({'id':'offline','group':'test','state':{},'questions':{'q':{'type':'noul','instructions':'test'}}}, 'jev-1.16.0')
        await engine.close()
        assert result['status'] == 'ok'
        assert ledger.counts('retry')['run_reserved'] == 2
    asyncio.run(run())
    receipts = (tmp_path / 'results.jsonl').read_text()
    assert 'key-for-offline-test' not in receipts
    assert [json.loads(row)['status'] for row in receipts.splitlines()] == ['error','ok']
