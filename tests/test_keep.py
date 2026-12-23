import os
import signal
import subprocess
import sys
import threading
import time
from pathlib import Path

import pytest

from backend import keep

ROOT = Path(__file__).resolve().parents[1]


def keeper(tmp_path, code, **how):
    how = {"pause": .01, "longest": .05, "quick": 30, "tries": 3, "grace": 2, **how}
    return keep.Keeper([sys.executable, "-c", code], keep.logger(tmp_path / "keeper.log"), how.pop("url", None), **how)


def read(tmp_path):
    return (tmp_path / "keeper.log").read_text("utf-8")


def test_restarts_after_a_crash_and_gives_up_loudly(tmp_path):
    assert keeper(tmp_path, "raise SystemExit(7)").run() == 1
    log = read(tmp_path)
    assert log.count("started the app") == 3 and log.count("exit code 7") == 3 and log.count("restart in") == 2
    assert "GIVING UP" in log


def test_no_key_header_environment_or_typed_words_reach_the_log(tmp_path, monkeypatch):
    monkeypatch.setenv("TYPESAFE_API_KEY", "tsk-SECRETTOKEN")
    code = """
import logging, os
print("Authorization: Bearer tsk-SECRETTOKEN"); print(dict(os.environ)); print("a purple dragon", flush=True)
logging.getLogger("creature").error("An order could not be carried out: %s", {"word": "a purple dragon"})
def make(words): raise ValueError(words + "\\n  a purple dragon tsk-SECRETTOKEN\\nPurple")
make("a purple dragon")
"""
    keeper(tmp_path, code, tries=1).run()
    log = read(tmp_path)
    for secret in ("secrettoken", "bearer", "purple", "typesafe"): assert secret not in log.lower()
    assert "Traceback (most recent call last):" in log and "app: ValueError" in log and "in make" in log
    assert "An order could not be carried out" in log and "left out" in log


def test_server_lines_are_kept():
    safe = keep.Safe()
    line = "ERROR:    [Errno 98] error while attempting to bind on address ('127.0.0.1', 8050): address already in use"
    assert safe(line + "\n") == [line]


def test_a_stop_that_was_asked_for_stops_the_app_too(tmp_path):
    k = keeper(tmp_path, "import time; time.sleep(30)")
    threading.Timer(.5, k.stop, (signal.SIGTERM,)).start()
    assert k.run() == 0
    log = read(tmp_path)
    assert "asked to stop by SIGTERM" in log and "shutdown: stopped by SIGTERM" in log and "restart" not in log


def test_an_app_that_stops_answering_is_started_again(tmp_path):
    k = keeper(tmp_path, "import time; time.sleep(30)", url="http://127.0.0.1:1/", every=.05, silent=.3, tries=2)
    assert k.run() == 1
    assert read(tmp_path).count("has not answered") == 2


@pytest.mark.skipif(os.name == "nt", reason="signals of Linux and macOS")
@pytest.mark.parametrize("number", ["SIGINT", "SIGHUP"])
def test_signals_reach_a_real_keeper(tmp_path, number):
    if signal.getsignal(getattr(signal, number)) == signal.SIG_IGN: pytest.skip("this signal is ignored here, as under nohup, and the keeper keeps it that way")
    code = "import sys; from backend import keep; sys.argv=['keep']; keep.Keeper.answers=lambda self: True\n" \
           "import subprocess; real=subprocess.Popen; subprocess.Popen=lambda c, **k: real([sys.executable,'-c','import time; time.sleep(30)'], **k); sys.exit(keep.main())"
    process = subprocess.Popen([sys.executable, "-c", code], cwd=ROOT, env={**os.environ, "FORGE_DATA_DIR": str(tmp_path)}, stdout=subprocess.DEVNULL)
    try:
        for _ in range(100):
            if (tmp_path / "keeper.log").exists() and "started the app" in read(tmp_path): break
            time.sleep(.05)
        process.send_signal(getattr(signal, number))
        assert process.wait(10) == 0
        assert f"shutdown: stopped by {number}" in read(tmp_path)
    finally:
        if process.poll() is None: process.kill()


def test_the_log_stays_small(tmp_path):
    log = keep.logger(tmp_path / "keeper.log", size=500, old=3)
    for _ in range(200): log.info("x" * 50)
    files = list(tmp_path.iterdir())
    assert len(files) == 4 and sum(f.stat().st_size for f in files) <= 2000


def test_the_container_comes_back_by_itself():
    assert "restart: unless-stopped" in (ROOT / "compose.yaml").read_text("utf-8")
