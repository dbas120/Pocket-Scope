# PacketScope live-capture bridge

Browsers cannot open raw sockets or read network interfaces — that's a hard
sandboxing limit, not a gap in PacketScope. This bridge is a small program
that runs on **your own computer** (never on GitHub Pages, never on any
server) to get around that: it launches `tshark` on a real interface and
streams the captured packets to the PacketScope web app over a local
WebSocket, so the rest of the app — Dashboard, Packet Analyzer, Statistics,
TCP/DNS analyzers, Diagnostics — works on live traffic exactly as it does on
an imported `.pcap` file.

## Requirements

- [Wireshark](https://www.wireshark.org/download.html) installed, for
  `tshark`. You don't need to run Wireshark itself — just its `tshark`
  command-line tool, which the installer includes.
- Node.js 18 or later.
- Permission to capture packets:
  - **Linux**: Wireshark's installer usually offers to let non-root users
    capture (adds you to the `wireshark` group and grants `dumpcap` the
    `cap_net_raw`/`cap_net_admin` capabilities). If `tshark -D` lists no
    interfaces, run the bridge with `sudo`, or re-run
    `sudo dpkg-reconfigure wireshark-common` (Debian/Ubuntu) and log out and
    back in.
  - **macOS**: Wireshark's installer sets up the `ChmodBPF` helper for
    non-root capture. If that wasn't installed, run the bridge with `sudo`.
  - **Windows**: Wireshark installs Npcap, which handles permissions
    automatically.

## Setup

```bash
cd live-bridge
npm install
node bridge.mjs
```

This prints a WebSocket URL and a one-time token, e.g.:

```
Listening on ws://127.0.0.1:8765 (localhost only)
Token: 9f2a1c...

In the PacketScope web app, open Live Capture and connect with:
  WebSocket URL: ws://localhost:8765
  Token:         9f2a1c...
```

Open the **Live Capture** page in PacketScope, paste in that URL and token,
click Connect, pick a network interface, and click Start.

## Security model

This process binds a socket on your machine, so it's worth understanding
what it does and doesn't allow:

- It listens on `127.0.0.1` only — never reachable from other devices on
  your network.
- Every connection must present the exact token printed above, as a
  `?token=` query parameter.
- Every connection's browser-supplied `Origin` header is checked against an
  allowlist: local dev servers (`localhost`/`127.0.0.1` on Vite's default
  ports) and any `https://*.github.io` origin, by default. This stops some
  unrelated tab you have open from quietly connecting to your bridge and
  reading your traffic, even if it somehow knew the token.
- To allow a custom domain (e.g. you deployed PacketScope behind your own
  domain instead of `*.github.io`), pass `--allow-origin https://your-domain.com`.
- Captured packets are streamed only to the one connected browser tab. The
  bridge itself never sends anything anywhere else.

## Options

```
node bridge.mjs [options]

  --port <number>         Port to listen on (default 8765)
  --token <string>        Shared connection token (default: randomly generated each run)
  --allow-origin <url>    Additional allowed browser Origin (repeatable)
  --tshark-path <path>    Path to the tshark executable (default: "tshark" via PATH)
```
