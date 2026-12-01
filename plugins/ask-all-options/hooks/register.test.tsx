import { expect, test } from 'claude-code/testing'

const output = {
  questions: [
    {
      question: '対象のステータスは？',
      header: 'Status',
      multiSelect: false,
      options: [
        { label: '未完了のみ', description: '未完了のレコードだけ' },
        { label: '未完了＋時間切れ', description: '時間切れのものも含める' },
      ],
    },
    {
      question: 'どれを対象にしますか？',
      header: 'KPT',
      multiSelect: true,
      options: [{ label: 'Keep' }, { label: 'Problem' }, { label: 'Try' }],
    },
  ],
  answers: {
    '対象のステータスは？': '未完了＋時間切れ',
    'どれを対象にしますか？': 'Keep, Try, 自分で書いた',
  },
}

const RESULT = (surface: 'terminal' | 'desktop', isExpanded = false) =>
  ({
    plugin: 'ask-all-options',
    component: 'ToolResult',
    requestId: 't1',
    surface,
    props: { tool_use_id: 't1', tool: 'AskUserQuestion', output, isErrored: false, isExpanded },
  }) as const

test('description は展開表示（ctrl+o）のときだけ表示する', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  const collapsed = await $.ui.mount(RESULT('terminal'))
  expect(await collapsed.find({ type: 'Text', text: /時間切れのものも含める/ })).toBeFalsy()
  await collapsed.unmount()

  const expanded = await $.ui.mount(RESULT('terminal', true))
  expect((await expanded.find({ type: 'Text', text: /時間切れのものも含める/ }))?.text).toBeTruthy()
  expect((await expanded.find({ type: 'Text', text: /未完了のレコードだけ/ }))?.text).toBeTruthy()
  await expanded.unmount()
})

test('選ばれた選択肢と選ばれなかった選択肢の両方を表示する', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount(RESULT(surface))

    expect((await ui.find({ type: 'Text', text: /● 未完了＋時間切れ/ }))?.text).toBeTruthy()
    expect((await ui.find({ type: 'Text', text: /○ 未完了のみ/ }))?.text).toBeTruthy()
    expect((await ui.find({ type: 'Text', text: /● Keep/ }))?.text).toBeTruthy()
    expect((await ui.find({ type: 'Text', text: /○ Problem/ }))?.text).toBeTruthy()
    expect((await ui.find({ type: 'Text', text: /● Try/ }))?.text).toBeTruthy()
    expect((await ui.find({ type: 'Text', text: /その他: 自分で書いた/ }))?.text).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /engine/ })).toBeFalsy()
    await ui.unmount()
  }
})

test('AskUserQuestion 以外はエンジンに任せる', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  const ui = await $.ui.mount({
    plugin: 'ask-all-options',
    component: 'ToolResult',
    requestId: 't2',
    surface: 'terminal',
    props: { tool_use_id: 't2', tool: 'Bash', output: { stdout: '', stderr: '', interrupted: false }, isErrored: false },
  })

  expect((await ui.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine')
  await ui.unmount()
})
