"""No API calls: isolated startup/static/API test on Windows and Linux."""
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen

root = Path(__file__).resolve().parents[1]
(root / "artifacts").mkdir(exist_ok=True)
os.environ["FORGE_DATA_DIR"] = tempfile.mkdtemp(prefix="startup-test-", dir=root / "artifacts")
os.environ.pop("TYPESAFE_API_KEY", None)
os.environ["FORGE_KEY_FILE"] = str(Path(os.environ["FORGE_DATA_DIR"]) / "no-key")

# Configure isolation before importing anything which resolves the data path.
from fastapi.testclient import TestClient
from backend.app import app

with TestClient(app) as client:
    root_response = client.get('/')
    asset_response = client.get('/static/anatomy-contract.json')
    assert root_response.status_code == asset_response.status_code == 200
    assert root_response.headers['cache-control'] == asset_response.headers['cache-control'] == 'no-cache'
    assert '/static/app.js' in root_response.text and './ui/progress.js' in client.get('/static/app.js').text
    info = client.get('/api/info').json()
    assert info['model'] == 'jev-1.16.0'
    assert [wave['id'] for wave in client.get('/api/schema').json()['waves']] == ['concept', 'routing', 'structure', 'morphology', 'detail']
    assert info['budget']['phase_reserved'] == 0
print('Standalone startup, API and static assets passed; no Jev calls.')

# Also exercise a real local HTTP process, not just the ASGI test harness.
with socket.socket() as probe:
    probe.bind(('127.0.0.1', 0))
    port = probe.getsockname()[1]
process = subprocess.Popen([sys.executable,'-m','uvicorn','backend.app:app','--host','127.0.0.1','--port',str(port)], cwd=root, env=os.environ.copy(), stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
try:
    for attempt in range(60):
        if process.poll() is not None:
            raise RuntimeError(process.stderr.read().decode())
        try:
            with urlopen(f'http://127.0.0.1:{port}/api/info', timeout=.3) as response:
                info = json.load(response)
                assert info['key_configured'] is False
                assert info['key_source'] == 'none'
            break
        except OSError:
            time.sleep(.1)
    else:
        raise RuntimeError('HTTP startup timed out')
    print('Real local HTTP server responded with auth absent; no Jev calls.')
finally:
    process.terminate()
    process.wait(timeout=10)
    process.stderr.close()
