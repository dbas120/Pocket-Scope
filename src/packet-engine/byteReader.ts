/** Minimal cursor-based binary reader over a DataView, used by the pcap/pcapng parsers and dissectors. */
export class ByteReader {
  readonly view: DataView
  readonly bytes: Uint8Array
  offset: number
  littleEndian: boolean

  constructor(bytes: Uint8Array, offset = 0, littleEndian = true) {
    this.bytes = bytes
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    this.offset = offset
    this.littleEndian = littleEndian
  }

  get remaining(): number {
    return this.bytes.byteLength - this.offset
  }

  u8(): number {
    const v = this.view.getUint8(this.offset)
    this.offset += 1
    return v
  }

  u16(le = this.littleEndian): number {
    const v = this.view.getUint16(this.offset, le)
    this.offset += 2
    return v
  }

  u32(le = this.littleEndian): number {
    const v = this.view.getUint32(this.offset, le)
    this.offset += 4
    return v
  }

  i32(le = this.littleEndian): number {
    const v = this.view.getInt32(this.offset, le)
    this.offset += 4
    return v
  }

  u64(le = this.littleEndian): bigint {
    const v = this.view.getBigUint64(this.offset, le)
    this.offset += 8
    return v
  }

  bytesRead(length: number): Uint8Array {
    const slice = this.bytes.subarray(this.offset, this.offset + length)
    this.offset += length
    return slice
  }

  skip(length: number): void {
    this.offset += length
  }

  peekU16(le = this.littleEndian): number {
    return this.view.getUint16(this.offset, le)
  }

  peekU32(le = this.littleEndian): number {
    return this.view.getUint32(this.offset, le)
  }

  hasMore(min = 1): boolean {
    return this.remaining >= min
  }
}

export function macToString(bytes: Uint8Array, offset: number): string {
  const parts: string[] = []
  for (let i = 0; i < 6; i++) {
    parts.push(bytes[offset + i].toString(16).padStart(2, '0'))
  }
  return parts.join(':')
}

export function ipv4ToString(bytes: Uint8Array, offset: number): string {
  return `${bytes[offset]}.${bytes[offset + 1]}.${bytes[offset + 2]}.${bytes[offset + 3]}`
}

export function ipv6ToString(bytes: Uint8Array, offset: number): string {
  const groups: string[] = []
  for (let i = 0; i < 8; i++) {
    const hi = bytes[offset + i * 2]
    const lo = bytes[offset + i * 2 + 1]
    groups.push(((hi << 8) | lo).toString(16))
  }
  // Collapse the longest run of consecutive "0" groups into "::" (RFC 5952).
  let bestStart = -1
  let bestLen = 0
  let curStart = -1
  let curLen = 0
  for (let i = 0; i < groups.length; i++) {
    if (groups[i] === '0') {
      if (curStart === -1) curStart = i
      curLen++
      if (curLen > bestLen) {
        bestLen = curLen
        bestStart = curStart
      }
    } else {
      curStart = -1
      curLen = 0
    }
  }
  if (bestLen > 1) {
    const head = groups.slice(0, bestStart)
    const tail = groups.slice(bestStart + bestLen)
    return `${head.join(':')}::${tail.join(':')}`
  }
  return groups.join(':')
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(' ')
}
