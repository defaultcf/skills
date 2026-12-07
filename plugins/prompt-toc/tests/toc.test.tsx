import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'prompt-toc',
  component: 'Pane',
  requestId: 'prompt-toc',
  props: {
    title: '目次',
    isFocused: false,
    bodyColumns: 24,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

// キー操作（ui.key）はテストキットから発火できないため、実機で確認する。
// ここでは開閉の本体を /toc 経由で確かめる。
for (const toggleKey of ['ctrl+x t', 'none']) {
  test(`/toc で目次ペインを開閉できる（toggleKey: ${toggleKey}）`, { options: { toggleKey } }, async ($, on) => {
    let open = false
    const calls: string[] = []
    on('command.register', () => ({ value: { command: 'toc' } }))
    on('session.messages', () => ({ value: [] }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('ui.panes', () => ({
      value: open ? [{ id: 'prompt-toc', title: '目次', isShown: true, isFocused: false, isPlaced: true }] : [],
    }))
    on('ui.open', (_, e) => {
      calls.push(`open:${e.id}`)
      open = true

      return { value: { isPlaced: true } }
    })
    on('ui.close', (_, e) => {
      calls.push(`close:${e.id}`)
      open = false

      return { value: undefined }
    })

    await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
    expect((await $.command.run({ command: 'toc' } as never)).text).toBe('目次を開きました')
    expect((await $.command.run({ command: 'toc' } as never)).text).toBe('目次を閉じました')
    expect(calls).toEqual(['open:prompt-toc', 'close:prompt-toc'])
  })
}

test('再開した会話の自分の入力だけが、切り詰めた見出しとして目次に並ぶ', async ($, on) => {
  on('command.register', () => ({ value: { command: 'toc' } }))
  on('session.messages', () => ({
    value: [
      { role: 'user', text: '最初の質問です。とても長い文章なので途中で切り詰められるはず', toolUses: [], uuid: 'u1' },
      { role: 'assistant', text: '回答', toolUses: [], uuid: 'a1' },
      { role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: 't', text: 'x', isError: false }], uuid: 'r1' },
      { role: 'user', text: '<system-reminder>skip</system-reminder>', toolUses: [], uuid: 'm1' },
      { role: 'user', text: '二つ目\n二行目は出ない', toolUses: [], uuid: 'u2' },
    ],
  }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const first = await ui.find({ type: 'Button', key: 'e-u1' })
  const second = await ui.find({ type: 'Button', key: 'e-u2' })
  expect(first?.props.label).toBe('1 最初の質問です。とて…')
  expect(second?.props.label).toBe('2 二つ目')
  expect(await ui.find({ type: 'Button', key: 'e-m1' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'e-r1' })).toBeUndefined()
  // 押したときのトランスクリプトへのスクロールは、テストのハーネスに
  // トランスクリプトの行が無く解決できないため、実機で確認する。
  await ui.unmount()
})

// テストの実行環境（bun）にはあるが、mod の型環境には無いので宣言だけしておく
declare const setTimeout: (fn: () => void, ms: number) => unknown
/** 裏で走る要約が終わるのを待つ */
const settle = () => new Promise<void>(resolve => setTimeout(resolve, 50))

test('長い入力だけを一度だけ要約し、以後はキャッシュから見出しを出す', async ($, on) => {
  const store = new Map<string, unknown>([['summary:u3', 'キャッシュ済み']])
  const asked: string[] = []
  let open = false
  on('command.register', () => ({ value: { command: 'toc' } }))
  on('session.messages', () => ({
    value: [
      { role: 'user', text: '短い入力', toolUses: [], uuid: 'u1' },
      { role: 'user', text: 'とても長い入力です。'.repeat(10), toolUses: [], uuid: 'u2' },
      { role: 'user', text: '別のセッションで要約済みの長い入力です。'.repeat(5), toolUses: [], uuid: 'u3' },
    ],
  }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, e.value)

    return { value: undefined }
  })
  on('store.keys', () => ({ value: [...store.keys()] }))
  on('store.delete', (_, e) => {
    store.delete(e.key)

    return { value: undefined }
  })
  on('model.complete', (_, e) => {
    asked.push(String(e.prompt))

    return { value: { isAnswered: true, text: '「長い入力の要約」', usage: {}, model: 'sonnet' } as never }
  })
  on('ui.panes', () => ({
    value: open
      ? [{ id: 'prompt-toc', title: '目次', isShown: true, isFocused: false, isPlaced: true }]
      : [],
  }))
  on('ui.open', () => {
    open = true

    return { value: { isPlaced: true } }
  })
  on('ui.close', () => {
    open = false

    return { value: undefined }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  // 1 回目に開く: u2 だけ要約される（u1 は短い、u3 はキャッシュ済み）
  await $.command.run({ command: 'toc' } as never)
  await settle()
  expect(asked.length).toBe(1)
  expect(asked[0]).toContain('とても長い入力です。')
  expect(store.get('summary:u2')).toBe('長い入力の要約')

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Button', key: 'e-u1' }))?.props.label).toBe('1 短い入力')
  expect((await ui.find({ type: 'Button', key: 'e-u2' }))?.props.label).toBe('2 長い入力の要約')
  expect((await ui.find({ type: 'Button', key: 'e-u3' }))?.props.label).toBe('3 キャッシュ済み')
  await ui.unmount()

  // 閉じて開き直しても、モデルは呼ばれない
  await $.command.run({ command: 'toc' } as never)
  await $.command.run({ command: 'toc' } as never)
  await settle()
  expect(asked.length).toBe(1)
})
