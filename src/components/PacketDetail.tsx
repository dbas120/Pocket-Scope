import type { ReactNode } from 'react'
import type { ParsedPacket } from '../packet-engine/types'
import { tcpFlagsToString } from '../packet-engine/protocols/tcp'
import { HexDump } from './HexDump'

function KvTable({ rows }: { rows: [string, string | number | boolean][] }) {
  return (
    <table>
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <td className="muted" style={{ width: '40%' }}>
              {k}
            </td>
            <td className="mono">{String(v)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className="card" style={{ padding: 0 }}>
      <summary style={{ padding: '10px 14px', cursor: 'pointer', fontWeight: 600 }}>{title}</summary>
      <div style={{ padding: '0 14px 12px' }}>{children}</div>
    </details>
  )
}

export function PacketDetail({ packet }: { packet: ParsedPacket }) {
  return (
    <div className="stack" style={{ gap: 10 }}>
      <Section title={`Frame #${packet.index + 1}`}>
        <KvTable
          rows={[
            ['Captured length', `${packet.capturedLength} bytes`],
            ['Original length', `${packet.originalLength} bytes`],
            ['Truncated', packet.truncated],
            ['Timestamp', `${packet.timestampMs.toFixed(3)} ms`],
          ]}
        />
      </Section>

      {packet.eth && (
        <Section title="Ethernet II">
          <KvTable
            rows={[
              ['Source', packet.eth.srcMac],
              ['Destination', packet.eth.dstMac],
              ['Type', packet.eth.etherTypeName],
            ]}
          />
        </Section>
      )}

      {packet.arp && (
        <Section title="ARP">
          <KvTable
            rows={[
              ['Operation', packet.arp.operation],
              ['Sender MAC', packet.arp.senderMac],
              ['Sender IP', packet.arp.senderIp],
              ['Target MAC', packet.arp.targetMac],
              ['Target IP', packet.arp.targetIp],
            ]}
          />
        </Section>
      )}

      {packet.ipv4 && (
        <Section title="Internet Protocol Version 4">
          <KvTable
            rows={[
              ['Source', packet.ipv4.srcIp],
              ['Destination', packet.ipv4.dstIp],
              ['Protocol', `${packet.ipv4.protocolName} (${packet.ipv4.protocol})`],
              ['TTL', packet.ipv4.ttl],
              ['Total length', packet.ipv4.totalLength],
              ['Identification', `0x${packet.ipv4.identification.toString(16)}`],
              ['Flags', `${packet.ipv4.flags.df ? 'DF ' : ''}${packet.ipv4.flags.mf ? 'MF' : ''}`.trim() || '-'],
              ['Header checksum', `0x${packet.ipv4.checksum.toString(16)} (${packet.ipv4.checksumValid ? 'valid' : 'INVALID'})`],
            ]}
          />
        </Section>
      )}

      {packet.ipv6 && (
        <Section title="Internet Protocol Version 6">
          <KvTable
            rows={[
              ['Source', packet.ipv6.srcIp],
              ['Destination', packet.ipv6.dstIp],
              ['Next header', `${packet.ipv6.nextHeaderName} (${packet.ipv6.nextHeader})`],
              ['Hop limit', packet.ipv6.hopLimit],
              ['Payload length', packet.ipv6.payloadLength],
            ]}
          />
        </Section>
      )}

      {packet.tcp && (
        <Section title="Transmission Control Protocol">
          <KvTable
            rows={[
              ['Source port', packet.tcp.srcPort],
              ['Destination port', packet.tcp.dstPort],
              ['Sequence number', packet.tcp.seq],
              ['Acknowledgment number', packet.tcp.ack],
              ['Header length', `${packet.tcp.headerLength} bytes`],
              ['Flags', tcpFlagsToString(packet.tcp.flags) || '-'],
              ['Window size', packet.tcp.window],
              ['Payload length', packet.tcp.payloadLength],
            ]}
          />
        </Section>
      )}

      {packet.udp && (
        <Section title="User Datagram Protocol">
          <KvTable
            rows={[
              ['Source port', packet.udp.srcPort],
              ['Destination port', packet.udp.dstPort],
              ['Length', packet.udp.length],
              ['Payload length', packet.udp.payloadLength],
            ]}
          />
        </Section>
      )}

      {packet.icmp && (
        <Section title="ICMP">
          <KvTable rows={[['Type', `${packet.icmp.typeName} (${packet.icmp.type})`], ['Code', packet.icmp.code]]} />
        </Section>
      )}

      {packet.dns && (
        <Section title="DNS">
          <KvTable
            rows={[
              ['Transaction ID', `0x${packet.dns.transactionId.toString(16)}`],
              ['Is response', packet.dns.isResponse],
              ['Response code', packet.dns.responseCodeName],
            ]}
          />
          {packet.dns.questions.length > 0 && (
            <>
              <div className="muted small" style={{ marginTop: 8 }}>
                Questions
              </div>
              <KvTable rows={packet.dns.questions.map((q) => [`${q.typeName}`, q.name])} />
            </>
          )}
          {packet.dns.answers.length > 0 && (
            <>
              <div className="muted small" style={{ marginTop: 8 }}>
                Answers
              </div>
              <KvTable rows={packet.dns.answers.map((a) => [`${a.name} (${a.typeName})`, a.data])} />
            </>
          )}
        </Section>
      )}

      <Section title="Raw bytes">
        <HexDump data={packet.raw} />
      </Section>
    </div>
  )
}
