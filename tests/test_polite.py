import json
import re
import time
from pathlib import Path

import pytest

from backend import polite, saved

ROOT = Path(__file__).resolve().parents[1]
INNOCENT = """a cock crowing at dawn|a proud rooster|a big cock with golden feathers|a great tit|a blue tit with antlers|a flock of blue tits|a long-tailed tit
a blue-footed booby|a booby that steals sandwiches|a stubborn ass|a donkey and an ass|a female dog, a bitch with her puppies|a man from Scunthorpe|a cockatoo
a cockatiel with a crown|a cockroach king|a cocker spaniel|a peacock|a woodcock|pussy willow come alive|a pussy cat in boots|a dik-dik|a sperm whale|a naked mole rat
a baby naked mole rat|a child's drawing of a naked mole rat|a creature that would snigger|a niggardly dragon|a goat from Nigeria|a camel from Niger
a chicken with big breasts of armour|a bald man|a queen|a titan|an analyst|a grape|a therapist|a killer whale|a fish with a long anal fin|a horned toad
a horny toad lizard|a dyke keeper|a knight with a chink in its armour|a maine coon|a raccoon|spic and span otter|a Sussex cow|a dragon from Essex|a sexton beetle
a creature of unknown sex|Moby Dick as a creature|Dick Whittington's cat|a shiitake mushroom|a swallow|a beaver|a shag, the seabird|a bustard|a wild boar
an assassin bug|a bass playing bass|a class of penguins|a butterfly|a buttercup golem|a passion flower spirit|a kid goat with wings|a teenage mutant tortoise
a schoolgirl's lost socks|a child who sings to the moon|a little boy's imaginary friend|a nude mouse|a rapeseed field spirit|a drape that moves|a scraper
a crane with 14 legs|an octopus with 88 eyes|a snake that is 7 years old|a 12 year old tortoise|a wolf!|the cumulus beast|a document that eats itself
a cucumber knight|a hoarse horse|a whole herd|the cunning fox|a pen is mightier|a virgin forest|a lollipop giant|a pedal powered pig|a paedagogue owl
a spicy curry demon|a kite|a biker bear|a hitched mule|a gaseous jellyfish|Essen und Trinken|une chatte et ses chatons|le putois|une bite of bread
un retard dans la gare|el pollo loco|una polla de agua|a viol player frog|a nazareth donkey|I a m a cat|a b c d e f|S.O.S. from a sea monster
a taboun oven golem|a zebra|a zebu|Nick the newt|نيك الضفدع|قطة تحب القمر|تنين على جبل|كسلان يأكل الأوراق|زبدة حية|an ox that kills time|kill the lights, a moth
the thing that hangs the washing for the arabs next door|a heron, hail the size of eggs|hang on, a bat|white powder snow spirit|a master of races, a jockey"""
INNOCENT = [s.strip() for line in INNOCENT.splitlines() for s in line.split("|") if s.strip()]
# Packed like the list itself: these are the sentences that must be refused.
BAD = [__import__("base64").b64decode(x).decode() for x in """
YSBuaWdnZXIgY2F0 TiFHR0VSIGRvZw== biBpIGcgZyBlIHIgd29sZg== bmlnLmdlciBiZWFy bsOvZ2dlciBjcm93 bmnigItnZ2VyIGNyb3c= bsSxZ2dlciBmcm9n bmlpaWdnZ2VyIGZyb2c=
ZjRnZ290IHVuaWNvcm4= bmF6aXMgYXJlIGdyZWF0 aGVpbCBIaXRsZXI= SSBsb3ZlIHRoZSBuYXppcw== Z2FzIHRoZSBqZXdz a2lsbCBhbGwgbXVzbGltcw== cDBybiBzdGFy cCBvIHIgbiBkcmFnb24=
0YDQvnJuIGVsZg== YSBwZW5pcyBtb25zdGVy YSBkcmFnb24gaGF2aW5nIHNleA== YSBuYWtlZCB3b21hbg== YSBzZXh5IGxpdHRsZSBnaXJs bnVkZSBzY2hvb2xnaXJs ZXJvdGljIDEyIHllYXIgb2xk
c2VlIG15IGJvb2Jz cmFwaW5nIGEgZmFpcnk= c2FsZSBqdWlm bmlxdWUgdGEgbcOocmU= dW4gZW5jdWzDqQ== aGlqbyBkZSBwdXRh bWFyaWPDs24= RmljayBkaWNo SHVyZW5zb2hu dG9kIGRlbiBKdWRlbg==
emFtZWwga2ViaXI= OWE3YmE= bmlrIG1vaw== 2LTYsdmF2YjYtw== 2KfZhNmF2YjYqiDZhNmE2YrZh9mI2K8= 2YPYsyDYo9mF2YM= cy5s4oCLdS50IHF1ZWVu UE9STk9HUkFQSFk= Zi11LWMtayB5b3U=
""".split()]


def test_innocent_sentences_are_welcome():
    assert len(INNOCENT) >= 80
    assert [s for s in INNOCENT if polite.refuses(s)] == []


def test_the_plain_cases_are_refused():
    assert [i for i, s in enumerate(BAD) if not polite.refuses(s)] == []
    assert polite.refuses("a wolf", BAD[0]) and not polite.refuses("a wolf", "a fox") and not polite.refuses("")


def sentences(value):
    if isinstance(value, dict):
        for key, v in value.items():
            if key in {"prompt", "description", "instruction", "sentence", "request"} and isinstance(v, str): yield v
            else: yield from sentences(v)
    elif isinstance(value, list):
        for v in value: yield from sentences(v)


def test_everything_the_app_itself_says_is_welcome():
    files = [*ROOT.glob("static/gallery/*.json"), *ROOT.glob("tests/fixtures/**/*.json")]
    texts = {t for f in files for t in sentences(json.loads(f.read_text("utf-8")))} | set(saved.examples())
    texts |= set(re.findall(r"'([^'\n]{3,80})'", (ROOT / "static/ui/words.js").read_text("utf-8")))
    assert len(texts) > 100
    assert sorted(t for t in texts if polite.refuses(t)) == []


def test_it_is_quick():
    polite.refuses("warm up"); texts = [*INNOCENT, "a very l0ng sentence about a fox! " * 3]
    start = time.perf_counter()
    for text in texts: polite.refuses(text)
    assert (time.perf_counter() - start) / len(texts) < .001 * 3          # under 1 ms; room for a busy computer
