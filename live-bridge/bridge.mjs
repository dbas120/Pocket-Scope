#!/usr/bin/env node
// PacketScope live-capture bridge.
//
// Runs locally on the user's own machine (never in the browser, which has no
// raw-socket access). It launches `tshark` to capture packets on a real
// network interface and streams the raw pcap bytes to the PacketScope web
// app over a local-only WebSocket, so the app's existing analysis pages work
// on live traffic exactly as they do on an imported file.
//
// Security model (this binds a socket on your machine, so it matters):
//   - Listens on 127.0.0.1 only. It is never reachable from other devices.
//   - Requires a shared token (printed below, or passed with --token) in the
//     connection URL's `?token=` query parameter.
//   - Only accepts connections whose browser-supplied Origin header is on an
//     allowlist (localhost dev servers and *.github.io by default; add more
//     with --allow-origin). This stops a random webpage you have open from
//     silently opening a WebSocket to this bridge and reading your traffic.
//   - Capture data is never sent anywhere except to the one browser tab
//     connected to this bridge.
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { WebSocketServer } from 'ws'

function parseArgs(argv) {
  const opts = { port: 8765, token: null, allowOrigins: [], tsharkPath: 'tshark' }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--port') opts.port = Number(argv[++i])
    else if (arg === '--token') opts.token = argv[++i]
    else if (arg === '--allow-origin') opts.allowOrigins.push(argv[++i])
    else if (arg === '--tshark-path') opts.tsharkPath = argv[++i]
    else if (arg === '--help' || arg === '-h') {
      printHelp()
      process.exit(0)
    }
  }
  return opts
}

function printHelp() {
  console.log(`PacketScope live-capture bridge

Usage: node bridge.mjs [options]

Options:
  --port <number>         Port to listen on (default 8765)
  --token <string>        Shared connection token (default: a random token is generated)
  --allow-origin <url>    Additional allowed browser Origin (repeatable), e.g. https://your-domain.com
  --tshark-path <path>    Path to the tshark executable (default: "tshark", resolved via PATH)
  -h, --help              Show this help
`)
}

const DEFAULT_ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
])

function isOriginAllowed(origin, extraAllowed) {
  if (!origin) return false
  if (DEFAULT_ALLOWED_ORIGINS.has(origin)) return true
  if (extraAllowed.includes(origin)) return true
  try {
    const url = new URL(origin)
    if (url.protocol === 'https:' && url.hostname.endsWith('.github.io')) return true
  } catch {
    return false
  }
  return false
}

function listInterfaces(tsharkPath) {
  return new Promise((resolve) => {
    const child = spawn(tsharkPath, ['-D'])
    let out = ''
    let err = ''
    child.stdout.on('data', (chunk) => (out += chunk.toString('utf8')))
    child.stderr.on('data', (chunk) => (err += chunk.toString('utf8')))
    child.on('error', (e) => resolve({ error: describeSpawnError(e, tsharkPath) }))
    child.on('close', (code) => {
      if (code !== 0) {
        resolve({ error: err.trim() || `tshark -D exited with code ${code}` })
        return
      }
      const interfaces = out
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const m = /^(\d+)\.\s+(\S+)(?:\s+\((.*)\))?$/.exec(line)
          if (!m) return null
          return { name: m[2], description: m[3] || m[2] }
        })
        .filter((x) => x !== null)
      resolve({ interfaces })
    })
  })
}

function describeSpawnError(err, tsharkPath) {
  if (err.code === 'ENOENT') {
    return `"${tsharkPath}" was not found. Install Wireshark (which includes tshark) and make sure it's on your PATH, or pass --tshark-path.`
  }
  return err.message
}

const MAX_ERROR_MESSAGE_LENGTH = 500

function summarizeTsharkFailure(stderr, code) {
  const text = stderr
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !/^Running as user/.test(line))
    .join(' ')
    .trim()
  const prefixed = text ? `tshark couldn't start the capture: ${text}` : `tshark exited unexpectedly (code ${code}).`
  return prefixed.length > MAX_ERROR_MESSAGE_LENGTH
    ? prefixed.slice(0, MAX_ERROR_MESSAGE_LENGTH) + '…'
    : prefixed
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  const token = opts.token || randomBytes(16).toString('hex')

  // Only the Origin check happens here: a verifyClient rejection is an HTTP-level
  // 401 during the WebSocket handshake, and browsers deliberately hide the reason
  // for a failed handshake from JS (no status code, no close code — just a generic
  // "failed" error). That's fine for Origin (an unexpected page silently can't
  // connect), but a bad *token* is something the user typed and needs to be told
  // about, so it's checked after the handshake completes instead, where the bridge
  // can close with a specific code the client-side code already knows how to read.
  const wss = new WebSocketServer({
    port: opts.port,
    host: '127.0.0.1',
    verifyClient: (info) => isOriginAllowed(info.origin, opts.allowOrigins),
  })

  console.log('PacketScope live-capture bridge')
  console.log('--------------------------------')
  console.log(`Listening on ws://127.0.0.1:${opts.port} (localhost only)`)
  console.log(`Token: ${token}`)
  console.log('')
  console.log('In the PacketScope web app, open Live Capture and connect with:')
  console.log(`  WebSocket URL: ws://localhost:${opts.port}`)
  console.log(`  Token:         ${token}`)
  console.log('')
  console.log('Press Ctrl+C to stop.')

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url, 'http://localhost')
    if (url.searchParams.get('token') !== token) {
      ws.close(4001, 'Invalid token')
      return
    }

    let child = null

    const send = (obj) => {
      if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj))
    }

    const stopChild = () => {
      if (child) {
        child.kill('SIGTERM')
        child = null
      }
    }

    listInterfaces(opts.tsharkPath).then((result) => {
      if (result.error) send({ type: 'error', message: result.error })
      else send({ type: 'interfaces', interfaces: result.interfaces })
    })

    ws.on('message', (data, isBinary) => {
      if (isBinary) return // the bridge never expects binary input from the client
      let msg
      try {
        msg = JSON.parse(data.toString('utf8'))
      } catch {
        return
      }

      if (msg.type === 'start') {
        if (child) {
          send({ type: 'error', message: 'A capture is already running on this connection.' })
          return
        }
        const iface = typeof msg.interface === 'string' ? msg.interface : ''
        if (!iface) {
          send({ type: 'error', message: 'No interface specified.' })
          return
        }
        // -F pcap forces classic pcap output: modern tshark defaults to pcapng even with
        // -w -, which the browser's streaming decoder (classic-pcap-only) can't read.
        const args = ['-i', iface, '-w', '-', '-q', '-F', 'pcap']
        if (typeof msg.filter === 'string' && msg.filter.trim()) {
          args.push('-f', msg.filter.trim())
        }
        child = spawn(opts.tsharkPath, args)
        let stderrBuf = ''
        child.stdout.on('data', (chunk) => {
          if (ws.readyState === ws.OPEN) ws.send(chunk, { binary: true })
        })
        child.stderr.on('data', (chunk) => {
          process.stderr.write(`[tshark] ${chunk}`)
          stderrBuf += chunk.toString('utf8')
        })
        child.on('error', (e) => {
          send({ type: 'error', message: describeSpawnError(e, opts.tsharkPath) })
          child = null
        })
        child.on('close', (code) => {
          child = null
          // A non-zero exit (e.g. an invalid capture filter, or no permission to capture)
          // means tshark never started streaming, so surface its own diagnostic instead of
          // just silently dropping back to "connected" with zero packets.
          if (code !== 0) {
            send({ type: 'error', message: summarizeTsharkFailure(stderrBuf, code) })
          }
          send({ type: 'stopped' })
        })
      } else if (msg.type === 'stop') {
        stopChild()
        send({ type: 'stopped' })
      }
    })

    ws.on('close', stopChild)
    ws.on('error', stopChild)
  })
}

main()
