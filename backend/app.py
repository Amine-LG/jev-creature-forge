"""Local studio, identical entry point on Windows and Linux."""
import asyncio
import json
import math
import sqlite3

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, field_validator
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .config import ROOT, MODEL, LEDGER, PASS_ID, PASS_SOFT_CAP
from .card import valid as valid_card
from .told import explain
from .edits import edit, switch
from .forge import generate, mutate
from .looks import decode_image, look
from .migrations import migrate_genome
from .phenotype import alternatives, build, without_jev
from .revise import PARTS, SETTINGS, valid as valid_edits
from .runtime_settings import (
    api_key_status,
    clear_runtime_api_key,
    get_api_key,
    set_runtime_api_key,
)
from .schema import GENES, LIKENESS_GENE_IDS, PRESENCE_GENE_IDS, public_schema
from .errors import InvalidOperation
from .scopes import validate_properties
from jev_lab.core import BudgetExceeded, BudgetLedger, JevRequestError

app = FastAPI(
    title="Jev Creature Forge",
    description="Local semantic creature compiler powered by Jev and deterministic 3D anatomy.",
    version="2.0.0",
)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"])
app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")
class Turns:
    """One forge at a time for each open page. Two pages, or two people, never stop each other's work."""
    def __init__(self): self.pages: dict[str, dict] = {}
    def of(self, page: str) -> dict: return self.pages.setdefault(page, {"lock": asyncio.Lock(), "stop": None})
    def locked(self) -> bool: return any(t["lock"].locked() for t in self.pages.values())
    def tidy(self, page: str) -> None:
        if len(self.pages) > 50 and not self.pages[page]["lock"].locked(): self.pages.pop(page)


run_lock = Turns()
STORAGE_ERROR = "Could not access local evidence. Check free disk space and write access to FORGE_DATA_DIR (artifacts by default)."


class PromptRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    prompt: str = Field(min_length=2, max_length=1000)

    @field_validator("prompt", mode="before")
    @classmethod
    def trim_prompt(cls, value):
        return value.strip() if isinstance(value, str) else value


class GenerateRequest(PromptRequest):
    pass


class GenomeBody(BaseModel):
    """A validated creature: known genes only, each inside its authored domain."""
    model_config = ConfigDict(extra="forbid")
    genome: dict[str, object]
    history: list[dict] = Field(default_factory=list, max_length=2000)

    @field_validator("genome")
    @classmethod
    def genome_valid(cls, v):
        if not v or set(v) - set(GENES) - {"scoped_properties", "likeness", "sources", "human_build", "edits", "card", "said"}:
            raise ValueError("Unknown or empty genome")
        if v.get("hands") == "hooves":                    # creatures forged before this was fixed must stay editable
            v = {**v, "hands": "human"}
        for key, value in v.items():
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
            if key in {"edits", "said"}:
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


class PhenotypeRequest(GenomeBody):
    without_jev: bool = False
    habitat: str | None = None

    @field_validator("habitat")
    @classmethod
    def habitat_known(cls, v):
        if v is not None and v not in SETTINGS:
            raise ValueError("Invalid place")
        return v


class MutateRequest(PromptRequest, GenomeBody):
    mode: str
    property_id: str | None = None

    @field_validator("mode")
    @classmethod
    def mode_valid(cls, v):
        if v not in {"mutate", "stranger", "closer", "property"}:
            raise ValueError("Unsupported mode")
        return v


class EditRequest(PromptRequest, GenomeBody):
    instruction: str = Field(min_length=2, max_length=400)
    part: str | None = None                                # the part that was tapped, if any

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


@app.middleware("http")
async def local_guard(request: Request, call_next):
    if request.method == "POST":
        origin = request.headers.get("origin")
        allowed_origins = {"http://127.0.0.1:8050", "http://localhost:8050"}
        if request.url.hostname in {"localhost", "127.0.0.1"}:
            allowed_origins.add(f"{request.url.scheme}://{request.url.netloc}")
        if request.headers.get("x-creature-forge") != "1" or (origin and origin not in allowed_origins):
            return JSONResponse({"detail": "Local request header/origin required"}, status_code=403)
    response = await call_next(request)
    if request.url.path == "/" or request.url.path.startswith("/static/"):
        response.headers["Cache-Control"] = "no-store, max-age=0"
        response.headers["Pragma"] = "no-cache"
    return response


@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, error: RequestValidationError):
    # Pydantic's default response includes submitted values. Return locations and
    # authored validation messages only, never the input body or exception context.
    problems = [{"loc": list(item["loc"]), "msg": item["msg"]} for item in error.errors()]
    return JSONResponse({"detail": problems}, status_code=422, headers={"Cache-Control": "no-store"})


@app.get("/")
async def index():
    return FileResponse(ROOT / "static/index.html")


@app.exception_handler(OSError)
@app.exception_handler(sqlite3.Error)
async def storage_error(request: Request, error: Exception):
    return JSONResponse({"detail": STORAGE_ERROR}, status_code=503, headers={"Cache-Control": "no-store"})


@app.get("/api/info")
async def info(response: Response):
    response.headers["Cache-Control"] = "no-store"
    return {"model": MODEL, **api_key_status(),
            "schema": public_schema(),
            "budget": BudgetLedger(LEDGER, pass_id=PASS_ID, pass_cap=PASS_SOFT_CAP).counts()}


@app.post("/api/settings/api-key")
async def configure_api_key(request: Request):
    """Set or clear a process-local key without ever echoing the submitted value."""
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
    return request.headers.get("x-creature-page", "")[:40]


async def begin(iterator, page: str = ""):
    try:
        key = get_api_key()
    except ValueError as error:
        raise HTTPException(503, str(error)) from None
    if not key:
        raise HTTPException(503, "Making creatures needs a Jev key: the TypeSafe API key you can add in Settings. The ready-made creatures work without one.")
    # A new submission replaces the one before it from the same page: the old run stops, its calls with it.
    running = run_lock.of(page); lock = running["lock"]
    if lock.locked() and running["stop"]:
        running["stop"].set()
    # Acquire before returning the stream, not when the body iterator first executes.
    try:
        await asyncio.wait_for(lock.acquire(), 2 if lock.locked() and running["stop"] else .05)
    except (asyncio.TimeoutError, TimeoutError):
        raise HTTPException(409, "One creature at a time: the last one is still being made.") from None
    stop = running["stop"] = asyncio.Event()
    line = lambda event: json.dumps(event, ensure_ascii=False, allow_nan=False) + "\n"

    async def clean_up(step):
        """Runs on its own, so a dropped connection cannot interrupt it half way."""
        try:
            if step and not step.done(): step.cancel()
            if step: await asyncio.gather(step, return_exceptions=True)
            await iterator.aclose()
        finally:
            if running["stop"] is stop: running["stop"] = None
            lock.release(); run_lock.tidy(page)

    async def events():
        step, halt = None, asyncio.ensure_future(stop.wait())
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
                yield line(event)
        except JevRequestError as error:
            yield line({"type": "error", "code": error.code, "message": str(error)})
        except BudgetExceeded:
            yield line({"type": "error", "code": "budget", "message": "Jev has answered as many questions as this app allows, so I stopped here. Changing API keys will not reset it."})
        except InvalidOperation as error:
            yield line({"type": "error", "code": "invalid_operation", "message": str(error)})
        except (OSError, sqlite3.Error):
            yield line({"type": "error", "code": "storage", "message": STORAGE_ERROR})
        except Exception as error:
            yield line({"type": "error", "error_type": type(error).__name__, "message": "Something went wrong while making the creature. Try again."})
        finally:
            halt.cancel(); await asyncio.shield(asyncio.ensure_future(clean_up(step)))
    return StreamingResponse(events(), media_type="application/x-ndjson", headers={"Cache-Control": "no-store"})


@app.post("/api/generate")
async def create(settings: GenerateRequest, request: Request):
    return await begin(generate(settings.prompt.strip()), page_of(request))


@app.post("/api/mutate")
async def change(settings: MutateRequest, request: Request):
    return await begin(mutate(settings.prompt.strip(), settings.genome, settings.history, settings.mode, settings.property_id), page_of(request))


@app.post("/api/edit")
async def plain_edit(settings: EditRequest, request: Request):
    return await begin(edit(settings.prompt.strip(), settings.instruction.strip(), settings.genome, settings.history, settings.part), page_of(request))


@app.post("/api/phenotype")
async def phenotype(settings: PhenotypeRequest):
    """Open any creature, old or new, or draw it without Jev's answers. Pure code: no Jev call."""
    genome, version = migrate_genome(settings.genome)
    if settings.without_jev:
        return {"genome": genome, "genome_schema_version": version, "phenotype": without_jev(genome, settings.history), "alternatives": []}
    if settings.habitat:                                             # chosen from the menu: the same order as "put it in the desert"
        genome = {**genome, "edits": [*(o for o in genome.get("edits") or [] if o.get("do") != "place"), {"do": "place", "value": settings.habitat}]}
    ph = build(genome, settings.history)
    return {"genome": genome, "genome_schema_version": version, "phenotype": ph, "alternatives": alternatives(genome, settings.history), "explain": explain(genome, settings.history, ph, build)}


@app.post("/api/switch")
async def runner_up(settings: SwitchRequest):
    """Use the answer Jev ranked second. Stored probabilities only: no Jev call."""
    try:
        genome, history = switch(settings.genome, settings.history, settings.gene, settings.value)
    except InvalidOperation as error:
        raise HTTPException(409, str(error)) from None
    ph = build(genome, history)
    return {"genome": genome, "decisions": history, "phenotype": ph, "alternatives": alternatives(genome, history), "explain": explain(genome, history, ph, build)}


@app.post("/api/look")
async def look_at(settings: LookRequest, request: Request):
    """Optional: ask Jev what the current picture shows. Reports only."""
    if not get_api_key():
        raise HTTPException(503, "Making creatures needs a Jev key: the TypeSafe API key you can add in Settings. The ready-made creatures work without one.")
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
    uvicorn.run(app, host="127.0.0.1", port=8050, access_log=False)
