# Security policy

Creature Forge normally runs on your own computer and listens only on `127.0.0.1:8050`. It also has a public mode, which is off unless you switch it on. Nobody outside this project has reviewed that mode yet.

## API keys

Use the **Jev key** dialog of the app for an interactive session, or set `TYPESAFE_API_KEY` in the backend environment before startup. A key submitted through the dialog is retained only in process memory and forgotten when the server exits. The application must never write keys to repository files, browser storage, exports, receipts, logs, screenshots, or the budget ledger.

The UI and API never return a configured key. They expose only whether a key is configured and whether its source is `session`, `environment`, or `none`. A key handed to a container through `.env` or the shell can be read by everybody who may use Docker on that computer; the dialog avoids that. Rotate any key that is accidentally committed, logged, shared, or pasted into an untrusted hosted instance.

## Public mode

`FORGE_PUBLIC=1` prepares the app for visitors who do not know each other. How to set it up is in [docs/setup.md](docs/setup.md#putting-it-on-the-internet).

- Every visitor brings their own key. It arrives with a request, is used for that request and is then forgotten. It is never stored, logged or shared, and the key of the server is never used in its place. In the browser only the open page holds it: a reload or closing the page forgets it, and there is no way to have it remembered.
- Without a key the ready-made creatures work, and everything that asks Jev says that it needs one.
- Creatures are kept in the visitor's own browser. The server keeps no creature and none of the visitor's words.
- A shared key with a daily limit is prepared and switched off.

You still have to bring: HTTPS, a proxy in front, and an eye on how it runs. There are no accounts and there is no protection against a flood of requests beyond a limit on how many creatures are made at once.

## Reporting

Report suspected vulnerabilities privately to the repository owner rather than opening a public issue containing secrets or exploit details. Include the affected revision and a minimal reproduction, but never include a live API key or private prompt receipts.
