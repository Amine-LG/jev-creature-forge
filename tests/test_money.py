"""The money ledger alone: what is settled plus what is reserved never passes the limit, whatever happens."""
import os
import random
import sqlite3
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

import pytest

from backend import door, hosted, money, saved, visitors
from backend.config import MODEL
from jev_lab import core
from jev_lab.core import BudgetExceeded

ROOT = Path(__file__).resolve().parents[1]
usd = lambda n: n / money.NANO


@pytest.fixture
def site(monkeypatch, tmp_path):
    monkeypatch.setattr(hosted, "MONEY", tmp_path / "money.sqlite3"); monkeypatch.setattr(money, "trouble", {"failures": 0, "until": 0.0})
    for name, value in (("DAY_USD", 1.0), ("TOTAL_USD", 3.9), ("PER_VISITOR", 15), ("PER_ADDRESS", 100), ("ADDRESS_USD", .15)): monkeypatch.setattr(hosted, name, value)
    money.start(); money.public(); return tmp_path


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


def test_fifteen_for_a_visitor_a_hundred_for_a_connection(site, monkeypatch):
    monkeypatch.setattr(hosted, "DAY_USD", 100.0); monkeypatch.setattr(hosted, "TOTAL_USD", 100.0); monkeypatch.setattr(hosted, "ADDRESS_USD", 100.0)
    for i in range(15): money.Purse("one", "home").reserve(f"one-{i}", 10)
    money.Purse("one", "home").reserve("one-14", 10)                                                    # the next round of a creature that has begun
    assert why(lambda: money.Purse("one", "home").reserve("one-15", 10)) == "visitor_limit" and why(lambda: money.Purse("one", "elsewhere").reserve("x", 10)) == "visitor_limit"
    for i in range(85): money.Purse(f"new-{i}", "home").reserve(f"new-{i}", 10)
    assert why(lambda: money.Purse("fresh", "home").reserve("y", 10)) == "address_limit"; assert money.Purse("fresh", "elsewhere").left() == {"left": 15, "per_day": 15, "why": None, "back_at": None}
    assert money.Purse("one", "home").left()["left"] == 0 and money.Purse("one", "home").left()["why"] == "visitor_limit"


def cost(purse, run, tokens, calls=5):
    for _ in range(calls): purse.settle(purse.reserve(run, 10), tokens)


def test_a_connection_ends_at_a_hundred_creatures_or_at_fifteen_cents_whichever_comes_first(site, monkeypatch):
    monkeypatch.setattr(money, "rate", lambda when=None: 42)                                             # the dearer price, from January
    for i in range(100): cost(money.Purse(f"p{i % 20}", "office"), f"o{i}", 5_400)                        # what a creature costs on average: 27,000 tokens
    assert usd(rows("SELECT sum(settled) FROM calls")[0][0]) < .134 and why(lambda: money.Purse("late", "office").reserve("x", 10)) == "address_limit"
    made = 0
    while money.Purse(f"c{made}", "cheat").left()["why"] is None: cost(money.Purse(f"c{made}", "cheat"), f"c{made}", 40_000); made += 1
    paid = usd(rows("SELECT sum(coalesce(settled, reserved)) FROM calls JOIN asks USING(run) WHERE address='cheat'")[0][0]); assert made == 16 and .13 < paid <= .15
    assert why(lambda: money.Purse("new", "cheat").reserve("y", 10)) == "address_limit" and money.Purse("new", "cheat").left() | {"back_at": 0} == {"left": 0, "per_day": 15, "why": "address_limit", "back_at": 0}
    assert money.Purse("new", "elsewhere").left()["why"] is None and money.Purse("me", "cheat", owner=True).left()["why"] is None
    monkeypatch.setattr(money, "now", lambda: datetime(2099, 1, 1, tzinfo=timezone.utc)); assert money.Purse("new", "cheat").left()["left"] == 15          # and begins again at midnight


def test_many_at_once_from_one_connection_never_pass_its_fifteen_cents(site):
    """Every call may cost the highest price, and they all come at the same moment."""
    def one(i):
        purse, r = money.Purse(f"v{i}", "cheat"), random.Random(i)
        for n in range(12):
            for _ in range(5):
                try: ticket = purse.reserve(f"{i}-{n}", 10)
                except BudgetExceeded: return
                if r.random() < .8: purse.settle(ticket, r.randint(1000, 64_000))                          # the others never get an answer
    with ThreadPoolExecutor(12) as pool: list(pool.map(one, range(40)))
    assert .12 < usd(rows("SELECT sum(coalesce(settled, reserved)) FROM calls")[0][0]) <= .15 and money.Purse("v", "elsewhere").left()["why"] is None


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
    said = subprocess.run([sys.executable, "-m", "backend.money", "off"], cwd=ROOT, env=env, capture_output=True, text=True); assert "Creating: OFF\n" in said.stdout, said.stderr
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


@pytest.mark.parametrize("lowered", [False, True])
def test_many_processes_at_once_and_killed_in_the_middle_never_pass_the_limit(site, lowered):
    """Six processes share one ledger and are killed without warning, again and again, until the money is gone."""
    bills = site / "bills"; limit = .35; ceiling = 9 if lowered else limit
    if lowered:
        with closing(money.ledger()) as db: money.keep(db, total_usd=str(limit))
    env = {**os.environ, "FORGE_DATA_DIR": str(site), "FORGE_TOTAL_USD": str(ceiling), "FORGE_DAY_USD": "99", "FORGE_DAY_PER_VISITOR": "99", "FORGE_DAY_PER_ADDRESS": "99", "FORGE_DAY_USD_PER_ADDRESS": "99"}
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


# --- who may create --------------------------------------------------------------------------------------------------

@pytest.fixture
def private(site, monkeypatch):
    monkeypatch.setattr(visitors, "HOSTS", ["forge.test"]); money.private()
    return site


def link() -> str: return money.private().rsplit("=", 1)[1]


def holding(visitor: str, secret: str) -> money.Purse:
    """A visitor who came with this link."""
    stored = money.invitation(secret)
    return money.Purse(visitor, visitor, (door.proof(visitor, stored),) if stored else ())


def test_a_new_ledger_is_private(monkeypatch, site):
    hosted.MONEY.unlink(); money.start()
    assert money.gate("v", ()) == "opens_soon" and why(lambda: money.Purse("v", "a").reserve("r", 10)) == "opens_soon" and money.Purse("v", "a").left()["why"] == "opens_soon"
    assert rows("SELECT count(*) FROM calls") == rows("SELECT count(*) FROM asks") == [(0,)] and "only people with the invite link" in money.show()


def test_only_the_link_that_works_now_and_only_for_the_one_who_came_with_it(private, caplog):
    first = link(); mine = holding("me", first); ticket = mine.reserve("r", 10); assert money.gate("me", mine.invites) is None
    for other in (money.Purse("someone", "b", mine.invites), money.Purse("me", "a"), money.Purse("me", "a", ("0" * 64,)), holding("me", first + "x"), holding("me", "")):
        assert why(lambda: other.reserve("s", 10)) == "opens_soon" and other.left()["why"] == "opens_soon"
    second = link(); assert first != second and why(lambda: mine.reserve("r", 10)) == "opens_soon" and why(lambda: holding("me", first).reserve("s", 10)) == "opens_soon"          # also half way through a creature
    holding("me", second).reserve("s", 10)
    money.public(); assert money.invitation(second) is None; money.Purse("anybody", "c").reserve("t", 10); assert "Who may create: everybody" in money.show()
    money.private(); assert why(lambda: holding("me", second).reserve("u", 10)) == "opens_soon"          # "public" forgot the link
    for secret in (first, second): assert secret.encode() not in b"".join(f.read_bytes() for f in private.rglob("*") if f.is_file()) and secret not in caplog.text


def test_keeping_the_link_never_opens_the_site(private):
    stored = rows("SELECT value FROM facts WHERE name='invite'"); assert money.private(keep_link=True) == "The invite link stays as it is." and rows("SELECT value FROM facts WHERE name='invite'") == stored
    money.public(); assert money.private(keep_link=True).startswith("Invite link (shown once): https://forge.test/#invite=") and "only people" in money.show()


def test_no_link_without_an_address(site, monkeypatch):
    monkeypatch.setattr(visitors, "HOSTS", [])
    with pytest.raises(SystemExit): money.private()
    assert money.gate("v", ()) is None                                                                  # nothing changed


# --- limits ----------------------------------------------------------------------------------------------------------

def test_limits_only_lower_the_servers_settings(site):
    assert money.limits() == "A day: $1.00 (the server allows at most $1.00).\nIn all: $3.90 (the server allows at most $3.90)."
    assert money.limits("0.50", "2").startswith("A day: $0.50 (the server allows at most $1.00).\nIn all: $2.00")
    before = rows("SELECT * FROM facts")
    for bad in (("1.01", "2"), ("0.5", "3.91"), ("-1", "2"), ("1e3", "2"), ("nan", "2"), ("inf", "1"), ("", "1"), ("0,5", "2"), ("$1", "2"), ("1", ), ("1", "2", "3"), ("\u0661", "2"), (" 1", "2")):
        with pytest.raises(SystemExit) as no: money.limits(*bad)
        assert "Nothing was changed" in str(no.value) and rows("SELECT * FROM facts") == before, bad
    money.fresh(); money.switch(True); assert "$0.50" in money.limits() and "$2.00" in money.limits()          # "fresh" keeps them


@pytest.mark.parametrize("written", ["-1", "nan", "much", ""])
def test_a_limit_that_is_no_amount_counts_as_nothing(site, written):
    with closing(money.ledger()) as db: money.keep(db, day_usd=written)
    assert why(lambda: money.Purse("v", "a").reserve("r", 10)) == "day_budget"


def test_a_raised_fact_never_passes_the_ceiling(site, monkeypatch):
    with closing(money.ledger()) as db: money.keep(db, day_usd="999", total_usd="inf")
    with closing(money.ledger()) as db: assert money.effective(db) == [1.0, 3.9]


def test_a_lowered_limit_holds_at_once_and_half_way(site):
    purse = money.Purse("v", "a"); purse.reserve("r", 10); money.limits("0.002", "1"); assert why(lambda: purse.reserve("r", 10)) == "day_budget"
    money.limits("1", "0.002"); assert why(lambda: purse.reserve("r", 10)) == "total_budget"


def test_fresh_keeps_who_may_create(private):
    secret = link(); money.fresh(); money.switch(True); holding("me", secret).reserve("r", 10); assert why(lambda: money.Purse("w", "b").reserve("s", 10)) == "opens_soon"


# --- a refused key, and the test call --------------------------------------------------------------------------------

@pytest.mark.parametrize("status", [401, 403])
def test_a_refused_key_switches_jev_off(site, status):
    purse = money.Purse("v", "a"); purse.failed(purse.reserve("r", 10), status)
    assert why(lambda: purse.reserve("r", 10)) == "jev_off" and "Creating: OFF (TypeSafe refused the key)" in money.show() and rows("SELECT coalesce(settled, reserved) FROM calls") == [(money.MOST,)]
    money.switch(True); assert "Creating: on\n" in money.show() and rows("SELECT count(*) FROM facts WHERE name='off_why'") == [(0,)]


def test_other_failures_do_not(site):
    purse = money.Purse("v", "a")
    for status in (None, 400, 402, 429, 500): purse.failed(purse.reserve(f"r{status}", 10), status); money.trouble.update(failures=0)
    assert "Creating: on\n" in money.show()


KEY = "test-key-000000000000000000"


class Stub:
    status: int | None = None
    asked: list = []
    def __init__(self, **kwargs): assert kwargs["api_key"] == KEY
    async def system_one(self, payload, questions, model, **extra):
        Stub.asked.append((payload, list(questions)))
        if Stub.status: raise type("Refused" if Stub.status < 500 else "Lost", (Exception,), {"status": Stub.status, "headers": {"retry-after": "0"}})(f"words that quote {KEY}")
        body = {"model": model, "answers": {"yes": {"noul": 1.0}}, "usage": {"input_tokens": 100}}
        return type("Reply", (), {"raw_http_response": type("Raw", (), {"json": lambda self: body})(), "model_dump": lambda self, mode: {}})()
    async def aclose(self): pass


@pytest.fixture
def jev(private, monkeypatch):
    monkeypatch.setattr(core, "AsyncTypeSafeClient", Stub); monkeypatch.setattr(Stub, "status", None); monkeypatch.setattr(Stub, "asked", [])
    monkeypatch.setenv("TYPESAFE_API_KEY", KEY); monkeypatch.setattr(saved, "get", lambda *a: pytest.fail("the test call never uses a saved answer"))
    return private


def test_the_test_call_works_while_off_and_private_and_counts_for_nobody(jev):
    money.switch(False); assert money.check() == (0, "The key works.") and len(Stub.asked) == 1 and Stub.asked[0] == ({"word": "yes"}, ["yes"])
    assert rows("SELECT settled > 0 FROM calls") == [(1,)] and "Creating: OFF\n" in money.show() and "today: 0 by 0 visitors on 0 internet connections. Calls to Jev in all: 1," in money.show()
    assert money.check()[0] == 0 and len(Stub.asked) == 2 and not list(jev.glob("key-check-*"))


@pytest.mark.parametrize("status,code,said", [(401, 2, "TypeSafe refused the key. Creating stays off."), (403, 2, "TypeSafe refused the key. Creating stays off."), (500, 3, "Jev could not be reached."), (400, 3, "Jev could not be reached.")])
def test_the_test_call_says_what_happened_and_nothing_of_the_key(jev, capsys, caplog, status, code, said):
    Stub.status = status; money.switch(False); assert money.check() == (code, said)
    assert ("refused the key)" in money.show()) == (code == 2) and KEY not in capsys.readouterr().out + caplog.text and KEY.encode() not in b"".join(f.read_bytes() for f in jev.rglob("*") if f.is_file())
    Stub.status = None; assert money.check()[0] == 0 and "refused" not in money.show()


def test_the_test_call_keeps_to_the_money_and_needs_a_key(jev, monkeypatch):
    money.limits("0.001", "1"); assert money.check() == (3, "The budget is used up, so nothing was asked.") and not Stub.asked
    monkeypatch.setenv("TYPESAFE_API_KEY", ""); assert money.check()[0] == 3 and not Stub.asked
    hosted.MONEY.unlink(); monkeypatch.setenv("TYPESAFE_API_KEY", KEY); assert money.check() == (3, "Jev could not be reached.") and not Stub.asked


def test_finished_creatures_and_changes_are_counted_apart_today_and_in_all(site, monkeypatch):
    day = [24]; monkeypatch.setattr(money, "now", lambda: datetime(2026, 12, day[0], 12, tzinfo=timezone.utc)); purse = money.Purse("v", "a"); said = lambda: money.show().split("\n")[5]
    for change in (False, True, True): purse.finished(change)
    assert said() == "Finished today: 1 new creature and 2 changes. In all since 2026-12-24: 1 new creature and 2 changes."
    day[0] = 25; assert said() == "Finished today: 0 new creatures and 0 changes. In all since 2026-12-24: 1 new creature and 2 changes."
    purse.finished(False); assert said() == "Finished today: 1 new creature and 0 changes. In all since 2026-12-24: 2 new creatures and 2 changes."
    with ThreadPoolExecutor(12) as many: list(many.map(purse.finished, [True] * 12))
    assert said().startswith("Finished today: 1 new creature and 12 changes.")                          # as many as the site makes at once, all at the same moment
    with sqlite3.connect(hosted.MONEY) as db: db.execute("UPDATE facts SET value='nonsense' WHERE name='made'")
    assert "0 new creatures" in said(); purse.finished(False); assert said().startswith("Finished today: 1 new")   # a damaged number starts again and stops nobody
    money.fresh(); assert said().startswith("Finished today: 0 new"); hosted.MONEY.unlink(); purse.finished(False)  # no ledger: nothing happens


def test_what_show_says(site, monkeypatch):
    monkeypatch.setattr(money, "now", lambda: datetime(2026, 12, 24, 12, tzinfo=timezone.utc)); monkeypatch.setenv("TYPESAFE_API_KEY", KEY); money.limits("0.50", "3.90")
    purse = money.Purse("v", "a"); purse.reserve("r", 10)
    assert money.show().split("\n") == ["Creating: on", "Who may create: everybody", "Key: there", "Today (2026-12-24, UTC): $0.0027 of $0.50, $0.4973 left.", "In all: $0.0027 of $3.90, $3.8973 left.",
                                        "Finished today: 0 new creatures and 0 changes. In all since 2026-12-24: 0 new creatures and 0 changes.",
                                        "Begun today: 1 by 1 visitors on 1 internet connections. Calls to Jev in all: 1, 1 without an answer, counted at the highest price ($0.0027 each)."]
    monkeypatch.setenv("TYPESAFE_API_KEY", ""); assert "Key: none" in money.show()


def test_preparing_the_examples_is_the_owners_work(private):
    purse = money.Purse("prepare-1", "prepare-1", owner=True); purse.reserve("r", 10); money.switch(False); assert why(lambda: purse.reserve("r", 10)) == "jev_off"
