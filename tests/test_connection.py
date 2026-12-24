"""One internet connection on the hosted site: an office full of people may play, a cheater may not spend. A real server, a pretend Jev that bills by the length of the question. No network."""
import json
import random
import string
import time
from concurrent.futures import ThreadPoolExecutor

from test_hosted import Person, site  # noqa: F401  (the fixture)

LETTERS = 3.9                                                    # so an ordinary sentence costs what the real ones cost: about 27,000 tokens a creature
usd = lambda n: n / 1e9


def patient(person: Person, words: str = "", path: str = "/api/generate", **body) -> dict:
    """The last thing the server says. Whoever is told that many creatures are being made, or to wait, tries again, as people do."""
    for _ in range(300):
        reply = person.post(path, **(body or {"prompt": words}))
        if reply.status_code == 503 or reply.status_code == 429 and reply.json()["code"] == "too_fast": time.sleep(.2); continue
        return json.loads(reply.text.strip().split("\n")[-1])
    raise AssertionError("never had a turn")


def test_an_office_of_twenty_five_people_on_one_connection(site):
    """Each of them makes four creatures, all at the same time: a hundred creatures, and nobody is turned away before that."""
    s = site(PRETEND_LETTERS=LETTERS); office = [Person(s, "203.0.113.50") for _ in range(25)]; jobs = random.Random(1).choices(["pilot", "baker", "judge", "poet", "clerk"], k=25)
    def day(i): office[i].check(); return [patient(office[i], f"a {jobs[i]} number {i} who lost wish {n} on the way home") for n in range(4)]
    with ThreadPoolExecutor(25) as pool: made = [c for four in pool.map(day, range(25)) for c in four]
    assert [c.get("type") or c for c in made] == ["done"] * 100; spent = usd(s.written()); assert .03 < spent < .134 and s.written() == s.billed()
    late = Person(s, "203.0.113.50"); late.check(); no = late.make("one more"); assert no["code"] == "address_limit" and no["back_at"].endswith("T00:00:00Z") and late.info()["left"] == 0
    home = Person(s, "198.51.100.9"); home.check(); assert home.make("somebody at home")["type"] == "done"; print(f"100 creatures of 25 people: ${spent:.4f}")


def test_a_cheater_with_the_longest_prompts_stops_at_fifteen_cents(site):
    """A new cookie for every few creatures, eight requests at once, a thousand letters of the dearest kind, and changes of five hundred. Nothing of it is ever the same twice."""
    s = site(PRETEND_LETTERS=LETTERS, FORGE_DAY_PER_ADDRESS=100000); odd = "".join(chr(c) for c in range(0x4e00, 0x5200))          # no other limit helps: only the money
    def cheat(i):
        r, made = random.Random(i), 0; words = lambda n: "".join(r.choices(odd if i % 2 else string.ascii_letters + "    ", k=n - 1)) + "z"
        while True:
            me = Person(s, "203.0.113.66"); me.check(); last = None
            for n in range(14):
                said = patient(me, words(1000)) if n % 2 == 0 or not last else patient(me, path="/api/edit", prompt="a wolf", instruction=words(500), genome=last["genome"], history=last["decisions"])
                if said.get("code") == "address_limit": return made
                assert "type" in said, said
                if said["type"] == "done": last = said; made += 1
    with ThreadPoolExecutor(8) as pool: made = sum(pool.map(cheat, range(8)))
    spent = usd(s.written()); assert .12 < spent <= .15 and s.billed() <= s.written(); before = s.calls()
    again = Person(s, "203.0.113.66"); again.check(); assert again.make("a small wolf")["code"] == "address_limit" and s.calls() == before
    home = Person(s, "198.51.100.9"); home.check(); assert home.make("somebody at home")["type"] == "done"; print(f"a cheater: {made} creatures and changes, ${spent:.4f}, ${spent / made:.5f} each")
