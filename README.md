![ForgeNotes: a damn vulnerable Electron app by PoCForge](docs/banner.png)

# ForgeNotes: a damn vulnerable Electron app

> **Deliberately vulnerable.** ForgeNotes contains real, exploitable flaws, including code execution on the machine that runs it. Run it only in a throwaway virtual machine, never on a work laptop, and never package or ship any of its code.

ForgeNotes looks like a real product: a notes app for pentest teams, with sign-in and workspaces, markdown notes with link previews, attachment packs and note bundles, a ping tool, a built-in browser, plugins, a background sync worker, an auto-updater, a Web Clipper API for a browser extension, a third-party "What's new" widget and analytics. Every feature hides at least one real Electron or desktop-app flaw: **28 challenges** in all, from beginner XSS to Node-inspector, updater and deserialisation attacks, each with a flag and a scoreboard inside the app.

Built by [PoCForge](https://pocforge.com) as the companion lab to the [Electron security research series](https://pocforge.com/research/electron-pt-threat-model-architecture/) by [Pallavi Rathore](https://pocforge.com/team/#pallavi-rathore).

## Install

Download an installer from [Releases](https://github.com/pocforge/forgenotes-dvea/releases) and install it **inside a throwaway VM**:

| System | File | Notes |
|---|---|---|
| Windows | `ForgeNotes-<version>-win-x64.exe` or `.msi` | Installs per user, with no admin rights needed. Unsigned on purpose: SmartScreen will warn, so choose **More info → Run anyway**. |
| macOS | `ForgeNotes-<version>-mac-<arch>.dmg` | Unsigned: right-click the app and choose **Open** the first time. |
| Linux | `.AppImage` (run `chmod +x` first) or `.deb` | |

The installers also register the `forgenotes://` link handler, as a real product would.

### Run from source

Needs Node.js 20 or later.

```bash
git clone https://github.com/pocforge/forgenotes-dvea.git
cd forgenotes-dvea
npm install
npm start
```

### Build the installers yourself

```bash
npm run dist:win     # .exe (NSIS) and .msi, on Windows
npm run dist:mac     # .dmg, on macOS
npm run dist:linux   # .AppImage and .deb, on Linux
```

Output goes to `release/`. Pushing a tag such as `v1.0.0` makes GitHub Actions build all of them and attach them to a release.

### Installed app or source?

Every challenge works in both. In an installed app, the code sits inside `resources/app.asar` (extract it for challenge 09). The `attacker/` files are copied to the data folder so you can edit them; **Settings → Data** shows where that is. To run `attacker/serve.js` without Node installed, use challenge 26's trick: run ForgeNotes' own binary with `ELECTRON_RUN_AS_NODE=1`.

## Play

Sign in as `pallavi` (the app remembers the password for you, which is itself a finding). Open **Challenges** in the sidebar. Flags look like `PFLAB{..}`, are random per install, and are checked by the app. The **Easy / Medium / Hard** filter helps you pick a path.

### What runs while the app is open

| Service | Address | Used by |
|---|---|---|
| ForgeCloud (updates, CDN, widget, internal API) | `http://127.0.0.1:41415` | 19, 20, 23, 25, 27 |
| Web Clipper API | `http://127.0.0.1:41414` | 17 |
| Node inspector | `127.0.0.1:9230` | 18 |
| Attacker helper (you start it: `node attacker/serve.js`) | `http://127.0.0.1:8088` | 17, 19 |

Everything listens on 127.0.0.1 only.

## The challenges

| # | Challenge | Where | Level |
|---|---|---|---|
| 01 | Note preview XSS to code execution | Notes | Easy |
| 02 | Over-exposed preload bridge | Preload | Easy |
| 03 | Command injection in the ping tool | Tools | Easy |
| 04 | Path traversal in attachments | Attachments | Easy |
| 05 | `openExternal` without a scheme check | Notes | Easy |
| 06 | `window.open` gives new windows Node | Windows | Medium |
| 07 | `<webview>` with `nodeintegration` | Browser | Medium |
| 08 | Deep link loads any URL into the main window | Deep links | Medium |
| 09 | Hard-coded secret in the bundle | Packaging | Easy |
| 10 | Secrets in `localStorage` | Storage | Easy |
| 11 | Prototype pollution in settings import | Settings | Medium |
| 12 | `eval` in the smart filter | Search | Medium |
| 13 | Plugins loaded from a user-writable folder | Plugins | Medium |
| 14 | Hidden debug panel in production | Debug | Easy |
| 15 | `webSecurity` disabled | Renderer | Medium |
| 16 | `contextIsolation` off breaks the preload allowlist | Preload | Hard |
| 17 | Web Clipper API open to every website (CORS `*`, no auth) | Local API | Medium |
| 18 | Node inspector left open on 127.0.0.1:9230 | Diagnostics | Hard |
| 19 | Auto-updater over HTTP with no signature check | Updates | Hard |
| 20 | SSRF through link previews | Notes | Medium |
| 21 | Insecure deserialisation of note bundles | Import | Hard |
| 22 | Tar-slip in attachment packs | Attachments | Medium |
| 23 | `postMessage` without an origin check | Help widget | Medium |
| 24 | `executeJavaScript` injection into the sync worker | Sync | Hard |
| 25 | Permission handler grants everything | Help widget | Medium |
| 26 | RunAsNode fuse left on | Packaging | Medium |
| 27 | Third-party script over plain HTTP | Renderer | Medium |
| 28 | Client-side login and workspace IDOR | Accounts | Medium |

Each challenge card in the app has a hint. Once you solve one, the card shows how to fix it. Full walkthroughs are in [docs/SOLUTIONS.md](docs/SOLUTIONS.md); try first.

## Rules of the lab

- **Scoring is on your honour.** With `nodeIntegration` on, code execution from one challenge can read every flag. The point is to use the technique each card describes.
- **Flags and progress** live in the app's data folder, under `forgenotes-lab/`. `state.json` there holds every flag, so don't open it if you want the challenge. Delete the folder to start over with new flags.
- **The `attacker/` folder** stands in for everything an attacker controls: `payload.html` (06, 07, 08), `clipper-steal.html` (17), `evil-update/` (19), `widget/whats-new.html` as a compromised vendor (23, 25), and `cdn/analytics.js` as a man in the middle (27). Edit these files freely.
- **Deep links:** **Settings → Links** simulates a `forgenotes://` click. **Register forgenotes://** writes a real protocol handler to the operating system, so only use it in the VM.
- **Real effects:** the ping tool runs real shell commands, and links really open in the operating system. That is the point, and the reason for the VM.

## Map to the research series

| Post | Challenges |
|---|---|
| [Part 1: Threat model and architecture](https://pocforge.com/research/electron-pt-threat-model-architecture/) | 08, 17, 28 |
| [Part 2: Common misconfigurations](https://pocforge.com/research/electron-pt-common-misconfigurations/) | 01, 06, 07, 15, 25, 27 |
| [Part 3: IPC and preload bridge abuse](https://pocforge.com/research/electron-pt-ipc-preload-bridge-abuse/) | 02, 03, 04, 16, 23, 24 |
| [Part 4: ASAR, updates and local privilege](https://pocforge.com/research/electron-pt-asar-updates-local-privilege/) | 05, 09, 13, 18, 19, 26 |
| [Part 5: Engagement checklist](https://pocforge.com/research/electron-pt-engagement-checklist/) | 10, 14, 20 |
| [Part 6: IPC and preload fuzzing](https://pocforge.com/research/electron-pt-ipc-preload-fuzzing/) | 11, 12, 21, 22 |

## Project layout

```
main.js              main process; every flaw tagged [Cxx]
preload.js           over-exposed bridge (C02) and an allowlist the page can break (C16)
src/                 the app UI, plus the hidden sync worker (C24)
lib/                 challenges, flags, files (C04), tar (C22), merge (C11), serialiser (C21),
                     plugins (C13), updater (C19), ForgeCloud (C20, C23, C27), Web Clipper (C17)
config/              the shipped secret (C09) and shipped defaults (C18, C19)
cloud/               the official update and analytics baseline served by ForgeCloud
attacker/            everything an attacker controls, plus a small static server
docs/SOLUTIONS.md  walkthroughs and fixes (spoilers)
test/              tests that prove the flaws and the scoring work
```

## Tests

```bash
npm test
```

## Licence

MIT, © PoCForge Cyber Solutions LLP. For training on systems you own. Want a real Electron app tested? [pocforge.com/contact](https://pocforge.com/contact/)
