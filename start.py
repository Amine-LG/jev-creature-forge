"""Starts Creature Forge: python start.py

The first start makes a private Python environment in the folder .venv and installs three packages into it.
After that it starts at once. It needs nothing outside Python itself, and works on Windows, macOS and Linux.
Options: --port 8050, --no-browser
"""
from __future__ import print_function
import os
import shutil
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
OLDEST = (3, 11)
VENV = os.path.join(ROOT, ".venv")
WINDOWS = os.name == "nt"
PYTHON = os.path.join(VENV, "Scripts", "python.exe") if WINDOWS else os.path.join(VENV, "bin", "python")
DONE = os.path.join(VENV, "creature-forge.txt")          # what was installed, so the next start can skip it


def stop(words):
    print("\n" + words + "\n")
    sys.exit(1)


def newer_python():
    """This Python is too old: look for a newer one before giving up."""
    for minor in range(16, OLDEST[1] - 1, -1):
        found = shutil.which("python3.%d" % minor)
        if found: return [found]
        if WINDOWS and shutil.which("py") and subprocess.call(["py", "-3.%d" % minor, "-c", ""], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) == 0: return ["py", "-3.%d" % minor]
    return None


def install():
    with open(os.path.join(ROOT, "requirements.txt")) as f: wanted = f.read()
    if os.path.exists(DONE) and os.path.exists(PYTHON):
        with open(DONE) as f:
            if f.read() == wanted: return
    print("First start: getting things ready. This takes about a minute and happens only once.")
    if not os.path.exists(PYTHON) and subprocess.call([sys.executable, "-m", "venv", VENV]):
        stop("Python could not make its own folder here. On Ubuntu or Debian, run this once and start again:\n  sudo apt install python3-venv")
    if subprocess.call([PYTHON, "-m", "pip", "install", "--quiet", "--disable-pip-version-check", "-r", os.path.join(ROOT, "requirements.txt")]):
        stop("The download did not work. Check the internet connection and start again.")
    with open(DONE, "w") as f: f.write(wanted)


def page(port):
    """What answers at this port: our page, somebody else's, or nothing."""
    from urllib.request import urlopen
    try: return "Creature Forge" in urlopen("http://127.0.0.1:%d/" % port, timeout=2).read(4000).decode("utf-8", "replace")
    except Exception as e: return None if "refused" in str(e).lower() or "10061" in str(e) else False


def main():
    if sys.version_info < OLDEST:
        other = newer_python()
        if not other: stop("Creature Forge needs Python 3.11 or newer; this is %d.%d.\nGet it from https://www.python.org/downloads/ and start again." % sys.version_info[:2])
        sys.exit(subprocess.call(other + [os.path.abspath(__file__)] + sys.argv[1:]))
    port, asked = 8050, "--port" in sys.argv
    if asked:
        try: port = int(sys.argv[sys.argv.index("--port") + 1])
        except (IndexError, ValueError): stop("Say which port, for example: --port 8060")
    show = "--no-browser" not in sys.argv
    import webbrowser
    there = page(port)
    if there and not asked:
        print("Creature Forge is already running at http://127.0.0.1:%d" % port)
        if show: webbrowser.open("http://127.0.0.1:%d" % port)
        return
    if there is not None:
        if asked: stop("Port %d is taken by another program. Choose another one." % port)
        port = next((p for p in range(port + 1, port + 40) if page(p) is None), port)
    install()
    import signal
    def leave(*_): raise KeyboardInterrupt
    signal.signal(signal.SIGTERM, leave)
    server = subprocess.Popen([PYTHON, "-m", "uvicorn", "backend.app:app", "--host", "127.0.0.1", "--port", str(port), "--log-level", "warning"], cwd=ROOT)
    try:
        for _ in range(150):
            if server.poll() is not None: stop("Creature Forge could not start. The lines above say why.")
            if page(port): break
            time.sleep(.2)
        else: stop("Creature Forge did not answer. Close this window and start again.")
        print("\nCreature Forge is open at http://127.0.0.1:%d\nKeep this window open while you play. To stop, close it or press Ctrl+C.\n" % port)
        if show: webbrowser.open("http://127.0.0.1:%d" % port)
        server.wait()
    except KeyboardInterrupt: print("\nStopped. See you soon.")
    finally:
        if server.poll() is None:
            server.terminate()
            try: server.wait(8)
            except Exception: server.kill()


if __name__ == "__main__": main()
