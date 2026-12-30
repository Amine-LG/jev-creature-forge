"""Local studio, identical entry point on Windows and Linux."""
import asyncio
import contextlib
import json
import math
import os
import sqlite3
import unicodedata

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.responses import HTMLResponse, JSONResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field, field_validator
from starlette.middleware.trustedhost import TrustedHostMiddleware

from . import about, door, hosted, line, money, people, quiet, runs, visitors
from .assets import Assets, Smaller
from .config import ROOT, MODEL, LEDGER, PASS_ID, PASS_SOFT_CAP
from .card import valid as valid_card
from .choices import choices
from .compile import exchanged, sound
from .told import explain
from .edits import RESTORES, edit, exchanged as in_an_edit, switch
from .forge import generate
from .looks import decode_image, look
from .migrations import migrate_genome
from .phenotype import alternatives, build, without_jev
from .compile import sound
from .words_only import versus
from .revise import PARTS, SETTINGS, valid as valid_edits
from .saved import tidy
from .runtime_settings import api_key_status, clear_runtime_api_key, set_runtime_api_key
from .schema import GENES, LIKENESS_GENE_IDS, PRESENCE_GENE_IDS
from .errors import InvalidOperation
from .scopes import validate_properties
from jev_lab.core import BudgetExceeded, BudgetLedger, JevRequestError

@contextlib.asynccontextmanager
async def lifespan(_):
    """While the hosted site runs, kept runs that are too old are deleted, also when nobody comes by."""
    sweeping = asyncio.create_task(runs.sweeping()) if hosted.ON else None
    try: yield
    finally:
        if sweeping: sweeping.cancel()


app = FastAPI(
    lifespan=lifespan,
    title=about.ABOUT["name"],
    description=f"Describe a creature. Jev, a model by TypeSafe, decides what it is; code builds it. By {about.ABOUT['author']}, {about.ABOUT['repo']}",
    version=about.VERSION, **({"docs_url": None, "redoc_url": None, "openapi_url": None} if hosted.ON else {}),
)
if visitors.PUBLIC: quiet.hush(); visitors.sweep()
app.add_middleware(Smaller)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver", *visitors.HOSTS])
FILES = Assets(directory=ROOT / "static", public=visitors.PUBLIC); app.mount("/static", FILES, name="static")


class Turns:
    """One forge at a time for each open page. Two pages, or two people, never stop each other's work."""
    def __init__(self): self.pages: dict[str, dict] = {}
    def of(self, page: str) -> dict: return self.pages.setdefault(page, {"lock": asyncio.Lock(), "stop": None})
    def locked(self) -> bool: return self.busy() > 0
    def busy(self, start: str = "") -> int: return sum(t["lock"].locked() for page, t in self.pages.items() if page.startswith(start))
    def tidy(self, page: str) -> None:
        if len(self.pages) > 50 and not self.pages[page]["lock"].locked(): self.pages.pop(page)


class Pieces(StreamingResponse):
    """An answer that comes line by line. When somebody hangs up in between, it ends now, and not whenever Python next tidies up its memory."""
    def __init__(self, events, end, **more): super().__init__(events, **more); self.end = end
    async def __call__(self, scope, receive, send):
        try: await super().__call__(scope, receive, send)
        finally: await self.body_iterator.aclose(); await self.end()


run_lock = Turns()
STORAGE_ERROR = "Could not access local evidence. Check free disk space and write access to FORGE_DATA_DIR (artifacts by default)."


def trimmed(value):
    """Words as somebody meant them: no spaces around them, and none of the invisible control characters that no keyboard types."""
    return "".join(c for c in value if c in "\n\t" or unicodedata.category(c) != "Cc").strip() if isinstance(value, str) else value


class PromptRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    prompt: str = Field(min_length=2, max_length=1000)

    @field_validator("prompt", mode="before")
    @classmethod
    def trim_prompt(cls, value):
        return trimmed(value)


class GenerateRequest(PromptRequest):
    """One sentence, or a whole description: as long as the page allows (static/ui/ask.js)."""


class GenomeBody(BaseModel):
    """A validated creature: known genes only, each inside its authored domain."""
    model_config = ConfigDict(extra="forbid")
    genome: dict[str, object]
    history: list[dict] = Field(default_factory=list, max_length=2000)

    @field_validator("genome")
    @classmethod
    def genome_whole(cls, v):
        """A value of a kind that no creature has makes a check below trip over it: that too is a damaged creature."""
        try: return cls.genome_valid(v)
        except (TypeError, KeyError, AttributeError, OverflowError): raise ValueError("Invalid creature") from None

    @classmethod
    def genome_valid(cls, v):
        v = {("carriage" if k == "mood" else k): x for k, x in v.items() if k != "growth_on" and not (k == "mood" and "carriage" in v)}      # names an earlier version saved under: such a creature must stay open
        if not v or set(v) - set(GENES) - {"scoped_properties", "likeness", "sources", "human_build", "edits", "card", "said", "built", "judged", "metres", "carriage", "changes", "sculpted", "folk"}:
            raise ValueError("Unknown or empty genome")
        if v.get("sculpted", 1) != 1 or isinstance(v.get("sculpted"), (bool, float)): raise ValueError("Invalid genome")
        if v.get("hands") == "hooves":                    # creatures forged before this was fixed must stay editable
            v = {**v, "hands": "human"}
        for key, value in v.items():
            if key == "sculpted": continue
            if key == "folk":
                if not people.sound(value): raise ValueError("Invalid person")
                continue
            if key == "scoped_properties":
                validate_properties(value)
                continue
            if key == "likeness":
                if not isinstance(value, dict) or set(value) - set(LIKENESS_GENE_IDS) or not all(isinstance(p, dict) and all(k in GENES["species_like"].options and isinstance(x, (int, float)) and 0 <= x <= 1 for k, x in p.items()) for p in value.values()):
                    raise ValueError("Invalid likeness")
                continue
            if key == "sources":
                if not isinstance(value, list) or len(value) > 3 or any(x not in GENES["owner_head"].options or x in {"mix", "none"} for x in value):
                    raise ValueError("Invalid sources")
                continue
            if key == "human_build":
                if value not in {"human", "woman"}:
                    raise ValueError("Invalid human build")
                continue
            if key == "card":
                if not valid_card(value):
                    raise ValueError("Invalid card")
                continue
            if key == "changes":                          # the answers of every edit, for "What if?"
                if not isinstance(value, list) or len(value) > 100 or not all(isinstance(c, dict) and not set(c) - {"judged", "was", "rows", "about", "part"} and sound(c.get("judged")) and isinstance(c.get("rows"), int) and 0 <= c["rows"] <= 2000 and isinstance(c.get("was"), dict) and not set(c["was"]) - set(RESTORES)
                                                                              and (c.get("part") is None or c["part"] in PARTS) and c.get("about") in {None, "look", "act", "other"} for c in value):
                    raise ValueError("Invalid changes")
                for c in value:
                    if was := {k: x for k, x in c["was"].items() if x is not None}: cls.genome_valid(was)
                continue
            if key == "judged":
                if not sound(value):
                    raise ValueError("Invalid answers")
                continue
            if key == "metres" and (isinstance(value, bool) or not isinstance(value, (int, float))): raise ValueError("Invalid metres")
            if key in {"metres", "carriage"}:
                if not all(isinstance(x, (int, float)) and not isinstance(x, bool) and 0 <= x <= 100 for x in (value.values() if isinstance(value, dict) else [value])):
                    raise ValueError(f"Invalid {key}")
                continue
            if key in {"edits", "said", "built"}:
                if not valid_edits(value):
                    raise ValueError("Invalid edits")
                continue
            gene = GENES[key]
            if key in PRESENCE_GENE_IDS:
                if not isinstance(value, bool):
                    raise ValueError(f"Invalid presence boolean: {key}")
            elif gene.primitive == "choice" and (not isinstance(value, str) or value not in gene.options):
                raise ValueError(f"Invalid choice: {key}")
            if gene.primitive == "noul" and not isinstance(value, bool):
                raise ValueError(f"Invalid boolean: {key}")
            if gene.primitive == "score" and (isinstance(value, bool) or not isinstance(value, (float, int)) or not math.isfinite(value) or not 0 <= value <= len(gene.scale)-1):
                raise ValueError(f"Invalid score: {key}")
        return v


class WhatIfRequest(GenomeBody):
    id: str = Field(min_length=1, max_length=80)
    option: str = Field(min_length=1, max_length=300)
    again: bool = False                                              # ask Jev the later rounds once more


class ChoicesRequest(GenomeBody):
    part: str

    @field_validator("part")
    @classmethod
    def part_known(cls, v):
        if v not in PARTS:
            raise ValueError("Unknown part")
        return v


class PhenotypeRequest(GenomeBody):
    without_jev: bool = False
    habitat: str | None = None

    @field_validator("habitat")
    @classmethod
    def habitat_known(cls, v):
        if v is not None and v not in SETTINGS:
            raise ValueError("Invalid place")
        return v


class EditRequest(PromptRequest, GenomeBody):
    instruction: str = Field(min_length=2, max_length=500)
    part: str | None = None                                # the part that was tapped, if any

    @field_validator("instruction", mode="before")
    @classmethod
    def trim_instruction(cls, value): return trimmed(value)

    @field_validator("part")
    @classmethod
    def part_known(cls, v):
        if v is not None and v not in PARTS: raise ValueError("Unknown part")
        return v


class SwitchRequest(GenomeBody):
    gene: str = Field(max_length=60)
    value: str = Field(max_length=60)


class LookRequest(GenomeBody):
    image: str = Field(max_length=9_000_000)


class Closed(Exception):
    """The hosted site says no, before anything is asked or built: a code of hosted.SAYS."""
    def __init__(self, code: str, wait: int = 0): self.code, self.wait = code, wait; super().__init__(code)
    def answer(self) -> JSONResponse:
        return JSONResponse({"detail": hosted.says(self.code), "code": self.code, "back_at": money.midnight() if self.code in hosted.REFILLS else None, **({"wait": self.wait} if self.wait else {})},
                            status_code=hosted.STATUS.get(self.code, 503), headers={**SAFE, "Cache-Control": "no-store", **({"Retry-After": str(self.wait)} if self.wait else {})})


def at_the_door(request: Request) -> None:
    """For every request to the hosted site, files too: no keys, nothing that is only for home, and a limit for each minute."""
    path = request.url.path
    if seconds := door.wait(request, "ask" if path in ASKS else "check" if path in {"/api/check", "/api/invite"} else "work" if path in OPENS or path == "/api/schema" else "read"): raise Closed("too_fast", seconds)
    if request.headers.get("x-jev-key"): raise Closed("own_key")
    if path in {"/api/look", "/api/settings/api-key"}: raise Closed("not_here")
    if request.method == "POST" and path.startswith("/api/") and request.headers.get("x-creature-files") != FILES.state: raise Closed("updated")      # a page from before the last update: its questions and our answers may not fit any more


def typed(request: Request, *texts: str) -> "money.Purse | None":
    """Before a sentence goes to Jev on the hosted site: a person typed it, and it is one we make. At home nothing is asked here."""
    if not hosted.ON: return None
    from .polite import refuses
    if not visitors.paid_for(): raise Closed("opens_soon")
    visitor = invited_or_public(request)
    if not visitor.checked: raise Closed("check_needed")
    if refuses(*texts): raise Closed("not_allowed")
    return purse_of(visitor)


def purse_of(visitor: door.Visitor) -> money.Purse: return money.Purse(visitor.id, visitor.address, visitor.invites)


def invited_or_public(request: Request) -> door.Visitor:
    """While the site is private, everybody without the invitation is told it opens soon, before anything else is done with them."""
    visitor = door.who(request)
    if code := money.gate(visitor.id, visitor.invites): raise Closed(code)
    return visitor


DAMAGED = "This creature is damaged or too old, so it cannot be opened."
OPENS = {"/api/phenotype", "/api/choices", "/api/versus", "/api/switch", "/api/whatif"}      # pure code: what breaks there is the creature that was sent
ASKS = {"/api/generate", "/api/edit"}
SAFE = {"X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY"}


@app.middleware("http")
async def local_guard(request: Request, call_next):
    if hosted.ON:
        try: at_the_door(request)
        except Closed as no: return no.answer()
    if request.method == "POST":
        origin = request.headers.get("origin")
        allowed_origins = {"http://127.0.0.1:8050", "http://localhost:8050", *(f"{scheme}://{h}" for h in visitors.HOSTS for scheme in ("https", "http"))}
        if request.url.hostname in {"localhost", "127.0.0.1"}:
            allowed_origins.add(f"{request.url.scheme}://{request.url.netloc}")
        if request.headers.get("x-creature-forge") != "1" or (origin and origin not in allowed_origins):
            return JSONResponse({"detail": "Local request header/origin required"}, status_code=403)
        size = request.headers.get("content-length", "")
        if not size.isdigit() or int(size) > (800_000 if hosted.ON else 9_500_000 if request.url.path == "/api/look" else 2_000_000):
            return JSONResponse({"detail": "This request is too large."}, status_code=413)
    if (place := await door.begin_work(request) if hosted.ON and request.url.path in OPENS else "") is None: return Closed("too_fast", 1).answer()
    try:
        if place: await asyncio.wait_for(request.body(), door.SLOWEST)
        response = await call_next(request)
    except TimeoutError: response = JSONResponse({"detail": "The request came too slowly. Try again."}, status_code=408)
    except (OSError, sqlite3.Error): response = JSONResponse({"detail": STORAGE_ERROR}, status_code=503)
    except Exception as error:                                       # told by kind and place only: the words of an error can quote what was sent
        quiet.log.error("%s %s", request.url.path, quiet.places(error))
        response = JSONResponse({"detail": DAMAGED}, status_code=422) if request.url.path in OPENS else JSONResponse({"detail": "Something went wrong. Try again."}, status_code=500)
    finally:
        if place: door.end_work(place)
    response.headers.update(SAFE)
    if hosted.ON: response.headers["Referrer-Policy"] = "strict-origin"      # the robot check has to see which site it stands on; never more than that
    if request.url.path == "/": response.headers["Cache-Control"] = "no-cache"
    if request.url.path.startswith("/api/") or "set-cookie" in response.headers: response.headers["Cache-Control"] = "no-store"          # one visitor's answer is never kept for the next, by nobody on the way
    return response


@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, error: RequestValidationError):
    # Pydantic's default response includes submitted values. Return locations and
    # authored validation messages only, never the input body or exception context.
    problems = [{"loc": list(item["loc"]), "msg": item["msg"]} for item in error.errors()]
    return JSONResponse({"detail": problems}, status_code=422, headers={"Cache-Control": "no-store"})


@app.head("/", include_in_schema=False)                              # programs that check links ask this way
@app.get("/")
async def index(request: Request):
    page = about.page(f"https://{visitors.HOSTS[0]}" if visitors.HOSTS else str(request.base_url).rstrip("/"), FILES.state, not hosted.ON)
    return HTMLResponse(page, headers={"Cache-Control": "no-cache", "Content-Security-Policy": about.policy(page, hosted.ON)})


@app.exception_handler(Closed)
async def closed(request: Request, no: Closed): return no.answer()


@app.exception_handler(OSError)
@app.exception_handler(sqlite3.Error)
async def storage_error(request: Request, error: Exception):
    return JSONResponse({"detail": STORAGE_ERROR}, status_code=503, headers={"Cache-Control": "no-store"})


@app.get("/api/info")
async def info(request: Request, response: Response):
    response.headers["Cache-Control"] = "no-store"
    if visitors.paid_for() if visitors.PUBLIC else api_key_status()["key_configured"]: line.ready()
    if hosted.ON: return hosted_info(door.who(request))
    if visitors.PUBLIC:                                              # nothing about the owner's key or calls, to anybody
        return {"model": MODEL, "key_configured": False, "key_source": "none", **visitors.status(request)}
    return {"model": MODEL, **api_key_status(),
            "budget": BudgetLedger(LEDGER, pass_id=PASS_ID, pass_cap=PASS_SOFT_CAP).counts()}


def hosted_info(visitor: door.Visitor) -> dict:
    return {"model": MODEL, "key_configured": False, "key_source": "none", "public": True,
            "hosted": {**purse_of(visitor).left(), **({} if visitors.paid_for() else {"why": "opens_soon", "back_at": None}), "site_key": hosted.TURNSTILE_SITE, "checked": visitor.checked, "repo": hosted.REPO, "files": FILES.state, "keep_days": hosted.KEEP_DAYS}}


class InviteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    invite: str = Field(min_length=1, max_length=100)


@app.post("/api/invite")
async def use_invite(settings: InviteRequest, request: Request, response: Response):
    """The secret of an invite link becomes a cookie that holds for this visitor and this link only. The secret is not kept."""
    if not hosted.ON: raise HTTPException(404)
    visitor = door.who(request); stored = money.invitation(settings.invite); response.headers["Cache-Control"] = "no-store"
    if stored:
        door.give(response, visitor._replace(made=0)); door.give_invite(response, visitor, stored)          # a new 30 days, so that both cookies end together
        visitor = visitor._replace(invites=(door.proof(visitor.id, stored),))
    return {**hosted_info(visitor), "invited": bool(stored)}


class CheckRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(min_length=1, max_length=2048)


@app.post("/api/check")
async def person(settings: CheckRequest, request: Request, response: Response):
    """The hosted site asks once for each visit whether somebody is a person. The cookie begins here, not before."""
    if not hosted.ON: raise HTTPException(404)
    visitor = invited_or_public(request)                             # nobody else is even sent to Cloudflare
    if not await door.verify(settings.token, request): raise Closed("check_failed")
    door.give(response, visitor, checked=True); response.headers["Cache-Control"] = "no-store"
    return {"checked": True, "left": purse_of(visitor).left()["left"]}


@app.get("/api/schema")
async def schema():
    """The six rounds and everything Jev can choose from, for people who want to read it. The page does not need it."""
    from .library import load; from .questions import TITLES
    return {"levels": TITLES, "library": {name: [{k: row.get(k) for k in ("id", "looks", "good_for", "suggests") if row.get(k)} for row in rows.values()] for name, rows in load().items() if isinstance(rows, dict)}}


@app.post("/api/settings/api-key")
async def configure_api_key(request: Request):
    """Set or clear a process-local key without ever echoing the submitted value."""
    if visitors.PUBLIC:
        raise HTTPException(403, "On this site your key stays in the page you have open.")
    if run_lock.locked():
        raise HTTPException(409, "A creature is still being made. Change the key when it is done.")
    try:
        body = await request.json()
    except (json.JSONDecodeError, UnicodeDecodeError):
        raise HTTPException(400, "Expected a JSON settings object") from None
    if not isinstance(body, dict) or set(body) != {"api_key"}:
        raise HTTPException(400, "Expected only the api_key setting")
    value = body.get("api_key")
    if not isinstance(value, str) or len(value) > 4096:
        raise HTTPException(400, "API key must be a string of at most 4096 characters")
    if value.strip():
        try:
            set_runtime_api_key(value)
        except ValueError as error:
            raise HTTPException(400, str(error)) from None
    else:
        clear_runtime_api_key()
    return JSONResponse(api_key_status(), headers={"Cache-Control": "no-store"})


def page_of(request: Request) -> str:
    page = request.headers.get("x-creature-page", "")[:40]
    return f"{visitors.visitor(request)} {page}" if visitors.PUBLIC else page


async def begin(iterator, request: Request, purse: "money.Purse | None" = None, change: bool = False, kept: "runs.Run | None" = None):
    page = page_of(request); home = page.split()[0] if page else ""
    if purse: page = page.replace(home, f"{home} {purse.visitor}", 1)          # an office has one address and many people: three each, and never all the places
    if visitors.PUBLIC and not run_lock.of(page)["lock"].locked() and (run_lock.busy() >= visitors.AT_ONCE or purse and run_lock.busy(home) >= visitors.AT_ONCE * 2 // 3 or run_lock.busy(f"{home} {purse.visitor}" if purse else home) >= 3):
        run_lock.tidy(page)
        if kept: await kept.turned_away("site_full")
        raise HTTPException(503, "Many creatures are being made right now. Try again in a moment.")
    # A new submission replaces the one before it from the same page: the old run stops, its calls with it.
    running = run_lock.of(page); lock = running["lock"]
    if lock.locked() and running["stop"]:
        running["stop"].set()
    # Acquire before returning the stream, not when the body iterator first executes.
    try:
        await asyncio.wait_for(lock.acquire(), 2 if lock.locked() and running["stop"] else .05)
    except (asyncio.TimeoutError, TimeoutError):
        if kept: await kept.turned_away("one_at_a_time")
        raise HTTPException(409, "One creature at a time: the last one is still being made.") from None
    try:
        key, shared = visitors.pays(request)                         # after the lock: a second click never costs a second creature
    except ValueError as error:
        lock.release(); run_lock.tidy(page)
        raise HTTPException(503, str(error)) from None
    stop = running["stop"] = asyncio.Event(); run_id, done, freed = None, False, False
    line = lambda event: json.dumps(event, ensure_ascii=False, allow_nan=False) + "\n"

    def tell(code, error=None, refused=False):
        if kept: kept.failed(code, error, refused)

    async def clean_up(step):
        """Runs on its own, so a dropped connection cannot interrupt it half way, and once: the place may be somebody else's a moment later."""
        nonlocal freed
        if freed: return
        freed = True
        try:
            if step and not step.done(): step.cancel()
            if step: await asyncio.gather(step, return_exceptions=True)
            await iterator.aclose()
            if purse and run_id and not done: purse.excuse(run_id)
        finally:
            if running["stop"] is stop: running["stop"] = None
            visitors.forget(run_id)
            lock.release(); run_lock.tidy(page)
            if kept and step: await asyncio.to_thread(lambda: kept.end(*money.cost_of(run_id)))

    async def events():
        nonlocal run_id, done
        visitors.use(key, shared, purse); step, halt = None, asyncio.ensure_future(stop.wait())
        try:
            while True:
                step = asyncio.ensure_future(anext(iterator))
                await asyncio.wait({step, halt}, return_when=asyncio.FIRST_COMPLETED)
                if stop.is_set():
                    yield line({"type": "cancelled", "message": "Replaced by a newer request."}); return
                try:
                    event = step.result()
                except StopAsyncIteration:
                    return
                run_id = event.get("run_id") or run_id
                if kept: kept.note(event)
                if purse and event["type"] == "done": done = True; purse.finished(change); event = {**event, "left": purse.left()["left"], "free": not purse.counts(run_id)["run_reserved"]}
                yield line(event)
        except money.Refused as no:
            tell(no.code, None, no.code != "jev_down")
            yield line({"type": "error", "message": str(no), **no.told()})
        except JevRequestError as error:
            tell(f"jev_{error.code}", error)
            if purse: quiet.log.error("Jev did not answer: %s", error.code); code = "jev_off" if error.code == "authentication" else "jev_down"; yield line({"type": "error", "code": code, "message": hosted.says(code), "back_at": None}); return
            yield line({"type": "error", "code": error.code, "message": str(error)})
        except BudgetExceeded as error:
            tell("budget", error); yield line({"type": "error", "code": "budget", "message": "Jev has answered as many questions as this app allows, so I stopped here. Changing API keys will not reset it."})
        except InvalidOperation as error:
            tell("invalid_operation", error); yield line({"type": "error", "code": "invalid_operation", "message": str(error)})
        except (OSError, sqlite3.Error) as error:
            tell("storage", error); yield line({"type": "error", "code": "storage", "message": STORAGE_ERROR})
        except Exception as error:
            quiet.log.error("%s %s", request.url.path, quiet.places(error)); tell("broken", error); yield line({"type": "error", "error_type": type(error).__name__, "message": "Something went wrong while making the creature. Try again."})
        finally:
            halt.cancel(); await asyncio.shield(asyncio.ensure_future(clean_up(step)))

    async def end():
        """Gone before the first line, so that nothing above ever ran: the place is free again all the same."""
        await asyncio.shield(asyncio.ensure_future(clean_up(None)))
    return Pieces(events(), end, media_type="application/x-ndjson", headers={"Cache-Control": "no-store"})


def keeps(purse: "money.Purse | None", *said) -> "runs.Run | None":
    """What is written down of this run (runs.py), where the site keeps runs at all."""
    return runs.Run(purse.visitor, *said) if purse and runs.DAYS else None


@app.post("/api/generate")
async def create(settings: GenerateRequest, request: Request):
    purse = typed(request, settings.prompt); return await begin(generate(tidy(settings.prompt) if hosted.ON else settings.prompt.strip()), request, purse, kept=keeps(purse, settings.prompt))


@app.post("/api/edit")
async def plain_edit(settings: EditRequest, request: Request):
    purse = typed(request, settings.prompt, settings.instruction); kept = keeps(purse, settings.instruction, settings.prompt, settings.part)
    try: build(migrate_genome(settings.genome)[0], settings.history)          # a creature that cannot be drawn is not worth a question to Jev
    except Exception as error:
        quiet.log.error("%s %s", request.url.path, quiet.places(error))
        if kept: await kept.turned_away("damaged", error)
        raise HTTPException(422, DAMAGED) from None
    return await begin(edit(settings.prompt.strip(), settings.instruction.strip(), settings.genome, settings.history, settings.part), request, purse, change=True, kept=kept)


@app.post("/api/choices")
def part_choices(settings: ChoicesRequest):
    """Everything that is possible for one part, for the panel that opens on a tap. Pure code: no Jev call."""
    return choices(settings.part, migrate_genome(settings.genome)[0], settings.history)


@app.post("/api/phenotype")
def phenotype(settings: PhenotypeRequest):
    """Open any creature, old or new, or draw it without Jev's answers. Pure code: no Jev call. Beside the others, not before them: a creature can take a second."""
    genome, version = migrate_genome(settings.genome)
    if settings.without_jev:
        return {"genome": genome, "genome_schema_version": version, "phenotype": without_jev(genome, settings.history), "alternatives": []}
    if settings.habitat:                                             # chosen from the menu: the same order as "put it in the desert"
        genome = {**genome, "edits": [*(o for o in genome.get("edits") or [] if o.get("do") != "place"), {"do": "place", "value": settings.habitat}]}
    ph = build(genome, settings.history)
    return {"genome": genome, "genome_schema_version": version, "phenotype": ph, "alternatives": alternatives(genome, settings.history), "explain": explain(genome, settings.history, ph, build)}


@app.post("/api/versus")
def why_jev(settings: GenomeBody):
    """"Why Jev?": the same sentence built twice by the same code, from what code alone finds in the words and from Jev's saved answers. No Jev call."""
    judged = migrate_genome(settings.genome)[0].get("judged")
    if not sound(judged) or not judged.get("answers") or not judged.get("description"):
        raise HTTPException(409, "This creature was kept without Jev's answers.")
    return versus(judged)


@app.post("/api/switch")
def runner_up(settings: SwitchRequest):
    """Use the answer Jev ranked second. Stored probabilities only: no Jev call."""
    try:
        genome, history = switch(settings.genome, settings.history, settings.gene, settings.value)
    except InvalidOperation as error:
        raise HTTPException(409, str(error)) from None
    ph = build(genome, history)
    return {"genome": genome, "decisions": history, "phenotype": ph, "alternatives": alternatives(genome, history), "explain": explain(genome, history, ph, build)}


@app.post("/api/whatif")
async def what_if(settings: WhatIfRequest, request: Request):
    """Another answer in place of the winner: the saved answers go through compile() again. No Jev call.
    With `again` Jev is asked all later rounds once more, because they were asked with the old answer in mind. Same events as /api/generate."""
    if settings.again:
        from .questions import back_to, trusted
        judged = settings.genome.get("judged") or {}
        try: judged, last = back_to(trusted(judged), settings.id, settings.option)
        except (KeyError, IndexError, TypeError, ValueError, AttributeError): raise HTTPException(409, "Jev did not weigh that answer, so nothing can be asked from there.") from None
        if hosted.ON and (seconds := door.wait(request, "ask")): raise Closed("too_fast", seconds)
        purse = typed(request, str(judged["description"])); return await begin(generate(judged["description"], judged, last), request, purse, change=True)
    try:
        if settings.id.startswith("edit"): new = await run_in_threadpool(in_an_edit, settings.genome, settings.history, settings.id, settings.option); return {**{k: v for k, v in new.items() if k != "rows"}, "tree": new["rows"]}
        new = await run_in_threadpool(exchanged, settings.genome, settings.id, settings.option)
    except InvalidOperation as error:
        raise HTTPException(409, str(error)) from None
    history = [*new["decisions"], *(d for d in settings.history if d.get("origin") == "edit")]; ph = await run_in_threadpool(build, new["genome"], history)
    return {"genome": new["genome"], "decisions": history, "tree": new["rows"], "note": " ".join(new["notes"]) or None, "phenotype": ph}


@app.post("/api/look")
async def look_at(settings: LookRequest, request: Request):
    """Optional: ask Jev what the current picture shows. Reports only."""
    try: visitors.use(*visitors.pays(request))
    except ValueError as error: raise HTTPException(503, str(error)) from None
    lock = run_lock.of(page_of(request))["lock"]
    if lock.locked():
        raise HTTPException(409, "One creature at a time: the last one is still being made.")
    async with lock:
        try:
            return await look(decode_image(settings.image), settings.genome)
        except InvalidOperation as error:
            raise HTTPException(400, str(error)) from None
        except BudgetExceeded:
            raise HTTPException(429, "The local Jev call budget has been reached.") from None
        except JevRequestError as error:
            raise HTTPException(502, str(error)) from None


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host=os.environ.get("FORGE_BIND", "127.0.0.1"), port=int(os.environ.get("FORGE_PORT", 8050)), access_log=False)
