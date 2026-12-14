import { check } from './view'
export const maxBytes = 10 * 1024 * 1024
const decoder = new TextDecoder('utf-8', { fatal: true })
const chars = (b: Uint8Array) => String.fromCharCode(...b)
const join = (chunks: Uint8Array[]) => {
  const result = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0))
  let pos = 0
  for (const c of chunks) {
    result.set(c, pos)
    pos += c.length
  }
  return result
}
// Discard JPEG APP1–APP15, comments and all ancillary PNG metadata.
// Reject malformed segments, excessive dimensions and containers with trailing data.
export function inspect(b: Uint8Array, claimed: string) {
  const bad = 'Use a valid PDF, PNG, JPEG or UTF-8 text file.'
  check(b.length > 0 && b.length <= maxBytes, 'Files must be between 1 byte and 10 MB.', 413)
  const v = new DataView(b.buffer, b.byteOffset, b.length)
  let bytes = b,
    mime = 'text/plain',
    ext = 'txt'
  if (chars(b.slice(0, 5)) === '%PDF-') {
    check(
      /^%PDF-[12]\.\d/.test(chars(b.slice(0, 10))) &&
        /%%EOF\s*$/.test(chars(b.slice(-1024))) &&
        /\d+\s+\d+\s+obj\b/.test(chars(b.slice(0, 8192))),
      bad,
      415,
    )
    mime = 'application/pdf'
    ext = 'pdf'
  } else if (b[0] === 137 && chars(b.slice(1, 8)) === 'PNG\r\n\x1a\n') {
    let p = 8,
      data = false,
      end = false
    const chunks = [b.slice(0, 8)]
    while (p + 12 <= b.length) {
      const n = v.getUint32(p),
        t = chars(b.slice(p + 4, p + 8))
      check(p + n + 12 <= b.length && !end, bad, 415)
      if (p === 8) check(t === 'IHDR' && n === 13 && v.getUint32(16) * v.getUint32(20) <= 50000000, bad, 415)
      if (t === 'IDAT' && n) data = true
      if (t === 'IEND' && n === 0) end = true
      if (['IHDR', 'IDAT', 'PLTE', 'IEND', 'tRNS', 'sRGB', 'gAMA'].includes(t))
        chunks.push(b.slice(p, p + 12 + n))
      p += 12 + n
    }
    check(p === b.length && end && data, bad, 415)
    bytes = join(chunks)
    mime = 'image/png'
    ext = 'png'
  } else if (b[0] === 255 && b[1] === 216) {
    let p = 2,
      frame = false,
      scan = false,
      end = false
    const chunks = [b.slice(0, 2)]
    while (p + 1 < b.length) {
      check(b[p] === 255, bad, 415)
      const t = b[p + 1]
      if (t === 217) {
        chunks.push(b.slice(p, p + 2))
        p += 2
        end = true
        break
      }
      check(p + 4 <= b.length, bad, 415)
      const n = v.getUint16(p + 2)
      check(n >= 2 && p + 2 + n <= b.length, bad, 415)
      if (t >= 192 && t <= 195) {
        check(n >= 8 && v.getUint16(p + 5) * v.getUint16(p + 7) <= 50000000, bad, 415)
        frame = true
      }
      if (!(t >= 224 && t <= 239) && t !== 254) chunks.push(b.slice(p, p + 2 + n))
      p += 2 + n
      if (t === 218) {
        scan = true
        const start = p
        while (p + 1 < b.length) {
          if (b[p] === 255 && b[p + 1] !== 0 && !(b[p + 1] >= 208 && b[p + 1] <= 215)) break
          p++
        }
        chunks.push(b.slice(start, p))
      }
    }
    check(end && p === b.length && frame && scan, bad, 415)
    bytes = join(chunks)
    mime = 'image/jpeg'
    ext = 'jpg'
  } else {
    let s = ''
    try {
      s = decoder.decode(b)
    } catch {
      check(false, bad, 415)
    }
    check(!/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(s) && !/^\s*<(?:!doctype|html|script|svg)/i.test(s), bad, 415)
  }
  check(!claimed || claimed === 'application/octet-stream' || claimed === mime, bad, 415)
  return { bytes, mime, ext }
}
