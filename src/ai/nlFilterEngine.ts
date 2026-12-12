import { isFilterValid } from '../filters'

export interface FilterSuggestion {
  expression: string
  explanation: string
}

const IPV4 = /\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b/
const PORT = /\bport\s+(\d{1,5})\b/
const MAC = /\b([0-9a-f]{2}:[0-9a-f]{2}:[0-9a-f]{2}:[0-9a-f]{2}:[0-9a-f]{2}:[0-9a-f]{2})\b/i
const BYTES = /\b(\d+)\s*(?:bytes?|b)\b/

interface Rule {
  test: (q: string) => boolean
  build: (q: string) => FilterSuggestion
}

const rules: Rule[] = [
  {
    test: (q) => /\bdns\s+(error|fail|nxdomain)/i.test(q),
    build: () => ({
      expression: 'dns.flags.response == true and dns.resp.code != NOERROR',
      explanation: 'DNS responses whose response code is not NOERROR (lookup failures).',
    }),
  },
  {
    test: (q) => /\bdns\b/i.test(q),
    build: () => ({ expression: 'dns', explanation: 'All DNS query and response packets.' }),
  },
  {
    test: (q) => /\b(arp)\b/i.test(q),
    build: () => ({ expression: 'arp', explanation: 'All ARP request/reply packets.' }),
  },
  {
    test: (q) => /\b(icmp|ping)\b/i.test(q),
    build: () => ({ expression: 'icmp', explanation: 'All ICMP/ICMPv6 packets (including ping).' }),
  },
  {
    test: (q) => /\bbroadcast\b/i.test(q),
    build: () => ({ expression: 'eth.dst == ff:ff:ff:ff:ff:ff', explanation: 'Ethernet broadcast frames.' }),
  },
  {
    test: (q) => /\b(https|tls|ssl)\b/i.test(q),
    build: () => ({ expression: 'tcp.port == 443', explanation: 'Traffic on TCP port 443 (HTTPS/TLS).' }),
  },
  {
    test: (q) => /\bhttp\b/i.test(q) && !/https/i.test(q),
    build: () => ({ expression: 'tcp.port == 80', explanation: 'Traffic on TCP port 80 (plain HTTP).' }),
  },
  {
    test: (q) => /\b(syn)\b/i.test(q) && /\back\b/i.test(q),
    build: () => ({
      expression: 'tcp.flags.syn == true and tcp.flags.ack == true',
      explanation: 'TCP SYN-ACK packets (the second step of the handshake).',
    }),
  },
  {
    test: (q) => /\b(syn)\b/i.test(q),
    build: () => ({ expression: 'tcp.flags.syn == true', explanation: 'TCP SYN packets (connection attempts).' }),
  },
  {
    test: (q) => /\b(reset|rst)\b/i.test(q),
    build: () => ({ expression: 'tcp.flags.rst == true', explanation: 'TCP RST packets (aborted connections).' }),
  },
  {
    test: (q) => /\bfin\b/i.test(q),
    build: () => ({ expression: 'tcp.flags.fin == true', explanation: 'TCP FIN packets (graceful connection close).' }),
  },
  {
    test: (q) => PORT.test(q),
    build: (q) => {
      const port = q.match(PORT)![1]
      return {
        expression: `tcp.port == ${port} or udp.port == ${port}`,
        explanation: `TCP or UDP traffic using port ${port}.`,
      }
    },
  },
  {
    test: (q) => BYTES.test(q) && /\b(large|bigger|more than|over|above|greater)\b/i.test(q),
    build: (q) => {
      const n = q.match(BYTES)![1]
      return { expression: `frame.len > ${n}`, explanation: `Frames larger than ${n} bytes.` }
    },
  },
  {
    test: (q) => BYTES.test(q) && /\b(small|smaller|less than|under|below)\b/i.test(q),
    build: (q) => {
      const n = q.match(BYTES)![1]
      return { expression: `frame.len < ${n}`, explanation: `Frames smaller than ${n} bytes.` }
    },
  },
  {
    test: (q) => MAC.test(q),
    build: (q) => {
      const mac = q.match(MAC)![1].toLowerCase()
      return { expression: `eth.addr == ${mac}`, explanation: `Frames to or from MAC address ${mac}.` }
    },
  },
  {
    test: (q) => {
      const matches = q.match(new RegExp(IPV4, 'g'))
      return !!matches && matches.length >= 2 && /\b(from|between)\b.*\b(to)\b/i.test(q)
    },
    build: (q) => {
      const [a, b] = q.match(new RegExp(IPV4, 'g'))!
      return { expression: `ip.src == ${a} and ip.dst == ${b}`, explanation: `Packets from ${a} to ${b}.` }
    },
  },
  {
    test: (q) => IPV4.test(q),
    build: (q) => {
      const ip = q.match(IPV4)![1]
      return { expression: `ip.addr == ${ip}`, explanation: `Packets to or from ${ip}.` }
    },
  },
  {
    test: (q) => /\btcp\b/i.test(q),
    build: () => ({ expression: 'tcp', explanation: 'All TCP segments.' }),
  },
  {
    test: (q) => /\budp\b/i.test(q),
    build: () => ({ expression: 'udp', explanation: 'All UDP datagrams.' }),
  },
  {
    test: (q) => /\b(ipv6)\b/i.test(q),
    build: () => ({ expression: 'ipv6', explanation: 'All IPv6 packets.' }),
  },
  {
    test: (q) => /\b(retransmission|retransmit|duplicate ack|dup ack)/i.test(q),
    build: () => ({
      expression: 'tcp.flags.syn == true',
      explanation:
        'A text filter cannot flag TCP retransmissions by itself (they need sequence-number history across packets). Showing SYN packets as a starting point — open the TCP Analyzer tab for a real retransmission report.',
    }),
  },
]

/**
 * Rule-based, fully offline natural-language -> filter translator. No network request is made;
 * this always runs locally in the browser. See ai/assistant.ts for the optional bring-your-own-key
 * path that can additionally call a real LLM for open-ended questions.
 */
export function suggestFilterFromText(query: string): FilterSuggestion {
  const trimmed = query.trim()
  if (!trimmed) {
    return { expression: '', explanation: 'Type a description of the traffic you want to see.' }
  }

  for (const rule of rules) {
    if (rule.test(trimmed)) {
      const suggestion = rule.build(trimmed)
      const check = isFilterValid(suggestion.expression)
      if (check.ok) return suggestion
    }
  }

  // If the text already looks like a valid filter expression, pass it through unchanged.
  const direct = isFilterValid(trimmed)
  if (direct.ok) {
    return { expression: trimmed, explanation: 'Used as a literal filter expression.' }
  }

  return {
    expression: '',
    explanation:
      "Couldn't match that to a known pattern. Try mentioning a protocol (dns, tcp, udp, icmp, arp), an IP address, a port number, or a TCP flag (syn, ack, fin, rst).",
  }
}
