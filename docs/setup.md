# Setup and keys

The [README](../README.md) has the short way. This page has the details.

## What you need

- Python **3.11 or newer**. On Ubuntu and Debian also the package `python3-venv`.
- A current browser. Chrome is the one it is tested with.
- For forging: a key from [console.typesafe.ai/keys](https://console.typesafe.ai/keys) that may use **`jev-1.16.0`**. The ready-made creatures work without one.
- Node 22 or newer only for the developer tests. The app needs no build step.

## Starting

`start-windows.bat`, `start-mac.command` and `start.sh` all run `start.py`. It makes a private Python environment in `.venv`, installs the three packages of [requirements.txt](../requirements.txt) into it, starts the app and opens the page. If port 8050 is busy it takes the next free one.

```text
python start.py --port 8060        another port
python start.py --no-browser       do not open the page
```

By hand, without `start.py`:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m backend.app
```

On Windows the second and third line begin with `.\.venv\Scripts\python.exe`.

**To keep it running**, start it with `.venv/bin/python -m backend.keep` instead. It starts the app again if it stops or no longer answers, and gives up after six quick crashes in a row. It writes what happened to `keeper.log` in the data folder (`artifacts/` by default, at most about 4 MB), without keys or what you typed. Ctrl+C stops both. In Docker, `compose.yaml` restarts the container and `docker compose logs` shows its output.

To update, download the new version or run `git pull`, then start again. New packages are installed by themselves. Do not copy `.venv` to another computer.

**What was tried:** a fresh copy in an empty folder on Linux (Red Hat family, Python 3.12). The Windows and macOS start files are written with care but have not been run on those systems yet.

## Keeping your key

A key typed into the page is kept in memory and forgotten when the app stops. To keep it, put one line into the file `.config/creature-forge/env` in your home folder:

```text
TYPESAFE_API_KEY=your key
```

Only you should be able to read that file. On Linux and macOS: `chmod 600 ~/.config/creature-forge/env`. Setting `TYPESAFE_API_KEY` in the terminal before starting works too. A key typed into the page comes first, then the file, then the terminal.

## Your data and your spending

- The page never shows or stores the key. See [SECURITY.md](../SECURITY.md).
- What you type is sent to TypeSafe. Answers are saved in `artifacts/runs/` on your computer, with your words in them; look before you share that folder.
- The app listens only on this computer, unless you switch on the public mode below.
- `artifacts/budget.sqlite3` counts every question sent to Jev and stops at a limit, whatever key is used. This protects you from surprises; it is not a bill. Turning, walking, dancing, changing the place or the quality never asks Jev.

Inspect the ledger with your venv Python:

```text
python -m backend.budget
```

`FORGE_DATA_DIR` can relocate local data. **Move the existing data with it**: a fresh directory cannot know your previous spending. To merge a previous ledger explicitly, substitute its path:

```text
python -m backend.budget --import-ledger PATH_TO_PREVIOUS_LEDGER
```

Imports are additive/idempotent. Do not delete/reset a ledger to work around its limit.

## Putting it on the internet

Prepared and tested on one computer with several visitors at once. It has not run on a public site yet. Read [SECURITY.md](../SECURITY.md) first.

| Setting | What it does |
|---|---|
| `FORGE_PUBLIC=1` | Visitors use their own key. The key of the server is never used for them. |
| `FORGE_HOSTS=creatures.example` | The addresses the page may be opened under. Requests from other pages are refused. |
| `FORGE_ADDRESS=creatures.example` | The address written on cards and saved pictures. Without it, the address of this repository. |
| `FORGE_BIND`, `FORGE_PORT` | Where the app listens. Leave it on `127.0.0.1` behind a proxy. |
| `FORGE_BEHIND_PROXY=1` | Believe the visitor's address that your proxy passes on. Only with a proxy of your own. |
| `FORGE_AT_ONCE=12` | How many creatures may be made at the same moment. |
| `FORGE_SHARED_PER_DAY=0` | How many creatures and edits a day visitors without a key may make with yours. 0 is off. |
| `FORGE_SHARED_PER_VISITOR=5` | The part of these that one visitor may use. |

Put a proxy with HTTPS in front of it, such as Caddy or nginx. The proxy must not buffer answers, or the tree does not grow while a creature is made.
