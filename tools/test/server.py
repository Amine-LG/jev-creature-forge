"""The app on another port, with remembered Jev answers: .venv/bin/python tools/test/server.py 8061   (FORGE_JEV_LIVE=1 asks Jev every time, for timings)."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2])); sys.path.insert(0, str(Path(__file__).resolve().parent))
if os.environ.get("FORGE_JEV_LIVE") != "1":
    import jev_cache
    jev_cache.install()
import uvicorn
from backend.app import app

uvicorn.run(app, host="127.0.0.1", port=int(sys.argv[1]), access_log=False)
