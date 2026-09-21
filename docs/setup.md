# Setup, credentials and local data

## Requirements

- Python **3.12 or newer**; release checks used Python 3.12 on Windows and Ubuntu Linux.
- A current Chromium-based browser supporting JavaScript JSON import attributes. Other browsers have not been verified.
- A TypeSafe API key with access to **`jev-1.13.0`**.
- Node **22+ only for developer tests**. There is no frontend build, npm install or separate backend project needed to run the app.

Runtime dependencies are pinned in [requirements.txt](../requirements.txt). All application modules are included in this repository; an editable package installation is not required.

### Windows / PowerShell

Clone or download this repository, open PowerShell in its root, then run:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m backend.app
```

Open **http://127.0.0.1:8050**, click the gear beside **Describe a creature**, paste your key into **API settings**, then save. Keys entered here stay in server-process memory and are forgotten when it stops. No shell activation or PowerShell execution-policy change is required.

Alternatively, set an environment key before starting. This prompts without placing the literal key in shell command history:

```powershell
$forgeKey = Read-Host 'TypeSafe API key' -AsSecureString
$env:TYPESAFE_API_KEY = [System.Net.NetworkCredential]::new('', $forgeKey).Password
.\.venv\Scripts\python.exe -m backend.app
# After stopping the server:
Remove-Item Env:TYPESAFE_API_KEY
Remove-Variable forgeKey
```

### Linux / Bash

From the cloned/downloaded repository root, using Python 3.12+:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m backend.app
```

If venv support is missing on Ubuntu/Debian, install the `python3-venv` package appropriate to your Python installation. Open **http://127.0.0.1:8050** and use API settings as above. Or provide an environment key without recording its literal value in shell history:

```bash
read -r -s -p 'TypeSafe API key: ' TYPESAFE_API_KEY
printf '\n'
export TYPESAFE_API_KEY
.venv/bin/python -m backend.app
# After stopping the server:
unset TYPESAFE_API_KEY
```

Both platforms run the same code. Stop with **Ctrl+C**. After pulling changes, reinstall requirements, restart the server and refresh the page. Create a new venv on each platform; do not copy a Windows venv to Linux or vice versa.

## Credentials, data and spending

- The app does **not** load `.env` files automatically and does not use OpenRouter. Never hardcode a credential.
- An API-settings key overrides `TYPESAFE_API_KEY` for the current server session. **Forget session key** restores the environment key, if present. Saving confirms local storage only; the next generation tests provider authentication.
- The API returns key status, never the configured key. The settings field is cleared after use; keys are not saved in browser storage. See [SECURITY.md](../SECURITY.md).
- Keep the server on loopback. This is not a hardened public web service. Localhost guards are not user authentication.
- Prompts and semantic state are sent to TypeSafe. Raw responses and summaries are saved in ignored `artifacts/runs/`; review them before sharing. Do not put secrets in prompts.
- `artifacts/budget.sqlite3` persists attempt accounting, including retries. Limits are **5,000 cumulative**, a **1,500-attempt persistent development scope**, and **23 per generation / 21 per mutation**. These are local guardrails, not a currency cap. Changing keys does not reset them.
- Live semantic caching is off. Replay/sculpt are local; new generation/mutation can spend calls. No unused request is represented as a model result.
- The UI's estimate uses input tokens times the explicitly labeled local assumption in `backend/forge.py`. It is not an invoice or verified current pricing. Provider-reported cost, when absent, stays absent; consult TypeSafe directly for current commercial terms.

Inspect the ledger with your venv Python:

```text
python -m backend.budget
```

`FORGE_DATA_DIR` can relocate local data. **Move the existing data with it**: a fresh directory cannot know your previous spending. To merge a previous ledger explicitly, substitute its path:

```text
python -m backend.budget --import-ledger PATH_TO_PREVIOUS_LEDGER
```

Imports are additive/idempotent. Do not delete/reset a ledger to work around its limit.
