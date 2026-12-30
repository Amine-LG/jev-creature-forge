"""Beasts everybody knows from tales: a griffin, a dragon, a unicorn. Each one is a row of library/legends.json:
  looks   the text Jev reads
  near    the measured animal it stands closest to. It lends its size, its walk and its voice, and single parts when only a part is wanted
  build   the orders that lay the whole beast down, the same ones everything else is built with
A new beast is a new row there and a name in the group `legend_beasts` of library/groups.json."""
from __future__ import annotations

from . import library


def beast(key: str | None) -> dict | None: return library.load().get("legends", {}).get(key)


def names() -> dict[str, str]: return {k: row["looks"].split(":")[0] for k, row in library.load().get("legends", {}).items()}


def stand_in(key: str) -> str:
    """The measured animal behind a beast from tales; any other animal is itself."""
    row = beast(key); return row["near"] if row else key


def tales(group: str) -> bool:
    """Whether this kind of animals is known only from tales."""
    return any(beast(m) for m in (library.load()["groups"].get(group) or {}).get("members", ()))


def part_of(key: str, owner: str | None) -> str:
    """Whose part a beast from tales wears there: the head of a griffin is that of an eagle."""
    row = beast(key); first = row["build"][0]; return (first.get("owners") or {}).get(owner) or first["from"]


def made_of(key: str | None) -> set[str]:
    """The measured animals a beast from tales is laid down from: a centaur is part horse by itself."""
    row = beast(key); return {x for o in row["build"] if o["do"] == "whole" for x in (o["from"], o.get("with"), *(o.get("owners") or {}).values()) if x} | {row["near"]} if row else set()


SIGNS = {"wings", "horns", "back", "crest"}


def signs(key: str | None, coat: bool = False) -> list[dict]:
    """What shows a beast from tales in a mixture with another animal: its wings, its horns, the thorns on its back, and its colour when the coat is its own."""
    row = beast(key); return [dict(o) for o in row["build"] if o["do"] in SIGNS or o.get("part") in SIGNS or coat and o["do"] == "paint" and o.get("part") == "coat"] if row else []
