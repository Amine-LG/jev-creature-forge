"""What reaches the log when something breaks: the kind of error and the places in the code, never a value.

The text of a Python error often quotes what it stumbled over ("KeyError: 'my secret'"), and here that is something a visitor sent."""
from __future__ import annotations

import logging
import os
import traceback

log = logging.getLogger("creature")
# For tests only: a file that gets every error with all its words, while the log stays as quiet as on a real site. Never set it on one.
FULL = os.environ.get("FORGE_TEST_ERRORS", "")


def keep(text: str) -> None:
    if FULL:
        with open(FULL, "a", encoding="utf-8") as f: f.write(text.rstrip() + "\n")


def places(error: BaseException, most: int = 12) -> str:
    """The error without its words, and where it happened, the innermost place last."""
    where = [f"{f.filename.replace(chr(92), '/').rsplit('/', 2)[-2]}/{f.filename.replace(chr(92), '/').rsplit('/', 1)[-1]}:{f.lineno} {f.name}" for f in traceback.extract_tb(error.__traceback__, limit=-most)]
    keep("".join(traceback.format_exception(error))); return f"{type(error).__name__} at " + (" > ".join(where) or "an unknown place")


class NoValues(logging.Filter):
    """For a public site: an error from anywhere, also from the libraries, is told by its kind and place alone."""
    def filter(self, record: logging.LogRecord) -> bool:
        error = record.exc_info[1] if isinstance(record.exc_info, tuple) else None
        if not error and record.levelno >= logging.WARNING: keep(f"{record.name}: {record.getMessage()}")
        if error or record.levelno >= logging.WARNING and record.name != "creature":
            record.msg, record.args = f"{record.name}: {places(error) if error else 'a warning whose words are not kept'}", ()
        record.exc_info = record.exc_text = record.stack_info = None; return True


def hush() -> None:
    for place in (*map(logging.getLogger, ("uvicorn", "uvicorn.error", "asyncio", "creature")), logging.lastResort):          # the last one speaks for every library without a log of its own
        if not any(isinstance(f, NoValues) for f in place.filters): place.addFilter(NoValues())
