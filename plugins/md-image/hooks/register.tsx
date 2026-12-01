import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { ImageEntry } from '../types'
import { parseImages } from './parse'

const CACHE_DIR = '/tmp/claude-md-image'
const MAX_COLUMNS = 60
const MAX_ROWS = 24
const MARKDOWN_LIMIT = 10000

const images = atom({ plugin: 'md-image', key: 'images' } as const, {})

const hashOf = async (url: string): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url))
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

const setEntry = ($: EngineInterface, url: string, entry: ImageEntry) =>
  update($, images, all => ({ ...all, [url]: entry }))

// URL を取得して PNG に変換し、ピクセルサイズを調べる
const load = async ($: EngineInterface, url: string): Promise<void> => {
  try {
    const hash = await hashOf(url)
    const raw = `${CACHE_DIR}/${hash}.src`
    const png = `${CACHE_DIR}/${hash}.png`

    await $.process.run(['/bin/mkdir', '-p', CACHE_DIR])
    const fetched = await $.process.run(
      ['/usr/bin/curl', '-fsSL', '--max-time', '20', '--max-filesize', '20000000', '-o', raw, url],
      { timeoutMs: 30_000 },
    )
    if (fetched.exitCode !== 0) {
      throw new Error(`curl: ${fetched.stderr.trim() || fetched.exitCode}`)
    }
    const converted = await $.process.run(['/usr/bin/sips', '-s', 'format', 'png', raw, '--out', png])
    if (converted.exitCode !== 0) {
      throw new Error('画像として読めませんでした')
    }
    const info = await $.process.run(['/usr/bin/sips', '-g', 'pixelWidth', '-g', 'pixelHeight', png])
    const width = Number(/pixelWidth:\s*(\d+)/.exec(info.stdout)?.[1] ?? 0)
    const height = Number(/pixelHeight:\s*(\d+)/.exec(info.stdout)?.[1] ?? 0)
    if (!width || !height) {
      throw new Error('サイズが取れませんでした')
    }

    await setEntry($, url, { status: 'ready', path: png, width, height })
  } catch (error) {
    await setEntry($, url, { status: 'error', reason: String(error).slice(0, 200) })
  }
}

// 端末セルは縦長（おおよそ幅:高さ = 1:2）なので rows は幅の半分で計算する
const cellsFor = (width: number, height: number, room: number) => {
  let columns = Math.min(MAX_COLUMNS, room, Math.ceil(width / 8))
  let rows = Math.ceil((columns * height) / width / 2)
  if (rows > MAX_ROWS) {
    rows = MAX_ROWS
    columns = Math.max(1, Math.round((rows * 2 * width) / height))
  }
  return { columns: Math.max(1, Math.min(255, columns)), rows: Math.max(1, rows) }
}

export const register: Register = on => {
  const pending = new Set<string>()

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (e.surface !== 'terminal') {
      return next(e)
    }
    const segments = parseImages(e.props.text)
    if (!segments.some(s => s.kind === 'image')) {
      return next(e)
    }
    if (segments.some(s => s.kind === 'text' && s.text.length > MARKDOWN_LIMIT)) {
      return next(e)
    }

    const known = await read($, images)
    for (const s of segments) {
      if (s.kind === 'image' && !known[s.url] && !pending.has(s.url)) {
        pending.add(s.url)
        void setEntry($, s.url, { status: 'loading' }).then(() => load($, s.url))
      }
    }

    const { Box, Image, Markdown, Text } = $.ui.resolve(e)
    const room = Math.max(10, (e.viewport?.columns ?? 80) - 4)

    return (
      <Box flexDirection="column">
        {segments.map(s => {
          if (s.kind === 'text') {
            return s.text.trim() === '' ? null : <Markdown text={s.text} />
          }
          const entry = known[s.url]
          if (entry?.status === 'ready') {
            const { columns, rows } = cellsFor(entry.width, entry.height, room)
            return (
              <Image
                source={{ file: entry.path, format: 'png' }}
                columns={columns}
                rows={rows}
                alt={`[画像: ${s.alt || s.url}]`}
              />
            )
          }
          if (entry?.status === 'error') {
            return <Text dimColor>[画像を読み込めません: {s.alt || s.url} ({entry.reason})]</Text>
          }
          return <Text dimColor>[画像を読み込み中: {s.alt || s.url}]</Text>
        })}
      </Box>
    )
  })
}
