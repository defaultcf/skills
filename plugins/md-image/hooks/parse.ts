export type Segment =
  | { kind: 'text'; text: string }
  | { kind: 'image'; alt: string; url: string }

const IMAGE = /!\[([^\]\n]*)\]\((https?:\/\/[^\s)]+)(?:\s+"[^"\n]*")?\)/g
const CODE = /```[\s\S]*?(?:```|$)|`[^`\n]*`/g

// コードブロック・インラインコード内の記法は画像にしない
const codeRanges = (text: string): Array<[number, number]> =>
  [...text.matchAll(CODE)].map(m => [m.index, m.index + m[0].length])

export const parseImages = (text: string): Segment[] => {
  const codes = codeRanges(text)
  const segments: Segment[] = []
  let cursor = 0

  for (const m of text.matchAll(IMAGE)) {
    const start = m.index
    if (codes.some(([from, to]) => start >= from && start < to)) {
      continue
    }
    if (start > cursor) {
      segments.push({ kind: 'text', text: text.slice(cursor, start) })
    }
    segments.push({ kind: 'image', alt: m[1] ?? '', url: m[2] ?? '' })
    cursor = start + m[0].length
  }
  if (cursor < text.length) {
    segments.push({ kind: 'text', text: text.slice(cursor) })
  }

  return segments
}
