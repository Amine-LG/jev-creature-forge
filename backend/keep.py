"""Keeps the app running and writes down what happened: python -m backend.keep

It runs `python -m backend.app` as a child and starts it again when it stops without being asked, or when it no longer
answers. What happened, with UTC times, goes to the window and to keeper.log in the data folder (FORGE_DATA_DIR), at most
about 4 MB in four files. Ctrl+C, SIGTERM and SIGHUP stop the keeper and the app together.

The app's output is not copied as it is: only the lines that cannot carry a key, a header or what somebody typed
(see Safe). Of an error that is its kind and the places in the code, never its message.
"""
from __future__ import annotations

import logging
import os
import re
import signal
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from logging.handlers import RotatingFileHandler

from .config import DATA, ROOT

LOG = DATA / "keeper.log"
SIGNALS = [getattr(signal, name) for name in ("SIGINT", "SIGTERM", "SIGHUP") if hasattr(signal, name)]


class Safe:
    """The child's output, one line at a time: what may be written down. Everything not known to be harmless is left out."""
    FRAME = re.compile(r'^  File "[^"]+", line \d+(,? in [\w<>.]+)?$')
    SERVER = re.compile(r"^(INFO|WARNING|ERROR|CRITICAL):     ?[ -~]{0,300}$")          # uvicorn's own sentences
    PLAIN = ("Traceback (most recent call last):", "During handling of the above exception, another exception occurred:",
             "The above exception was the direct cause of the following exception:")
    FATAL = re.compile(r"^(Fatal Python error: [A-Za-z ]+|(Current thread|Thread) 0x[0-9a-f]+ .*\(most recent call first\):|Stack \(most recent call first\):)$")
    OURS = ("An order could not be carried out", "The library asks for something that cannot be built")      # our messages, without what follows

    def __init__(self): self.trace, self.source, self.left = False, 0, 0

    def __call__(self, line: str) -> list[str]:
        line = line.rstrip("\r\n")
        kept = self.kept(line)
        if kept is None:
            self.left += bool(line.strip())
            return []
        return [*self.rest(), kept]

    def rest(self) -> list[str]:
        """Says how much was left out since the last line that was kept."""
        left, self.left = self.left, 0
        return [f"({left} line{'s' * (left > 1)} left out)"] if left else []

    def kept(self, line: str) -> str | None:
        if line in self.PLAIN or self.FATAL.match(line): self.trace, self.source = True, 0; return line
        if self.trace:
            if self.FRAME.match(line): self.source = 3; return line
            if line.startswith("    ") and self.source: self.source -= 1; return line      # the code of that place
            if line and not line[0].isspace():                                              # the kind of the error
                self.trace = False
                kind = re.match(r"([A-Za-z_][\w.]*)(:|$)", line)
                return kind.group(1) if kind else None
            return None
        for ours in self.OURS:
            if line.startswith(ours): return ours
        return line if self.SERVER.match(line) else None


def logger(path=LOG, size: int = 1_000_000, old: int = 3) -> logging.Logger:
    log = logging.Logger("keeper")
    form = logging.Formatter("%(asctime)sZ %(message)s", "%Y-%m-%d %H:%M:%S")
    form.converter = time.gmtime
    handlers: list[logging.Handler] = [logging.StreamHandler(sys.stdout)]
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        handlers.append(RotatingFileHandler(path, maxBytes=size, backupCount=old, encoding="utf-8"))
    except OSError as error:
        print(f"No log file, only this window: {type(error).__name__} at {path}", flush=True)
    for handler in handlers:
        handler.setFormatter(form); log.addHandler(handler)
    return log


def how(code: int) -> str:
    if code >= 0: return f"exit code {code}"
    try: return f"signal {signal.Signals(-code).name}"
    except ValueError: return f"signal {-code}"


class Keeper:
    """Times are in seconds. silent: how long the app may not answer before it counts as stuck; a creature takes far less,
    and making one does not stop the app from answering. quick: a run shorter than this that ends is a quick crash."""
    def __init__(self, command: list[str], log: logging.Logger, url: str | None = None, *, silent=180.0, every=5.0,
                 pause=1.0, longest=30.0, quick=60.0, tries=6, grace=10.0):
        self.command, self.log, self.url = command, log, url
        self.silent, self.every, self.pause, self.longest, self.quick, self.tries, self.grace = silent, every, pause, longest, quick, tries, grace
        self.asked: int | None = None                       # the signal that asked for the stop
        self.web = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def stop(self, number: int, *_):
        if self.asked is None: self.asked = number           # only noted here; the loop does the rest

    def answers(self) -> bool:
        try:
            with self.web.open(self.url, timeout=min(5, self.silent)): return True
        except urllib.error.HTTPError: return True            # a refusal is an answer too
        except Exception: return False

    def read(self, child: subprocess.Popen):
        safe = Safe()
        for raw in iter(lambda: child.stdout.readline(4000), b""):
            for line in safe(raw.decode("utf-8", "replace")): self.log.info("app: %s", line)
        for line in safe.rest(): self.log.info("app: %s", line)

    def end(self, child: subprocess.Popen):
        """Asks the child to stop, and makes it stop if it does not."""
        if child.poll() is None: child.terminate()
        try: child.wait(self.grace)
        except subprocess.TimeoutExpired:
            self.log.info("the app did not stop within %g s, killing it", self.grace)
            child.kill(); child.wait()

    def once(self) -> float:
        """One life of the child, to its end. Returns how long it lived."""
        born = heard = looked = time.monotonic()
        env = {**os.environ, "PYTHONUNBUFFERED": "1", "PYTHONFAULTHANDLER": "1", "PYTHONIOENCODING": "utf-8"}
        # Its own session, so that Ctrl+C comes to the keeper alone and is passed on once.
        child = subprocess.Popen(self.command, cwd=ROOT, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                 stderr=subprocess.STDOUT, start_new_session=os.name != "nt")
        self.log.info("started the app, process %d", child.pid)
        reader = threading.Thread(target=self.read, args=(child,), daemon=True); reader.start()
        stuck = False
        try:
            while child.poll() is None and self.asked is None and not stuck:
                time.sleep(.1)
                if self.url and time.monotonic() - looked >= self.every:
                    if self.answers(): heard = time.monotonic()
                    looked = time.monotonic()
                    stuck = looked - heard >= self.silent
            if stuck: self.log.info("the app has not answered for %d s, stopping it to start it again", looked - heard)
        finally:
            if self.asked is not None:
                self.log.info("asked to stop by %s", signal.Signals(self.asked).name)
            if self.asked is not None or child.poll() is None: self.end(child)
            reader.join(5)
            self.log.info("the app ended: %s, after %d s", how(child.returncode), time.monotonic() - born)
        return time.monotonic() - born

    def run(self) -> int:
        crashes, pause = 0, self.pause
        while self.asked is None:
            lived = self.once()
            if self.asked is not None: break
            if lived >= self.quick: crashes, pause = 0, self.pause
            crashes += 1
            if crashes >= self.tries:
                self.log.info("GIVING UP: the app stopped %d times in a row, each within %g s. It is NOT running. "
                              "Look at the lines above, put it right, and start the keeper again.", crashes, self.quick)
                return 1
            self.log.info("restart in %g s", pause)
            until = time.monotonic() + pause
            while self.asked is None and time.monotonic() < until: time.sleep(.1)
            pause = min(pause * 2, self.longest)
        self.log.info("shutdown: stopped by %s", signal.Signals(self.asked).name)
        return 0


def main() -> int:
    host, port = os.environ.get("FORGE_BIND", "127.0.0.1"), int(os.environ.get("FORGE_PORT", 8050))
    host = {"0.0.0.0": "127.0.0.1", "::": "[::1]"}.get(host, host)
    keeper = Keeper([sys.executable, "-m", "backend.app"], logger(), f"http://{host}:{port}/")
    for number in SIGNALS:
        if signal.getsignal(number) != signal.SIG_IGN: signal.signal(number, keeper.stop)      # under nohup, SIGHUP stays ignored
    keeper.log.info("keeper started, process %d, port %d", os.getpid(), port)
    return keeper.run()


if __name__ == "__main__": sys.exit(main())
