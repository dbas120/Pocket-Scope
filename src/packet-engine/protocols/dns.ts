import { ByteReader, ipv4ToString, ipv6ToString } from '../byteReader'
import type { DnsLayer, DnsQuestion, DnsResourceRecord } from '../types'

const RR_TYPE_NAMES: Record<number, string> = {
  1: 'A',
  2: 'NS',
  5: 'CNAME',
  6: 'SOA',
  12: 'PTR',
  15: 'MX',
  16: 'TXT',
  28: 'AAAA',
  33: 'SRV',
  35: 'NAPTR',
  41: 'OPT',
  43: 'DS',
  46: 'RRSIG',
  48: 'DNSKEY',
  65: 'HTTPS',
}

const RCODE_NAMES: Record<number, string> = {
  0: 'NOERROR',
  1: 'FORMERR',
  2: 'SERVFAIL',
  3: 'NXDOMAIN',
  4: 'NOTIMP',
  5: 'REFUSED',
}

/** Reads a (possibly compressed) DNS name starting at `offset`. Returns the name and the offset just past it. */
function readName(data: Uint8Array, offset: number): { name: string; next: number } {
  const labels: string[] = []
  let cursor = offset
  let jumped = false
  let followedPointers = 0
  let afterPointer = offset

  while (cursor < data.length) {
    const len = data[cursor]
    if (len === 0) {
      cursor += 1
      break
    }
    if ((len & 0xc0) === 0xc0) {
      if (cursor + 1 >= data.length) break
      const pointer = ((len & 0x3f) << 8) | data[cursor + 1]
      if (!jumped) {
        afterPointer = cursor + 2
        jumped = true
      }
      followedPointers++
      if (followedPointers > 32 || pointer >= data.length) break // guard against loops
      cursor = pointer
      continue
    }
    cursor += 1
    const label = data.subarray(cursor, cursor + len)
    labels.push(new TextDecoder('utf-8', { fatal: false }).decode(label))
    cursor += len
  }

  return { name: labels.join('.'), next: jumped ? afterPointer : cursor }
}

function readRecord(data: Uint8Array, offset: number): { record: DnsResourceRecord; next: number } | null {
  const { name, next: afterName } = readName(data, offset)
  if (afterName + 10 > data.length) return null
  const reader = new ByteReader(data, afterName, false)
  const type = reader.u16()
  const klass = reader.u16()
  const ttl = reader.u32()
  const rdLength = reader.u16()
  const rdataOffset = reader.offset
  if (rdataOffset + rdLength > data.length) return null
  const rdata = data.subarray(rdataOffset, rdataOffset + rdLength)

  let renderedData: string
  switch (type) {
    case 1: // A
      renderedData = rdLength >= 4 ? ipv4ToString(rdata, 0) : ''
      break
    case 28: // AAAA
      renderedData = rdLength >= 16 ? ipv6ToString(rdata, 0) : ''
      break
    case 5: // CNAME
    case 2: // NS
    case 12: // PTR
      renderedData = readName(data, rdataOffset).name
      break
    case 15: { // MX
      const preference = (rdata[0] << 8) | rdata[1]
      const exchange = readName(data, rdataOffset + 2).name
      renderedData = `${preference} ${exchange}`
      break
    }
    case 16: { // TXT
      const parts: string[] = []
      let p = 0
      while (p < rdata.length) {
        const l = rdata[p]
        parts.push(new TextDecoder('utf-8', { fatal: false }).decode(rdata.subarray(p + 1, p + 1 + l)))
        p += 1 + l
      }
      renderedData = parts.join(' ')
      break
    }
    case 6: { // SOA
      const mname = readName(data, rdataOffset)
      const rname = readName(data, mname.next)
      renderedData = `${mname.name} ${rname.name}`
      break
    }
    default:
      renderedData = `${rdLength} bytes`
  }

  return {
    record: {
      name,
      type,
      typeName: RR_TYPE_NAMES[type] ?? `TYPE${type}`,
      klass,
      ttl,
      data: renderedData,
    },
    next: rdataOffset + rdLength,
  }
}

/** Parses DNS over UDP (or the payload of a DNS-over-TCP message, excluding the 2-byte length prefix). */
export function parseDns(data: Uint8Array): DnsLayer | null {
  if (data.length < 12) return null
  const reader = new ByteReader(data, 0, false)
  const transactionId = reader.u16()
  const flags = reader.u16()
  const qdCount = reader.u16()
  const anCount = reader.u16()
  const nsCount = reader.u16()
  const arCount = reader.u16()

  const isResponse = (flags & 0x8000) !== 0
  const opcode = (flags >> 11) & 0x0f
  const responseCode = flags & 0x0f

  let offset = 12
  const questions: DnsQuestion[] = []
  for (let i = 0; i < qdCount && offset < data.length; i++) {
    const { name, next } = readName(data, offset)
    if (next + 4 > data.length) break
    const type = (data[next] << 8) | data[next + 1]
    const klass = (data[next + 2] << 8) | data[next + 3]
    questions.push({ name, type, typeName: RR_TYPE_NAMES[type] ?? `TYPE${type}`, klass })
    offset = next + 4
  }

  const readSection = (count: number): DnsResourceRecord[] => {
    const records: DnsResourceRecord[] = []
    for (let i = 0; i < count && offset < data.length; i++) {
      const result = readRecord(data, offset)
      if (!result) break
      records.push(result.record)
      offset = result.next
    }
    return records
  }

  const answers = readSection(anCount)
  const authorities = readSection(nsCount)
  const additionals = readSection(arCount)

  return {
    transactionId,
    isResponse,
    opcode,
    responseCode,
    responseCodeName: RCODE_NAMES[responseCode] ?? `RCODE${responseCode}`,
    questions,
    answers,
    authorities,
    additionals,
  }
}

export function looksLikeDns(udpSrcPort: number, udpDstPort: number): boolean {
  return udpSrcPort === 53 || udpDstPort === 53
}
