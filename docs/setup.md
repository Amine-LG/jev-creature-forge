# Setup and keys

The [README](../README.md) has the short way. This page has the details.

## If the start needs help

- **Windows:** when you install Python, tick *Add python.exe to PATH*.
- **macOS:** if it blocks `start-mac.command`, allow it in *System Settings → Privacy & Security*, then double-click it again.
- The first start downloads three small packages, which takes about a minute. Then your browser opens at <http://127.0.0.1:8050>. To stop, close the window that opened.
- One command that is the same everywhere: `python start.py`

## With Docker

In the folder of this project:

```
docker compose up
```

Then open <http://127.0.0.1:8050>. The image is about 155 MB and holds no key. To bring your own [Jev key](https://console.typesafe.ai/keys), put one line in a file named `.env` in the same folder, or export the variable before you start:

```
TYPESAFE_API_KEY=your-key
```

Only your own computer can reach the page, the app does not run as root, and its data stays in the volume `creatures` when the container is replaced. Another port: `FORGE_PORT=9000 docker compose up`. Without Compose: `docker build -t creature-forge .`, then `docker run --rm -p 127.0.0.1:8050:8050 -e TYPESAFE_API_KEY creature-forge`.

*Tested with:* `docker compose up` from a fresh copy, with Docker Compose 5.5 on the Podman engine. It has not been run on Docker's own engine yet. With Podman, `podman build` and `podman run` work the same way; for Compose, Podman's API socket has to run (`systemctl --user start podman.socket`).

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

### One key for everybody: hosted mode

`FORGE_HOSTED=1` runs the app as a site without a login, where **you pay** for what is typed. It starts private: only people with your invite link may create, until you say `public`. It includes public mode, but takes no key from a visitor. Everything that needs no Jev stays free of limits: the ready-made creatures, dances, changes by hand, cards and downloads. Off by default; on your own computer there is no daily limit.

| Setting | What it does |
|---|---|
| `FORGE_DAY_PER_VISITOR=15` | Typed creations and changes a day for one visitor (a signed cookie). |
| `FORGE_DAY_PER_ADDRESS=100` | The same for one internet connection. |
| `FORGE_DAY_USD_PER_ADDRESS=0.15` | What one internet connection may cost each UTC day. Whichever of the two comes first. |
| `FORGE_DAY_USD=1`, `FORGE_TOTAL_USD=3.90` | What all visitors together may spend a day, and in all, at most. `limits` can only set less. |
| `FORGE_TURNSTILE_SITE_KEY`, `FORGE_TURNSTILE_SECRET_KEY` | Cloudflare Turnstile. Without a passed check nothing typed is accepted. |
| `FORGE_KEEP_DAYS=0` | How many days a typed run is kept with its sentence, so that you can look into problems. 0 keeps none. The page tells visitors. Read them with `python -m backend.runs list` and `show NUMBER`. |
| `FORGE_KEEP_MB=300` | The space these runs may take together. The oldest go first. |
| `FORGE_COOKIE_SECRET` | At least 32 random letters. Signs the cookie and scrambles addresses. |
| `FORGE_MINUTE_ASK=30`, `FORGE_MINUTE_WORK=300`, `FORGE_MINUTE_CHECK=30`, `FORGE_MINUTE_READ=1500` | Requests a minute for one connection: typed ones, changes by hand, checks, everything else. |
| `FORGE_WORK_AT_ONCE=4`, `FORGE_WORK_AT_ONCE_ALL=12` | Changes by hand that are worked out at the same moment, for one connection and for everybody. The others wait for their turn. |

Days begin at midnight UTC. The money is kept in a small ledger in `FORGE_DATA_DIR`, which you make once, by hand. Without a sound ledger nothing is asked, and it never makes itself again:

```text
python -m backend.money start            once
python -m backend.money show             creating on or off, who may create, what is spent and left
python -m backend.money off              no more questions to Jev, at once and without a restart ("on" allows them again)
python -m backend.money private          a new invite link, shown once; only who has it may create; the old link stops working
python -m backend.money public           everybody may create
python -m backend.money limits 0.50 3.90   the dollars a day and in all (without numbers: shows them)
python -m backend.money check            one tiny question to Jev, to see that the key works
python -m backend.money fresh            a new budget from zero, visitors counted anew; a copy of the old ledger stays, Jev is off until "on"
python -m backend.saved prepare --yes    asks Jev for the example sentences once, so that they are free for visitors
```

Without a key the site runs as well: everything but typing works, and typing says "Creating opens soon". The same is said to everybody without the invite link while the site is private. The link is `https://<your host>/#invite=…`; the host is the first of `FORGE_HOSTS`. If TypeSafe refuses the key, creating switches off until `on`.

Run one copy of the server. Several could share the ledger only on the same machine.

### In front of it

Put a proxy with HTTPS in front of it, such as Caddy or nginx. The proxy must not buffer answers, or the tree does not grow while a creature is made.
