import { expect, test } from 'claude-code/testing'

const REJECTED =
  "The user doesn't want to proceed with this tool use. The tool use was rejected (eg. if it was a file edit, the new_string was NOT written to the file)."
const withFeedback = (feedback: string) =>
  `${REJECTED} To tell you how to proceed, the user said:\n${feedback}`

const row = (props: {
  tool?: string
  input: Record<string, unknown>
  isErrored?: boolean
  output?: unknown
}) =>
  ({
    plugin: 'bash-badges',
    component: 'ToolUse',
    requestId: 'toolu_1',
    surface: 'terminal',
    props: {
      tool_use_id: 'toolu_1',
      tool: props.tool ?? 'Bash',
      input: props.input,
      isRunning: false,
      isErrored: props.isErrored ?? false,
      isInterrupted: false,
      output: props.output,
    },
  }) as const

test('sandbox 内で拒否されコメントがあれば、コメントを表示する', async ($, on) => {
  // 下に何もいないので、エンジンの代わりにツール行そのものを描く
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine row</Text>
  })
  const ui = await $.ui.mount(
    row({
      input: { command: 'git push' },
      isErrored: true,
      output: withFeedback('origin ではなく upstream に push して\n2 行目'),
    }),
  )

  expect(await ui.find({ type: 'Text', text: /engine row/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /rejection feedback/ })).toBeDefined()
  expect(
    (await ui.find({ type: 'Text', text: /upstream/ }))?.text,
  ).toBe('origin ではなく upstream に push して')
  expect((await ui.find({ type: 'Text', text: /2 行目/ }))?.text).toBe('2 行目')
  expect(await ui.find({ type: 'Text', text: /outside sandbox/ })).toBeUndefined()
  await ui.unmount()
})

test('sandbox 外で拒否されコメントがあれば、両方を表示する', async ($, on) => {
  // 下に何もいないので、エンジンの代わりにツール行そのものを描く
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine row</Text>
  })
  const ui = await $.ui.mount(
    row({
      input: { command: 'git push', dangerouslyDisableSandbox: true },
      isErrored: true,
      output: [{ type: 'text', text: withFeedback('やめて') }],
    }),
  )

  expect((await ui.find({ type: 'Text', text: /outside sandbox/ }))?.text).toContain('(rejected)')
  expect((await ui.find({ type: 'Text', text: /^やめて$/ }))?.text).toBe('やめて')
  await ui.unmount()
})

test('コメントなしの拒否や通常のエラーでは、コメント行を出さない', async ($, on) => {
  // 下に何もいないので、エンジンの代わりにツール行そのものを描く
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine row</Text>
  })
  for (const output of [REJECTED, 'Exit code 1\nnot found']) {
    const ui = await $.ui.mount(
      row({ input: { command: 'ls' }, isErrored: true, output }),
    )
    expect(await ui.find({ type: 'Text', text: /rejection feedback/ })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: /engine row/ })).toBeDefined()
    await ui.unmount()
  }

  const ui = await $.ui.mount(
    row({
      input: { command: 'ls', dangerouslyDisableSandbox: true },
      isErrored: true,
      output: REJECTED,
    }),
  )
  expect((await ui.find({ type: 'Text', text: /outside sandbox/ }))?.text).toContain('(error/rejected)')
  expect(await ui.find({ type: 'Text', text: /rejection feedback/ })).toBeUndefined()
  await ui.unmount()
})

test('Bash 以外のツールには何も足さない', async ($, on) => {
  // 下に何もいないので、エンジンの代わりにツール行そのものを描く
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine row</Text>
  })
  const ui = await $.ui.mount(
    row({
      tool: 'Edit',
      input: { file_path: '/a' },
      isErrored: true,
      output: withFeedback('やめて'),
    }),
  )
  expect(await ui.find({ type: 'Text', text: /rejection feedback/ })).toBeUndefined()
  await ui.unmount()
})
