# PacketScope Mobile — Web Edition

A browser-based, installable (PWA) packet capture analysis console: import `.pcap`/`.pcapng`
files, filter and inspect packets, generate filters from plain English, and get TCP/DNS/network
diagnostics — all parsed and analyzed **entirely client-side**. Nothing you load is uploaded
anywhere unless you explicitly opt in to the bring-your-own-key AI assistant (see
[AI features](#ai-features) below).

Live at: `https://<your-username>.github.io/<your-repo>/` once deployed (see
[Deploying to GitHub Pages](#deploying-to-github-pages)).

## Features

| Tool | Where |
|---|---|
| Dashboard (capture overview, protocol mix, bandwidth timeline) | `/` |
| Packet Analyzer (filter bar + packet list + layer-by-layer inspector) | `/analyzer` |
| AI filter search bar (plain-English → filter expression, fully offline) | inside Packet Analyzer |
| Network Statistics (talkers, ports, protocol/byte breakdown) | `/statistics` |
| TCP Analyzer (conversations, handshake state, retransmissions, RTT) | `/tcp` |
| DNS Analyzer (query/response pairing, failures, resolution time) | `/dns` |
| PCAP/PCAPNG Importer | `/import` |
| Live Capture (via an optional local bridge, see below) | `/live` |
| Network Diagnostics (capture health findings + browser connection info) | `/diagnostics` |
| AI Network Assistant (chat about the loaded capture) | `/assistant` |
| Settings (theme, AI key, data controls) | `/settings` |

## Browser network capture limitations

**A website cannot capture live packet traffic.** Browsers deliberately sandbox web pages away
from raw sockets and device network interfaces — there is no web API for it, in any browser, on
any platform. That's a browser security boundary, not a limitation of this app's code. This is
explained in-app on the Diagnostics page as well.

What this app *does* support, fully offline, once you import a capture file:
- Parsing classic `.pcap` and `.pcapng` files (hand-written binary parser, no native/WASM deps)
- Ethernet, ARP, IPv4, IPv6, TCP, UDP, ICMP/ICMPv6, and DNS dissection
- A Wireshark-style filter language (`tcp.port == 443`, `ip.addr == 1.2.3.4`, `dns.flags.response
  == true and dns.resp.code != NOERROR`, …) with `and`/`or`/`not`, comparisons, and `contains`/`matches`
- A rule-based natural-language → filter translator (no network call)
- Protocol/byte statistics, bandwidth-over-time, top talkers/ports
- TCP conversation reconstruction with handshake-state and retransmission heuristics
- DNS query/response pairing with failure and latency detection
- Capture-health diagnostics (checksum failures, retransmission rate, resets, DNS failures)

A native mobile app (not included in this repo) can use platform-supported capture APIs and device
network diagnostics that a browser simply cannot — see the in-app Diagnostics page for the same
explanation your users will see.

If you want live traffic rather than a pre-captured file, see
[Live Capture (optional, local bridge)](#live-capture-optional-local-bridge) below — it's a separate
local helper process, not a capability of the website itself.

## AI features

Two things use "AI" in this app, and **both run 100% locally by default**:

1. **AI filter search bar** (Packet Analyzer tab) — a rule-based engine
   (`src/ai/nlFilterEngine.ts`) matches your phrasing ("show DNS failures", "traffic on port 443",
   "syn packets to 10.0.0.5") against known patterns and emits a filter expression. No network
   request is made.
2. **AI Network Assistant** (`/assistant`) — answers questions about the loaded capture using a
   local rule engine (`src/ai/assistant.ts`) grounded in the capture's computed statistics.

If you want open-ended AI answers in the Assistant tab, you can optionally paste your **own**
Anthropic API key in Settings and explicitly tick the consent checkbox. Only then does the app send
a short **text summary** of the capture (protocol counts, top talkers, diagnostic findings — never
raw packet bytes, never the file itself) directly from your browser to `api.anthropic.com`. The key
is stored only in `localStorage` on your device. Nothing is ever sent anywhere without that explicit
opt-in.

## Live Capture (optional, local bridge)

The website still cannot open raw sockets — no browser can. `live-bridge/` is a small standalone
Node.js program you run **on your own machine** (never on GitHub Pages, never on any server) that
launches `tshark` on a real network interface and streams the captured packets to the `/live` page
over a local WebSocket. Once connected, Dashboard, Packet Analyzer, Statistics, TCP/DNS analyzers,
and Diagnostics all work on the live data exactly as they do on an imported file, and you can export
the accumulated capture back out as a `.pcap` file at any time.

```bash
cd live-bridge
npm install
node bridge.mjs
```

This prints a WebSocket URL and a one-time token to paste into the Live Capture page. See
[`live-bridge/README.md`](live-bridge/README.md) for requirements (Wireshark/tshark, capture
permissions per OS) and the full security model: the bridge binds to `127.0.0.1` only, requires a
token, and only accepts connections from an allowlisted browser `Origin` (localhost dev servers and
`*.github.io` by default), so an unrelated tab can't silently connect to it.

## Project structure

```
/src
  /components      Reusable UI (nav, tables, charts, hex dump, filter bar, file importer, icons)
  /pages           One file per route/tool listed above
  /packet-engine   Binary .pcap/.pcapng parser + streaming live decoder + pcap writer + dissectors
  /filters         Tokenizer, parser, evaluator for the Wireshark-style filter language
  /ai              Offline NL→filter engine + offline/bring-your-own-key assistant
  /analysis        Statistics, TCP analysis, DNS analysis, diagnostics
  /state           Zustand stores (loaded/live capture + analysis, live WS connection, settings)
  /styles          Global CSS (theming via CSS variables, responsive layout)
/public
  /icons           Generated PWA icons (see scripts/generate-icons.mjs)
  favicon.svg
/scripts
  generate-icons.mjs   Regenerates the PNG icons with no image-library dependency
/live-bridge       Standalone local helper for live capture (see above) — not part of the web build
/.github/workflows
  deploy.yml       Builds and deploys to GitHub Pages on every push to main
```

This structure is shared-codebase-ready: `packet-engine`, `filters`, `ai`, and `analysis` have no
DOM or browser-only dependencies (aside from `fetch`/`navigator` calls isolated to specific
functions), so a future React Native mobile app can reuse them directly and swap in a
platform-specific capture source instead of the file importer.

## Local development

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open the printed `http://localhost:5173/` URL. Hot reload is on; the dev server doesn't register
the service worker by default (see `vite.config.ts` → `devOptions`) so you always see your latest
code.

### Other scripts

```bash
npm run build      # type-check (tsc -b) + production build to dist/
npm run preview     # serve the production build locally
npm run lint        # type-check only, no build
npm run generate-icons  # regenerate public/icons/*.png from scripts/generate-icons.mjs
```

## Deploying to GitHub Pages

1. **Create the GitHub repository.** On GitHub, click **New repository**, name it (e.g.
   `packetscope-web`), and create it (public, so Pages can serve it for free).
2. **Upload the project.** From this folder:
   ```bash
   git init
   git add -A
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
3. **Configure GitHub Pages.** In the repo, go to **Settings → Pages**. Under **Build and
   deployment → Source**, select **GitHub Actions** (not "Deploy from a branch" — this project
   needs a build step).
4. **Enable automatic deployment.** Nothing else to do — `.github/workflows/deploy.yml` is already
   in the repo and will run on every push to `main` (and can be triggered manually from the
   **Actions** tab via "Run workflow"). It builds the app and publishes `dist/` to Pages.
5. **Open the live website.** After the workflow finishes (check the **Actions** tab for the green
   check), your site is live at `https://<your-username>.github.io/<your-repo>/`. The exact URL is
   also shown on the **Settings → Pages** screen and in the deploy job's summary.
6. **Install the PWA on a phone.** Open that URL on your phone:
   - **Android (Chrome)**: menu (⋮) → **Install app** / **Add to Home screen**.
   - **iOS (Safari)**: Share icon → **Add to Home Screen**.

   The installed app opens full-screen and the interface (not capture files — see
   [limitations](#browser-network-capture-limitations)) works offline afterward.

### How the subdirectory base path works

`vite.config.ts` reads the `GITHUB_REPOSITORY` environment variable that GitHub Actions sets
automatically (`owner/repo`) and derives `base: "/repo/"` from it — matching the
`https://<USERNAME>.github.io/<REPO>/` URL Pages gives a repository site. You don't need to edit
anything for this to work. All routing uses `HashRouter` (URLs like `.../#/analyzer`), so deep
links and page refreshes work correctly under that subdirectory without any extra GitHub Pages
`404.html` redirect trick.

### Custom domains

1. In **Settings → Pages**, enter your domain under **Custom domain** (this writes a `CNAME` file
   into the deployed site — or add your own `public/CNAME` file containing just the domain name
   before deploying, and Vite will carry it into every build automatically).
2. Since a custom domain serves from the root (not a `/repo/` subdirectory), add this to the `build`
   step's `env:` in `.github/workflows/deploy.yml`:
   ```yaml
   env:
     VITE_BASE_PATH: /
   ```
3. Point your domain's DNS at GitHub Pages per
   [GitHub's custom domain docs](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site).

## Browser compatibility

Tested against current Chrome, Firefox, Edge, and Safari, and their Android/iOS equivalents. The
layout is responsive (phone/tablet/desktop) with a slide-out drawer nav on narrow screens and a
persistent sidebar on wide ones. No bundled dependency requires a specific browser; the packet
parser uses only `DataView`/`Uint8Array`/`TextDecoder`, available everywhere Vite's default
browser target supports.

## Progressive Web App

Built with [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/): a generated web app manifest,
a Workbox service worker that precaches the app shell for offline use, and PNG/maskable icons
(`public/icons/`, generated from scratch by `scripts/generate-icons.mjs` — no binary image
dependency needed). Settings and filter history persist in `localStorage`; a loaded capture file
itself is kept in memory only and is not persisted (re-import it after a refresh).

## Data handling & privacy

- Capture files are parsed entirely in-browser (`FileReader`/`ArrayBuffer`); they are never
  uploaded.
- No analytics, no tracking, no third-party scripts.
- The only outbound network call this app ever makes is the optional, explicitly opted-in AI
  Assistant request straight to `api.anthropic.com`, described above.
