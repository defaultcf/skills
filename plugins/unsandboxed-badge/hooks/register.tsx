import type { Register } from 'claude-code'

const isUnsandboxed = (input: unknown): boolean =>
  typeof input === 'object' &&
  input !== null &&
  (input as { dangerouslyDisableSandbox?: unknown }).dangerouslyDisableSandbox === true

export const register: Register = on => {
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.props.tool !== 'Bash' || !isUnsandboxed(e.props.input)) {
      return next(e)
    }

    const row = await next(e)
    const { Box, Text } = $.ui.resolve(e)
    const { isRunning, isErrored, isInterrupted } = e.props
    const state = isRunning
      ? '実行中'
      : isInterrupted
        ? '中断'
        : isErrored
          ? 'エラー/拒否'
          : '実行済み'

    return (
      <Box flexDirection="column">
        {row}
        <Text color="warning" bold>
          {'  ⚠ sandbox 外 '}
          <Text dimColor>({state})</Text>
        </Text>
      </Box>
    )
  })
}
