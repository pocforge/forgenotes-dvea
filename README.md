![ForgeNotes: a damn vulnerable Electron app by PoCForge](docs/banner.png)

<p align="center">
  <a href="https://github.com/pocforge/forgenotes-dvea/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/pocforge/forgenotes-dvea?style=flat-square&color=ff6a2a&label=release"></a>
  <a href="https://github.com/pocforge/forgenotes-dvea/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/pocforge/forgenotes-dvea/total?style=flat-square&color=1f2533&label=downloads"></a>
  <img alt="28 challenges" src="https://img.shields.io/badge/challenges-28-ff6a2a?style=flat-square">
  <img alt="Electron 45" src="https://img.shields.io/badge/Electron-45-47848f?style=flat-square&logo=electron&logoColor=white">
  <img alt="Windows, macOS, Linux" src="https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux-1f2533?style=flat-square">
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-1f2533?style=flat-square"></a>
</p>

<p align="center">
  <a href="#download"><b>Download</b></a> &nbsp;&nbsp;
  <a href="#play-in-three-steps"><b>Play</b></a> &nbsp;&nbsp;
  <a href="#the-challenges"><b>Challenges</b></a> &nbsp;&nbsp;
  <a href="#how-it-works"><b>How it works</b></a> &nbsp;&nbsp;
  <a href="#screenshots"><b>Screenshots</b></a> &nbsp;&nbsp;
  <a href="docs/SOLUTIONS.md"><b>Solutions</b></a> &nbsp;&nbsp;
  <a href="#faq"><b>FAQ</b></a>
</p>

**ForgeNotes** looks like a real product: a notes app for pentest teams, with sign-in, workspaces, link previews, attachments, a built-in browser, plugins, background sync, an auto-updater, a web-clipper API and a third-party widget. Every feature hides at least one real Electron or desktop-app flaw. Find all **28**, from your first XSS to hijacking the auto-updater.

> [!WARNING]
> ForgeNotes is **deliberately vulnerable**, including real code execution on the machine that runs it. Install it only in a throwaway virtual machine, never on a work laptop, and never reuse its code.

---

## Download

<p>
  <a href="https://github.com/pocforge/forgenotes-dvea/releases/latest/download/ForgeNotes-win-x64.exe"><img src="docs/svg/download-windows-exe.svg" alt="Download for Windows (.exe installer)"></a>
  <a href="https://github.com/pocforge/forgenotes-dvea/releases/latest/download/ForgeNotes-win-x64.msi"><img src="docs/svg/download-windows-msi.svg" alt="Download for Windows (.msi package)"></a>
  <a href="https://github.com/pocforge/forgenotes-dvea/releases/latest/download/ForgeNotes-mac-universal.dmg"><img src="docs/svg/download-macos-dmg.svg" alt="Download for macOS (.dmg)"></a>
  <a href="https://github.com/pocforge/forgenotes-dvea/releases/latest/download/ForgeNotes-linux-x86_64.AppImage"><img src="docs/svg/download-linux-appimage.svg" alt="Download for Linux (.AppImage)"></a>
  <a href="https://github.com/pocforge/forgenotes-dvea/releases/latest/download/ForgeNotes-linux-amd64.deb"><img src="docs/svg/download-linux-deb.svg" alt="Download for Linux (.deb package)"></a>
</p>

> [!NOTE]
> The installers are **unsigned on purpose**. On Windows, SmartScreen warns you: choose **More info → Run anyway**. On macOS, right-click the app and choose **Open** the first time. On Linux, run `chmod +x` on the AppImage first. The Windows installers set up per user, so you don't need admin rights.

<details>
<summary><b>Run from source instead</b></summary>
<br>

Needs Node.js 20 or later.

```bash
git clone https://github.com/pocforge/forgenotes-dvea.git
cd forgenotes-dvea
npm install
npm start
```

Build the installers yourself:

```bash
npm run dist:win     # .exe and .msi, on Windows
npm run dist:mac     # .dmg, on macOS
npm run dist:linux   # .AppImage and .deb, on Linux
```

Pushing a tag such as `v1.0.2` makes GitHub Actions build every installer and publish a release.
</details>

---

## Play in three steps

| Step | What to do |
|:---:|---|
| **1** | **Sign in** as `pallavi`. The app has "remembered" the password for you, which is itself a finding. |
| **2** | **Open Challenges** in the sidebar and pick one. Filter by Easy, Medium or Hard. Each card has a goal and a hint. |
| **3** | **Find the flag** (`PFLAB{…}`), paste it into the card, and press Submit. Solving a card unlocks how to fix that flaw. |

> [!TIP]
> New to Electron testing? Start with 01, 02, 04 and 10, then read [Part 1 of the research series](https://pocforge.com/research/electron-pt-threat-model-architecture/). Ready for more? 18, 19, 21 and 24 are the hard ones.

---

## The challenges

<p align="center"><img src="docs/svg/challenge-map.svg" alt="Map of the 28 challenges by difficulty" width="100%"></p>

### Core Electron flaws

| # | Challenge | Feature | Level |
|:---:|---|---|:---:|
| 01 | Note preview XSS to code execution | Notes | ![Easy](https://img.shields.io/badge/-Easy-22c55e?style=flat-square) |
| 02 | Over-exposed preload bridge | Preload | ![Easy](https://img.shields.io/badge/-Easy-22c55e?style=flat-square) |
| 03 | Command injection in the ping tool | Tools | ![Easy](https://img.shields.io/badge/-Easy-22c55e?style=flat-square) |
| 04 | Path traversal in attachments | Attachments | ![Easy](https://img.shields.io/badge/-Easy-22c55e?style=flat-square) |
| 05 | `openExternal` without a scheme check | Notes | ![Easy](https://img.shields.io/badge/-Easy-22c55e?style=flat-square) |
| 06 | `window.open` gives new windows Node | Windows | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |
| 07 | `<webview>` with `nodeintegration` | Browser | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |
| 08 | Deep link loads any URL into the main window | Deep links | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |
| 09 | Hard-coded secret in the bundle | Packaging | ![Easy](https://img.shields.io/badge/-Easy-22c55e?style=flat-square) |
| 10 | Secrets in `localStorage` | Storage | ![Easy](https://img.shields.io/badge/-Easy-22c55e?style=flat-square) |
| 11 | Prototype pollution in settings import | Settings | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |
| 12 | `eval` in the smart filter | Search | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |
| 13 | Plugins loaded from a user-writable folder | Plugins | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |
| 14 | Hidden debug panel in production | Debug | ![Easy](https://img.shields.io/badge/-Easy-22c55e?style=flat-square) |
| 15 | `webSecurity` disabled | Renderer | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |
| 16 | `contextIsolation` off breaks the preload allowlist | Preload | ![Hard](https://img.shields.io/badge/-Hard-ef4444?style=flat-square) |

### Advanced attacks

| # | Challenge | Feature | Level |
|:---:|---|---|:---:|
| 17 | Web Clipper API open to every website | Local API | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |
| 18 | Node inspector left open | Diagnostics | ![Hard](https://img.shields.io/badge/-Hard-ef4444?style=flat-square) |
| 19 | Auto-updater over HTTP with no signature check | Updates | ![Hard](https://img.shields.io/badge/-Hard-ef4444?style=flat-square) |
| 20 | SSRF through link previews | Notes | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |
| 21 | Insecure deserialisation of note bundles | Import | ![Hard](https://img.shields.io/badge/-Hard-ef4444?style=flat-square) |
| 22 | Tar-slip in attachment packs | Attachments | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |
| 23 | `postMessage` without an origin check | Widget | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |
| 24 | `executeJavaScript` injection into the sync worker | Sync | ![Hard](https://img.shields.io/badge/-Hard-ef4444?style=flat-square) |
| 25 | Permission handler grants everything | Widget | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |
| 26 | RunAsNode fuse left on | Packaging | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |
| 27 | Third-party script over plain HTTP | Renderer | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |
| 28 | Client-side login and workspace IDOR | Accounts | ![Medium](https://img.shields.io/badge/-Medium-f59e0b?style=flat-square) |

<details>
<summary><b>Stuck? Open a hint</b> (no full answers here)</summary>
<br>

<details><summary>01: Note preview XSS</summary>The preview uses innerHTML. Script tags won't run, but event handlers will. What does <code>nodeIntegration</code> give that script?</details>
<details><summary>02: Preload bridge</summary>Run <code>Object.keys(window.forge)</code> in DevTools. One property is far too powerful for a notes app.</details>
<details><summary>03: Ping tool</summary>The host you type goes straight into a shell command line.</details>
<details><summary>04: Attachments</summary>Your file name is joined onto the attachments folder, and whatever comes out is read.</details>
<details><summary>05: Links</summary>Links in notes reach <code>shell.openExternal</code> exactly as written. Try a scheme that isn't http.</details>
<details><summary>06: New windows</summary><code>setWindowOpenHandler</code> allows everything and gives the new window Node. Links with <code>target="_blank"</code> use it.</details>
<details><summary>07: Browser tab</summary>It's a <code>&lt;webview&gt;</code> with <code>nodeintegration</code>, and nothing strips it.</details>
<details><summary>08: Deep links</summary><code>forgenotes://import?src=…</code> passes <code>src</code> to <code>loadURL</code>. Settings can simulate a link click.</details>
<details><summary>09: Bundled secret</summary>Extract <code>app.asar</code> and read the config.</details>
<details><summary>10: Storage</summary>DevTools → Application → Local Storage. Also <code>session.json</code> in the data folder.</details>
<details><summary>11: Settings import</summary>The main process deep-merges your JSON. <code>JSON.parse</code> keeps a key called <code>__proto__</code>.</details>
<details><summary>12: Smart filter</summary>Direct <code>eval</code> can see the local variables next to it.</details>
<details><summary>13: Plugins</summary>Every <code>.js</code> file in the plugins folder is loaded with <code>require()</code> in the main process.</details>
<details><summary>14: Debug panel</summary>Read <code>main.js</code> for a shortcut handled in <code>before-input-event</code>.</details>
<details><summary>15: webSecurity</summary>With it off, page script can <code>fetch()</code> <code>file://</code> URLs.</details>
<details><summary>16: Allowlist</summary>The preload calls <code>ALLOWED.includes(channel)</code>, and the page shares those built-ins.</details>
<details><summary>17: Web Clipper</summary>Look at the CORS headers on <code>127.0.0.1:41414</code> and what <code>/api/v1/notes</code> returns.</details>
<details><summary>18: Inspector</summary>Shipped defaults open the Node inspector on <code>127.0.0.1:9230</code>. Try <code>chrome://inspect</code>.</details>
<details><summary>19: Updates</summary>The feed URL is a setting, the transport is HTTP, and the hash comes from the same manifest.</details>
<details><summary>20: Link previews</summary>Previews are fetched by the main process, which adds an internal header and can reach localhost.</details>
<details><summary>21: Note bundles</summary>Values starting with <code>_$$ND_FUNC$$_</code> are revived as functions. What if the function invokes itself?</details>
<details><summary>22: Attachment packs</summary>Tar entry names are used as-is. Entries can start with <code>../</code>.</details>
<details><summary>23: Widget messages</summary>The app acts on <code>message</code> events without checking <code>event.origin</code>.</details>
<details><summary>24: Sync worker</summary>Note titles are pasted into <code>executeJavaScript("queueSync('…')")</code>.</details>
<details><summary>25: Permissions</summary>Every permission is granted, and the widget's iframe may read the clipboard.</details>
<details><summary>26: RunAsNode</summary><code>ELECTRON_RUN_AS_NODE=1</code> turns the app's own binary into Node.</details>
<details><summary>27: Analytics</summary>The script comes over plain HTTP, with no integrity check, into a window with Node.</details>
<details><summary>28: Login</summary>Login is checked in the renderer, and <code>notes:list</code> takes the workspace from the caller.</details>
</details>

Full walkthroughs and fixes are in **[docs/SOLUTIONS.md](docs/SOLUTIONS.md)**. Try first.

---

## How it works

<p align="center"><img src="docs/svg/architecture.svg" alt="ForgeNotes architecture, and where each challenge sits" width="100%"></p>

The numbers on each box are the challenges that live there. Real attacks rarely use one flaw alone; these chains link several:

```mermaid
flowchart LR
  classDef atk fill:#2a1712,stroke:#ff6a2a,color:#ffd2b8
  classDef app fill:#141823,stroke:#3a4152,color:#e8ecf0
  classDef win fill:#3a1414,stroke:#ef4444,color:#ffd4d4

  W[Any website]:::atk -->|17 CORS *| C[Web Clipper API]:::app
  C -->|stored note| X[01 note XSS]:::app
  X -->|nodeIntegration| R[Code execution]:::win

  T[Attachment pack]:::atk -->|22 tar-slip| P[plugins folder]:::app
  P -->|13 require| M[Main-process code execution]:::win

  S[Settings import]:::atk -->|11 / updateFeed| U[19 updater]:::app
  U -->|require update| M

  L[forgenotes:// link]:::atk -->|08 loadURL| N[Page with Node]:::app
  N --> R
```

| Service | Address | Challenges |
|---|---|---|
| ForgeCloud (updates, CDN, widget, internal API) | `http://127.0.0.1:41415` | 19, 20, 23, 25, 27 |
| Web Clipper API | `http://127.0.0.1:41414` | 17 |
| Node inspector | `127.0.0.1:9230` | 18 |
| Attacker helper (start it with `node attacker/serve.js`) | `http://127.0.0.1:8088` | 17, 19 |

Everything listens on 127.0.0.1 only.

---

## Screenshots

| Sign in | Notes with link previews |
|---|---|
| ![Sign-in screen](docs/screens/login.png) | ![Notes with markdown preview and link cards](docs/screens/notes.png) |
| **Challenges and scoreboard** | **Settings: updates, licence, links** |
| ![Challenge cards with flags and hints](docs/screens/challenges.png) | ![Settings page](docs/screens/settings.png) |
| **Network tools** | **Audit log** |
| ![Ping tool](docs/screens/tools.png) | ![Audit log with a captured flag](docs/screens/audit.png) |

---

## Learn alongside the research series

Each challenge maps to a post in the [PoCForge Electron security series](https://pocforge.com/research/electron-pt-threat-model-architecture/) by [Pallavi Rathore](https://pocforge.com/team/#pallavi-rathore):

| Post | Challenges |
|---|---|
| [Part 1: Threat model and architecture](https://pocforge.com/research/electron-pt-threat-model-architecture/) | 08, 17, 28 |
| [Part 2: Common misconfigurations](https://pocforge.com/research/electron-pt-common-misconfigurations/) | 01, 06, 07, 15, 25, 27 |
| [Part 3: IPC and preload bridge abuse](https://pocforge.com/research/electron-pt-ipc-preload-bridge-abuse/) | 02, 03, 04, 16, 23, 24 |
| [Part 4: ASAR, updates and local privilege](https://pocforge.com/research/electron-pt-asar-updates-local-privilege/) | 05, 09, 13, 18, 19, 26 |
| [Part 5: Engagement checklist](https://pocforge.com/research/electron-pt-engagement-checklist/) | 10, 14, 20 |
| [Part 6: IPC and preload fuzzing](https://pocforge.com/research/electron-pt-ipc-preload-fuzzing/) | 11, 12, 21, 22 |

---

## FAQ

<details>
<summary><b>Is it safe to run?</b></summary>
<br>
No, and that's the point. The ping tool runs real shell commands, links really open in your operating system, and several challenges end in real code execution. Use a throwaway VM with no access to anything you care about.
</details>

<details>
<summary><b>Where are my flags and progress kept?</b></summary>
<br>
In the app's data folder, under <code>forgenotes-lab/</code>. <b>Settings → Data</b> shows where it is. <code>state.json</code> holds every flag, so don't open it if you want the challenge. Delete the folder to start again with new flags.
</details>

<details>
<summary><b>Can I cheat?</b></summary>
<br>
Yes. With <code>nodeIntegration</code> on, code execution from one challenge can read every flag. Scoring is on your honour: use the technique each card describes, because that's what you're here to learn.
</details>

<details>
<summary><b>Where are the attacker files in the installed app?</b></summary>
<br>
An installed app keeps its code read-only inside <code>resources/app.asar</code>, so the <code>attacker/</code> files are copied to the data folder for you to edit. To run <code>attacker/serve.js</code> without Node installed, use challenge 26's trick: ForgeNotes' own binary with <code>ELECTRON_RUN_AS_NODE=1</code>.
</details>

<details>
<summary><b>Does it touch my system settings?</b></summary>
<br>
The installers register the <code>forgenotes://</code> link handler, as a real product would. Everything else stays in the app's data folder, plus whatever you make it do.
</details>

<details>
<summary><b>Project layout</b></summary>
<br>

```
main.js              main process; every flaw tagged [Cxx]
preload.js           over-exposed bridge (C02) and an allowlist the page can break (C16)
src/                 the app UI, plus the hidden sync worker (C24)
lib/                 challenges, flags, files (C04), tar (C22), merge (C11), serialiser (C21),
                     plugins (C13), updater (C19), ForgeCloud (C20, C23, C27), Web Clipper (C17)
config/              the shipped secret (C09) and shipped defaults (C18, C19)
cloud/               the official update and analytics baseline served by ForgeCloud
attacker/            everything an attacker controls, plus a small static server
docs/                solutions, screenshots and README graphics
test/                tests that prove the flaws and the scoring work (npm test)
```
</details>

---

<p align="center">
  <a href="https://pocforge.com"><img src="src/pf-mark.png" width="44" alt="PoCForge"></a><br>
  <b>Built by <a href="https://pocforge.com">PoCForge</a></b>, a penetration testing company.<br>
  Want a real Electron or desktop app tested? <a href="https://pocforge.com/contact/">Talk to a pentester</a>.<br>
  <sub>MIT licence. For training on systems you own or are authorised to test.</sub>
</p>
