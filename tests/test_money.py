"""The money ledger alone: what is settled plus what is reserved never passes the limit, whatever happens."""
import os
import random
import sqlite3
import subprocess
import sys
import time
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

import pytest

from backend import hosted, money
from backend.config import MODEL
from jev_lab.core import BudgetExceeded

ROOT = Path(__file__).resolve().parents[1]
usd = lambda n: n / money.NANO


@pytest.fixture
def site(monkeypatch, tmp_path):
    monkeypatch.setattr(hosted, "MONEY", tmp_path / "money.sqlite3"); monkeypatch.setattr(money, "trouble", {"failures": 0, "until": 0.0})
    for name, value in (("DAY_USD", 1.0), ("TOTAL_USD", 3.9), ("PER_VISITOR", 15), ("PER_ADDRESS", 30)): monkeypatch.setattr(hosted, name, value)
    money.start(); return tmp_path


def rows(sql, *what):
    with closing(sqlite3.connect(hosted.MONEY, timeout=60)) as db: return db.execute(sql, what).fetchall()


def why(call) -> str:
    with pytest.raises(money.Refused) as no: call()
    return no.value.code


def test_the_highest_price_is_that_of_the_dearest_day_we_know():
    assert money.MOST == 64_000 * 42 and usd(money.MOST) == pytest.approx(.002688)


def test_a_reservation_is_on_the_disk_before_the_call_and_the_price_takes_its_place_once(site):
    purse = money.Purse("v", "a"); ticket = purse.reserve("r", 10); assert rows("SELECT reserved, settled FROM calls") == [(money.MOST, None)]
    purse.settle(ticket, 20_000); paid = rows("SELECT settled FROM calls")[0][0]; assert paid in (20_000 * 21, 20_000 * 42)
    purse.settle(ticket, 5); assert rows("SELECT settled FROM calls") == [(paid,)]                       # never twice


@pytest.mark.parametrize("tokens", [None, 0, -5, "900", 3.5, True, {}])
def test_without_a_believable_price_the_highest_one_stays(site, tokens):
    purse = money.Purse("v", "a"); purse.settle(purse.reserve("r", 10), tokens); assert rows("SELECT coalesce(settled, reserved) FROM calls") == [(money.MOST,)]


def test_new_years_night_is_paid_at_the_dearer_price(site, monkeypatch):
    monkeypatch.setattr(money, "now", lambda: datetime(2026, 12, 31, 23, 59, 59, tzinfo=timezone.utc)); monkeypatch.setattr(money, "rate", lambda when=None: 21)
    purse = money.Purse("v", "a"); ticket = purse.reserve("r", 10); monkeypatch.setattr(money, "rate", lambda when=None: 42); purse.settle(ticket, 1000)
    assert rows("SELECT day, settled FROM calls") == [("2026-12-31", 42_000)]


def test_the_day_ends_at_midnight_and_the_total_never_does(site, monkeypatch):
    monkeypatch.setattr(hosted, "DAY_USD", .03); monkeypatch.setattr(hosted, "TOTAL_USD", .05); days = iter(range(1, 9)); day = [next(days)]
    monkeypatch.setattr(money, "now", lambda: datetime(2027, 1, day[0], tzinfo=timezone.utc)); made = 0; ends = []
    for _ in range(6):
        while True:
            try: money.Purse(f"v{made}", f"a{made}").reserve(f"r{made}", 10); made += 1
            except money.Refused as no: ends.append(no.code); break
        assert usd(rows("SELECT sum(reserved) FROM calls")[0][0]) <= .05; day[0] = next(days)
    assert ends[0] == "day_budget" and ends[-1] == "total_budget"
    assert money.Refused("day_budget").told()["back_at"] == f"2027-01-0{day[0] + 1}T00:00:00Z" and money.Refused("total_budget").told()["back_at"] is None


def test_fifteen_for_a_visitor_thirty_for_a_connection(site, monkeypatch):
    monkeypatch.setattr(hosted, "DAY_USD", 100.0); monkeypatch.setattr(hosted, "TOTAL_USD", 100.0)
    for i in range(15): money.Purse("one", "home").reserve(f"one-{i}", 10)
    money.Purse("one", "home").reserve("one-14", 10)                                                    # the next round of a creature that has begun
    assert why(lambda: money.Purse("one", "home").reserve("one-15", 10)) == "visitor_limit" and why(lambda: money.Purse("one", "elsewhere").reserve("x", 10)) == "visitor_limit"
    for i in range(15): money.Purse(f"new-{i}", "home").reserve(f"new-{i}", 10)
    assert why(lambda: money.Purse("fresh", "home").reserve("y", 10)) == "address_limit"; assert money.Purse("fresh", "elsewhere").left() == {"left": 15, "per_day": 15, "why": None, "back_at": None}
    assert money.Purse("one", "home").left()["left"] == 0 and money.Purse("one", "home").left()["why"] == "visitor_limit"


def test_a_creature_begins_only_when_there_is_room_for_all_of_it(site, monkeypatch):
    monkeypatch.setattr(hosted, "DAY_USD", usd(money.MOST * money.ROOM)); purse = money.Purse("v", "a")
    for _ in range(money.ROOM): purse.reserve("r", 10)
    assert why(lambda: purse.reserve("r", 10)) == "day_budget" and why(lambda: money.Purse("w", "b").reserve("s", 10)) == "day_budget"


def test_one_creature_has_its_own_limit_of_calls(site):
    purse = money.Purse("v", "a"); [purse.reserve("r", 2) for _ in range(2)]
    with pytest.raises(BudgetExceeded): purse.reserve("r", 2)
    assert len(rows("SELECT 1 FROM calls")) == 2


@pytest.mark.parametrize("harm", ["missing", "empty", "noise", "folder", "read-only", "locked", "not ours"])
def test_without_a_sound_ledger_nothing_is_asked(site, harm):
    file = hosted.MONEY; money.Purse("v", "a").reserve("r", 10); holder = None
    if harm == "missing": file.unlink()
    elif harm == "empty": file.write_bytes(b"")
    elif harm == "noise": file.write_bytes(random.randbytes(9000))
    elif harm == "folder": file.unlink(); file.mkdir()
    elif harm == "read-only": file.chmod(0o400); site.chmod(0o500)
    elif harm == "locked": holder = sqlite3.connect(file, isolation_level=None); holder.execute("BEGIN IMMEDIATE")
    else: file.unlink(); sqlite3.connect(file).execute("CREATE TABLE x(y)")
    try:
        if harm == "read-only" and os.geteuid() == 0: pytest.skip("the system's own user may write anywhere")
        assert why(lambda: money.Purse("v", "a").reserve("s", 10)) == "jev_down"
        if harm == "missing": assert not file.exists() and money.Purse("v", "a").left()["why"] == "jev_down"       # it never makes itself again
    finally:
        if holder: holder.close()
        site.chmod(0o700)


def test_a_ledger_is_made_once_and_only_on_purpose(site):
    with pytest.raises(SystemExit): money.start()


def test_a_new_budget_begins_at_zero_and_the_old_ledger_stays_beside_it(site):
    purse = money.Purse("v", "a"); purse.settle(purse.reserve("old", 10), 9000); late = purse.reserve("late", 10); before = rows("SELECT * FROM calls"); left = money.Purse("v", "a").left()["left"]; assert left == 13
    money.fresh(); aside, = site.glob("money-until-*.sqlite3")
    with closing(sqlite3.connect(aside)) as db: assert db.execute("SELECT * FROM calls").fetchall() == before and db.execute("SELECT count(*) FROM asks").fetchone() == (2,)
    assert rows("SELECT count(*) FROM calls") == rows("SELECT count(*) FROM asks") == [(0,)] and why(lambda: purse.reserve("new", 10)) == "jev_off"          # off until somebody says so
    money.switch(True); assert purse.left()["left"] == 15; new = purse.reserve("new", 10); assert new > late
    purse.settle(late, 1000); assert rows("SELECT id, settled FROM calls") == [(new, None)]                # a late price does not land on a new call
    money.fresh(); assert len(list(site.glob("money-until-*.sqlite3"))) == 2


def test_the_switch_works_at_once_and_stops_a_creature_half_way(site):
    purse = money.Purse("v", "a"); purse.reserve("r", 10); env = {**os.environ, "FORGE_DATA_DIR": str(site)}
    said = subprocess.run([sys.executable, "-m", "backend.money", "off"], cwd=ROOT, env=env, capture_output=True, text=True); assert "Jev is OFF" in said.stdout, said.stderr
    assert why(lambda: purse.reserve("r", 10)) == "jev_off" and why(lambda: purse.reserve("s", 10)) == "jev_off" and purse.left()["why"] == "jev_off"
    subprocess.run([sys.executable, "-m", "backend.money", "on"], cwd=ROOT, env=env, check=True, capture_output=True); purse.reserve("r", 10)


def test_a_bill_above_the_highest_price_is_kept_and_switches_jev_off(site):
    purse = money.Purse("v", "a"); purse.settle(purse.reserve("r", 10), 10_000_000)
    assert rows("SELECT settled FROM calls")[0][0] > money.MOST and why(lambda: money.Purse("w", "b").reserve("s", 10)) == "jev_off"


def test_after_failures_in_a_row_jev_is_left_alone_for_a_minute(site, monkeypatch):
    time_ = [100.0]; monkeypatch.setattr(money, "clock", lambda: time_[0])
    for i in range(money.PAUSE_AFTER): purse = money.Purse(f"v{i}", f"a{i}"); purse.failed(purse.reserve(f"r{i}", 10)); purse.excuse(f"r{i}")
    before = len(rows("SELECT 1 FROM calls")); assert why(lambda: money.Purse("w", "b").reserve("s", 10)) == "jev_down" and len(rows("SELECT 1 FROM calls")) == before
    time_[0] += money.PAUSE + 1; money.Purse("w", "b").reserve("s", 10); assert rows("SELECT sum(excused) FROM asks") == [(money.PAUSE_AFTER,)]
    assert rows("SELECT count(*) FROM calls WHERE settled IS NULL")[0][0] == before + 1                 # excused for the visitor, still paid in the ledger


def test_an_answered_creature_is_never_excused(site):
    purse = money.Purse("v", "a"); purse.settle(purse.reserve("r", 10), 900); purse.excuse("r"); assert purse.left()["left"] == 14


def test_nothing_in_the_ledger_tells_who_or_what(site):
    money.Purse("hash-of-visitor", "hash-of-address").reserve("forge-1", 10); tables = {n for n, in rows("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite%'")}
    assert tables == {"facts", "asks", "calls"} and [r[1] for r in rows("PRAGMA table_info(asks)")] == ["run", "day", "visitor", "address", "excused"]


WORKER = """
import random, sys, os
sys.path.insert(0, sys.argv[1]); from backend import money
n = 0
while True:
    n += 1; purse = money.Purse(f"v{os.getpid()}-{n}", f"a{os.getpid()}-{n}"); run = f"{os.getpid()}-{n}"
    for _ in range(random.randint(1, 6)):
        try: ticket = purse.reserve(run, 10)
        except money.Refused as no:
            if no.code == "total_budget": sys.exit(0)
            break
        tokens = random.randint(1, 64000); f = os.open(sys.argv[2], os.O_WRONLY | os.O_APPEND | os.O_CREAT); os.write(f, f"{tokens}\\n".encode()); os.close(f)
        if random.random() < .8: purse.settle(ticket, tokens)
"""


def test_many_processes_at_once_and_killed_in_the_middle_never_pass_the_limit(site):
    """Six processes share one ledger and are killed without warning, again and again, until the money is gone."""
    bills = site / "bills"; limit = .35; env = {**os.environ, "FORGE_DATA_DIR": str(site), "FORGE_TOTAL_USD": str(limit), "FORGE_DAY_USD": "99", "FORGE_DAY_PER_VISITOR": "99", "FORGE_DAY_PER_ADDRESS": "99"}
    begin = lambda: subprocess.Popen([sys.executable, "-c", WORKER, str(ROOT), str(bills)], cwd=ROOT, env=env, stderr=subprocess.PIPE)
    crowd = [begin() for _ in range(6)]; killed = 0; until = time.time() + 90
    billed = lambda: sum(int(x) for x in bills.read_text().split()) * 21 if bills.exists() else 0        # the lowest price: what we surely owe
    written = lambda: rows("SELECT coalesce(sum(coalesce(settled, reserved)), 0) FROM calls")[0][0]
    try:
        while any(p.poll() is None for p in crowd) and time.time() < until:
            time.sleep(.15); owed = billed(); assert owed <= written() <= money.nano(limit)
            if killed < 20 and (alive := [i for i, p in enumerate(crowd) if p.poll() is None]): i = random.choice(alive); crowd[i].kill(); crowd[i].wait(); crowd[i] = begin(); killed += 1
    except BaseException: [p.kill() for p in crowd]; raise                                               # none of them may outlive a failed test
    codes = {p.wait(timeout=30) for p in crowd}; assert codes == {0}, [p.stderr.read()[-300:] for p in crowd]
    assert killed >= 5 and billed() <= written() <= money.nano(limit) and written() > money.nano(limit) * .9, (killed, usd(billed()), usd(written()))
