import type { Capture, ParsedPacket } from '../packet-engine/types'

export interface TalkerStat {
  address: string
  packets: number
  bytes: number
}

export interface TimeBucket {
  bucketStartMs: number
  packets: number
  bytes: number
}

export interface PortStat {
  port: number
  protocol: 'TCP' | 'UDP'
  packets: number
  bytes: number
}

export interface Statistics {
  totalPackets: number
  totalBytes: number
  durationMs: number
  avgPacketSize: number
  packetsPerSecond: number
  protocolCounts: Record<string, number>
  protocolBytes: Record<string, number>
  topTalkers: TalkerStat[]
  timeline: TimeBucket[]
  topPorts: PortStat[]
  truncatedPackets: number
  checksumFailures: number
}

export function computeStatistics(capture: Capture, bucketCount = 60): Statistics {
  const packets = capture.packets
  const totalPackets = packets.length

  if (totalPackets === 0) {
    return {
      totalPackets: 0,
      totalBytes: 0,
      durationMs: 0,
      avgPacketSize: 0,
      packetsPerSecond: 0,
      protocolCounts: {},
      protocolBytes: {},
      topTalkers: [],
      timeline: [],
      topPorts: [],
      truncatedPackets: 0,
      checksumFailures: 0,
    }
  }

  let totalBytes = 0
  const protocolCounts: Record<string, number> = {}
  const protocolBytes: Record<string, number> = {}
  const talkers = new Map<string, TalkerStat>()
  const ports = new Map<string, PortStat>()
  let truncatedPackets = 0
  let checksumFailures = 0

  const firstTs = packets[0].timestampMs
  const lastTs = packets[totalPackets - 1].timestampMs
  const durationMs = Math.max(1, lastTs - firstTs)
  const bucketSize = durationMs / bucketCount
  const timeline: TimeBucket[] = Array.from({ length: bucketCount }, (_, i) => ({
    bucketStartMs: firstTs + i * bucketSize,
    packets: 0,
    bytes: 0,
  }))

  const bump = (map: Map<string, TalkerStat>, key: string, bytes: number) => {
    const existing = map.get(key)
    if (existing) {
      existing.packets++
      existing.bytes += bytes
    } else {
      map.set(key, { address: key, packets: 1, bytes })
    }
  }

  for (const p of packets) {
    totalBytes += p.originalLength
    protocolCounts[p.protocol] = (protocolCounts[p.protocol] ?? 0) + 1
    protocolBytes[p.protocol] = (protocolBytes[p.protocol] ?? 0) + p.originalLength
    if (p.truncated) truncatedPackets++
    if (p.ipv4 && !p.ipv4.checksumValid) checksumFailures++

    if (p.srcAddr) bump(talkers, p.srcAddr, p.originalLength)
    if (p.dstAddr && p.dstAddr !== p.srcAddr) bump(talkers, p.dstAddr, p.originalLength)

    if (p.tcp) {
      bumpPort(ports, p.tcp.dstPort, 'TCP', p.originalLength)
    } else if (p.udp) {
      bumpPort(ports, p.udp.dstPort, 'UDP', p.originalLength)
    }

    const bucketIndex = Math.min(bucketCount - 1, Math.floor((p.timestampMs - firstTs) / bucketSize))
    if (bucketIndex >= 0) {
      timeline[bucketIndex].packets++
      timeline[bucketIndex].bytes += p.originalLength
    }
  }

  const topTalkers = Array.from(talkers.values())
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 10)

  const topPorts = Array.from(ports.values())
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 10)

  return {
    totalPackets,
    totalBytes,
    durationMs,
    avgPacketSize: totalBytes / totalPackets,
    packetsPerSecond: totalPackets / (durationMs / 1000),
    protocolCounts,
    protocolBytes,
    topTalkers,
    timeline,
    topPorts,
    truncatedPackets,
    checksumFailures,
  }
}

function bumpPort(map: Map<string, PortStat>, port: number, protocol: 'TCP' | 'UDP', bytes: number) {
  const key = `${protocol}:${port}`
  const existing = map.get(key)
  if (existing) {
    existing.packets++
    existing.bytes += bytes
  } else {
    map.set(key, { port, protocol, packets: 1, bytes })
  }
}

export function packetMatchesTalker(p: ParsedPacket, address: string): boolean {
  return p.srcAddr === address || p.dstAddr === address
}
