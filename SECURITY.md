# Security policy

Creature Forge normally runs on your own computer and listens only on `127.0.0.1:8050`. It also has a public mode, which is off unless you switch it on. Nobody outside this project has reviewed that mode yet.

## Reporting a problem

Please report it privately: open [a private security report](https://github.com/Amine-LG/jev-creature-forge/security/advisories/new) on GitHub (the **Security** tab, then **Report a vulnerability**). Say which version you used and how to repeat it with as few steps as possible. Never include a working key. Anything that is not a security problem belongs in the [issues](https://github.com/Amine-LG/jev-creature-forge/issues).

Fixes are made for the newest version only.

## Your Jev key

- Paste it into the **Jev key** dialog, or set `TYPESAFE_API_KEY` before you start the app. A key from the dialog is held in the memory of the app and forgotten when it stops.
- The app never writes a key to its files, its log, the browser's storage or anything you save, and it never sends one back to the page. It only says whether there is a key, and whether that key came from the dialog or from the environment.
- A key given through `.env` or the shell can be read by everybody who may use Docker on that computer. The dialog avoids that.
- Replace a key that was ever committed, shared or pasted into a site you do not trust.

## What is kept on your own computer

The app keeps what it needs to explain and count its work in `artifacts` (or `FORGE_DATA_DIR`): your sentences, the questions to Jev and the answers, and what they cost. Your creatures are in the browser. Nothing is sent anywhere but to TypeSafe, which gets your words and the questions about them.

## Public mode

`FORGE_PUBLIC=1` prepares the app for visitors who do not know each other. How to set it up is in [docs/setup.md](docs/setup.md#putting-it-on-the-internet).

- Every visitor brings their own key. It arrives with a request, is used for that request and is then forgotten. The server never stores, logs or shares it, and never uses its own key in its place, unless you switch on the shared key below. In the browser only the open page holds it: a reload or closing the page forgets it.
- Without a key the ready-made creatures work, and everything that asks Jev says that it needs one.
- Creatures are kept in the visitor's own browser. While a creature is being made, the server keeps its working notes, words included, in a folder of its own; it deletes them when the creature is finished, stopped or broken off. If the server itself is killed in that moment, the notes stay until its next start, which deletes them.
- When something breaks, the log gets the kind of error and the place in the code. It never gets the words of the error, because these can quote a visitor.
- A visitor's words and questions go to TypeSafe with the visitor's own key.
- A shared key with a daily limit is prepared and switched off (`FORGE_SHARED_PER_DAY`). To count, the server then writes down how many creatures each visitor made that day, under a scrambled form of their network address that nobody can turn back after a restart. The counts of earlier days are deleted at the next use.

You still have to bring HTTPS, a proxy in front, and an eye on how it runs. Your proxy may keep a log of its own, with network addresses. There are no accounts, and against a flood of requests there is only a limit on how many creatures are made at once.
