#!/usr/bin/env python3
"""Small opt-in live semantic inspection. Never runs under the normal test suite."""
import argparse
import asyncio
import json
from pathlib import Path
import sys

if __package__ in {None, ""}:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from backend.forge import generate

PROMPTS = [
    "a tiger",
    "a male lion",
    "I want a predator adapted to chasing fast prey over open ground for long distances",
    "a delicate browser adapted to feeding from vegetation far above the ground",
    "make something adapted to finding prey mainly through extremely sensitive hearing in a moonlit desert",
    "a black wolf with a bright blue left eye and a golden right eye",
    "a wolf body with an owl head, feathered wings, and a long fox tail",
    "an invented glass marsh prowler with a feather ruff and four long legs",
    "a dragon without wings, with a short tail and enormous ears",
    "a tiny pink crocodile with enormous ears",
    "a barn owl",
    "a blue six-legged sheep with golden horns",
]

async def main(output: Path):
    records=[]
    for prompt in PROMPTS:
        terminal=None
        async for event in generate(prompt):
            if event['type'] in {'done','rejected'}: terminal=event
        records.append({'prompt':prompt,'result':terminal})
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(records,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description='Opt-in varied live Jev semantic evaluation (normally 12–60 calls).')
    parser.add_argument('--live',action='store_true',help='Acknowledge that this performs paid live TypeSafe calls')
    parser.add_argument('--output',type=Path,default=Path('artifacts/semantic-eval.json'))
    args=parser.parse_args()
    if not args.live: parser.error('--live is required; normal tests never call Jev')
    asyncio.run(main(args.output))
