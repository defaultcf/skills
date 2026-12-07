import { atom, read, update } from 'claude-code'
import type { Hook, Register } from 'claude-code'

import type { TocEntry } from '../types'

type Api = Parameters<Hook<'command.run'>>[0]

const PANE = 'prompt-toc'
const TITLE = '目次'
const COMMAND = 'toc'
const MAX_ENTRIES = 1000
/**
 * 目次を開閉するキーの選択肢（plugin.json の userConfig.toggleKey の options と揃える）。
 * どれも ctrl+x で始まり文字で終わる、エンジンが何も割り当てていないコード。
 * こうしたコードは ui.key に 1 つのキー（'ctrl+x t'）として届き、普通の入力では押されない。
 */
const TOGGLE_KEYS = ['ctrl+x t', 'ctrl+x o', 'ctrl+x j', 'ctrl+x i'] as const
const DEFAULT_TOGGLE_KEY = 'ctrl+x t'

// AI 要約の設定
const SUMMARY_MODEL = 'sonnet'
/** これ以下の表示幅に 1 行で収まる入力は、要約せずそのまま見出しにする */
const SHORT_COLUMNS = 30
/** 要約後の見出しの上限文字数（全角換算） */
const SUMMARY_MAX_CHARS = 30
/** 要約に渡す本文の上限（トークン節約のため先頭だけ渡す） */
const SUMMARY_INPUT_CHARS = 2000
/** 同時に投げる要約リクエストの数 */
const SUMMARY_CONCURRENCY = 3
/** セッションをまたぐ要約キャッシュ（$.store）のキー接頭辞と上限件数 */
const CACHE_PREFIX = 'summary:'
const CACHE_LIMIT = 2000

const entries = atom({ plugin: 'prompt-toc', key: 'entries' } as const, [], {
  shape: 'entries-1',
})

/** 要約中の項目。同じ項目に二重にリクエストを投げないため（再読み込みで空に戻るだけで害は無い） */
const inFlight = new Set<string>()

/** 文字列やブロック配列から本文テキストだけを取り出す */
const textOf = (content: unknown): string => {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''

  return content
    .map(block =>
      block && typeof block === 'object' && 'type' in block && block.type === 'text' && 'text' in block
        ? String(block.text)
        : '',
    )
    .join('\n')
}

/** 目次に載せるべき人間の入力か（リマインダーやコマンドのタグ類は除く） */
const isHeading = (text: string): boolean => {
  const t = text.trim()

  return t.length > 0 && !t.startsWith('<')
}

/** 端末上の表示幅（全角は 2 桁）で切り詰める */
const cellWidth = (ch: string): number => {
  const cp = ch.codePointAt(0) ?? 0

  return cp >= 0x1100 &&
    (cp <= 0x115f ||
      (cp >= 0x2e80 && cp <= 0xa4cf) ||
      (cp >= 0xac00 && cp <= 0xd7a3) ||
      (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0xfe30 && cp <= 0xfe4f) ||
      (cp >= 0xff00 && cp <= 0xff60) ||
      (cp >= 0xffe0 && cp <= 0xffe6) ||
      cp >= 0x1f300)
    ? 2
    : 1
}

const widthOf = (text: string): number => {
  let width = 0
  for (const ch of text) width += cellWidth(ch)

  return width
}

const truncate = (text: string, columns: number): string => {
  const line = text.trim().split('\n')[0]?.trim() ?? ''
  let out = ''
  let width = 0
  for (const ch of line) {
    const w = cellWidth(ch)
    if (width + w > columns - 1) return out + '…'
    out += ch
    width += w
  }

  return out
}

/** 1 行で短く収まる入力は要約不要 */
const needsSummary = (text: string): boolean => {
  const t = text.trim()

  return t.includes('\n') || widthOf(t) > SHORT_COLUMNS
}

/** モデルの返答を見出し 1 行に整える */
const cleanSummary = (reply: string): string =>
  (reply.trim().split('\n')[0] ?? '')
    .replace(/^[#\-*\s「『"']+|[」』"'\s。]+$/g, '')
    .slice(0, SUMMARY_MAX_CHARS)

const cacheKey = (id: string): string => `${CACHE_PREFIX}${id}`

/** 要約を目次の状態に書き込む */
async function applySummaries($: Api, found: ReadonlyMap<string, string>): Promise<void> {
  if (found.size === 0) return
  await update($, entries, list =>
    list.map(x => (x.summary === undefined && found.has(x.id) ? { ...x, summary: found.get(x.id) } : x)),
  )
}

/** $.store のキャッシュから、まだ要約の無い項目に要約を戻す（モデルは呼ばない） */
async function restoreFromCache($: Api): Promise<void> {
  const list = await read($, entries)
  const found = new Map<string, string>()
  for (const x of list) {
    if (x.summary !== undefined) continue
    const cached = await $.store.get(cacheKey(x.id))
    if (typeof cached === 'string') found.set(x.id, cached)
  }
  await applySummaries($, found)
}

/** キャッシュが上限を超えたら古いものから消す */
async function pruneCache($: Api): Promise<void> {
  const keys = (await $.store.keys()).filter(k => k.startsWith(CACHE_PREFIX))
  for (const key of keys.slice(0, Math.max(0, keys.length - CACHE_LIMIT))) {
    await $.store.delete(key)
  }
}

/** 1 件を要約する。失敗したら undefined（次に目次を開いたときに再挑戦する） */
async function summarizeOne($: Api, entry: TocEntry): Promise<string | undefined> {
  const result = await $.model.complete({
    model: SUMMARY_MODEL,
    maxTokens: 100,
    system:
      'あなたは会話の目次を作る係です。ユーザーが AI アシスタントに送ったメッセージを受け取り、' +
      `目次の見出しとして内容を表す短い日本語を 1 行だけ出力します。全角 ${SUMMARY_MAX_CHARS} 文字以内、体言止め。` +
      '前置き・引用符・記号・説明は付けません。',
    prompt: entry.text.trim().slice(0, SUMMARY_INPUT_CHARS),
  })
  if (!result.isAnswered) return undefined
  const summary = cleanSummary(result.text)

  return summary.length > 0 ? summary : undefined
}

/**
 * 要約がまだ無い項目だけを要約する。キャッシュにあればそれを使い、無いものだけモデルを呼ぶ。
 * 一度付いた要約は状態と $.store の両方に残るので、開閉のたびに要約し直すことはない。
 */
async function summarizeMissing($: Api): Promise<void> {
  await restoreFromCache($)
  const targets = (await read($, entries)).filter(
    x => x.summary === undefined && needsSummary(x.text) && !inFlight.has(x.id),
  )
  if (targets.length === 0) return
  for (const x of targets) inFlight.add(x.id)

  let wrote = false
  try {
    const queue = [...targets]
    const worker = async () => {
      for (let x = queue.shift(); x !== undefined; x = queue.shift()) {
        const summary = await summarizeOne($, x).catch(() => undefined)
        inFlight.delete(x.id)
        if (summary === undefined) continue
        await $.store.set(cacheKey(x.id), summary)
        await applySummaries($, new Map([[x.id, summary]]))
        wrote = true
      }
    }
    await Promise.all(Array.from({ length: Math.min(SUMMARY_CONCURRENCY, queue.length) }, worker))
  } finally {
    for (const x of targets) inFlight.delete(x.id)
  }
  if (wrote) await pruneCache($)
}

const isPaneOpen = async ($: Api): Promise<boolean> =>
  (await $.ui.panes()).some(p => p.id === PANE)

/** 要約を裏で走らせる（ペインの表示は待たせない） */
function summarizeInBackground($: Api): void {
  void summarizeMissing($).catch(err =>
    $.ui.log(`prompt-toc: 要約に失敗: ${String(err)}`, { to: 'debug' }),
  )
}

/**
 * 目次ペインを開き、最新の入力までスクロールする。
 * $.ui.open は関数の同期部分で呼ぶので、ui.key フック内で呼べば本人の操作として扱われる。
 */
async function openPane($: Api): Promise<void> {
  await $.ui.open({ id: PANE, title: TITLE, columns: 36 })
  await $.ui.scroll({ in: PANE, to: 'end' }).catch(() => undefined)
  summarizeInBackground($)
}

/** 目次ペインが開いていれば閉じ、閉じていれば開く */
async function toggle($: Api): Promise<'opened' | 'closed'> {
  if (await isPaneOpen($)) {
    await $.ui.close({ id: PANE })

    return 'closed'
  }
  await openPane($)

  return 'opened'
}

export const register: Register = (on, options) => {
  const toggleKey = (TOGGLE_KEYS as readonly unknown[]).includes(options.toggleKey)
    ? options.toggleKey
    : options.toggleKey === 'none'
      ? undefined
      : DEFAULT_TOGGLE_KEY

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: COMMAND,
      description: '自分の入力の目次ペインを開閉する',
    })

    // --resume / --continue 時: 既存の会話から目次を作り直し、キャッシュ済みの要約を戻す
    const history = await $.session.messages({ last: 4096 })
    if (Array.isArray(history)) {
      const seeded: TocEntry[] = history
        .filter(m => m.role === 'user' && !m.toolResults?.length && m.uuid && isHeading(m.text))
        .map(m => ({ id: m.uuid as string, text: m.text }))
      if (seeded.length > 0) {
        await update($, entries, list => {
          const known = new Set(list.map(x => x.id))

          return [...list, ...seeded.filter(x => !known.has(x.id))].slice(-MAX_ENTRIES)
        })
      }
    }
    await restoreFromCache($).catch(() => undefined)

    return next(e)
  })

  // 自分が送信した入力がトランスクリプトに入るたびに目次へ追加
  on('session.append', { door: 'prompt' }, async ($, e, next) => {
    const result = await next(e)
    try {
      if (e.agentId === undefined && e.message.type === 'user' && !e.message.isMeta) {
        const text = textOf(e.message.content)
        if (isHeading(text)) {
          const entry: TocEntry = { id: e.uuid, text }
          await update($, entries, list =>
            list.some(x => x.id === entry.id) ? list : [...list, entry].slice(-MAX_ENTRIES),
          )
          // 目次を開いている間だけ、新しい入力も要約する
          if (await isPaneOpen($)) summarizeInBackground($)
        }
      }
    } catch (err) {
      $.ui.log(`prompt-toc: 目次への追加に失敗: ${String(err)}`, { to: 'debug' })
    }

    return result
  }).catch(($, e, next) => next(e))

  on('command.run', { command: COMMAND }, async $ => {
    const state = await toggle($)

    return { text: state === 'opened' ? '目次を開きました' : '目次を閉じました' }
  })

  // プロンプトか目次ペインにフォーカスがある間、toggleKey で目次を開閉する。
  // ui.key は 50 ms 以内に答えないとキーが素通りするので、待つのは開閉の判定だけにし、
  // スクロールや要約は裏で続ける。matcher のキーは TOGGLE_KEYS と同じものをリテラルで書く
  // （validate が静的に読み、Enter を奪わないと判定できるように）。選ばれていない候補は
  // next(e) でそのまま流す。
  if (toggleKey !== undefined) {
    on('ui.key', { component: ['Prompt', 'Pane'], key: ['ctrl+x t', 'ctrl+x o', 'ctrl+x j', 'ctrl+x i'] }, async ($, e, next) => {
      if (e.key !== toggleKey) return next(e)
      if (e.component === 'Pane' && e.requestId !== PANE) return next(e)
      const work = (await isPaneOpen($)) ? $.ui.close({ id: PANE }) : openPane($)
      void work.catch(err => $.ui.log(`prompt-toc: 目次の開閉に失敗: ${String(err)}`, { to: 'debug' }))

      return {}
    })
  }

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const list = await read($, entries)
    const columns = Math.max(12, e.props.bodyColumns ?? e.viewport?.columns ?? 36)
    const digits = String(list.length).length

    if (list.length === 0) {
      return <Text dimColor>まだ入力がありません</Text>
    }

    return (
      <Box flexDirection="column">
        {list.map((entry, i) => {
          const no = String(i + 1).padStart(digits, ' ')

          return (
            <Button
              key={`e-${entry.id}`}
              plain
              label={`${no} ${truncate(entry.summary ?? entry.text, columns - digits - 1)}`}
              onPress={async () => {
                const moved = await $.ui.scroll({ to: { requestId: entry.id }, block: 'start' })
                if ('deny' in moved && moved.deny) {
                  $.ui.toast(`#${i + 1} へ移動できませんでした: ${moved.deny}`)
                }
              }}
            />
          )
        })}
      </Box>
    )
  })
}
