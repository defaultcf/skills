import type { Register } from 'claude-code'

// 許可確認で No を選び、コメント（amend）を書いたときにモデルへ渡る文の区切り。
// この後ろにユーザーの書いた文がそのまま続く。
const FEEDBACK_MARKER = 'To tell you how to proceed, the user said:'

const isUnsandboxed = (input: unknown): boolean =>
  typeof input === 'object' &&
  input !== null &&
  (input as { dangerouslyDisableSandbox?: unknown }).dangerouslyDisableSandbox === true

// 拒否された呼び出しの output はモデルが読んだ文。文字列か text ブロックの配列で来る。
const outputText = (output: unknown): string => {
  if (typeof output === 'string') {
    return output
  }
  if (Array.isArray(output)) {
    return output
      .map(block =>
        typeof block === 'object' &&
        block !== null &&
        typeof (block as { text?: unknown }).text === 'string'
          ? (block as { text: string }).text
          : '',
      )
      .join('\n')
  }
  return ''
}

/** 拒否時にユーザーが書いたコメント。なければ undefined */
export const rejectionFeedback = (output: unknown): string | undefined => {
  const text = outputText(output)
  const at = text.indexOf(FEEDBACK_MARKER)
  if (at < 0) {
    return undefined
  }
  const feedback = text.slice(at + FEEDBACK_MARKER.length).trim()
  return feedback === '' ? undefined : feedback
}

export const register: Register = on => {
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.props.tool !== 'Bash') {
      return next(e)
    }

    const unsandboxed = isUnsandboxed(e.props.input)
    const feedback = e.props.isErrored ? rejectionFeedback(e.props.output) : undefined
    if (!unsandboxed && feedback === undefined) {
      return next(e)
    }

    const row = await next(e)
    const { Box, Text } = $.ui.resolve(e)
    const { isRunning, isErrored, isInterrupted } = e.props
    const state = isRunning
      ? 'running'
      : isInterrupted
        ? 'interrupted'
        : feedback !== undefined
          ? 'rejected'
          : isErrored
            ? 'error/rejected'
            : 'done'

    return (
      <Box flexDirection="column">
        {row}
        {unsandboxed && (
          <Text color="warning" bold>
            {'  ⚠ outside sandbox '}
            <Text dimColor>({state})</Text>
          </Text>
        )}
        {feedback !== undefined && (
          <Box flexDirection="row">
            <Text color="suggestion" bold>
              {'  ✎ rejection feedback: '}
            </Text>
            <Box flexDirection="column" flexShrink={1}>
              {feedback.split('\n').map(line => (
                <Text>{line === '' ? ' ' : line}</Text>
              ))}
            </Box>
          </Box>
        )}
      </Box>
    )
  })
}
