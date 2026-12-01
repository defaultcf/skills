import type { Register } from 'claude-code'

type Option = { label: string; description?: string }
type Question = {
  question: string
  header?: string
  kind?: 'choice' | 'text' | 'number'
  options?: Option[]
  multiSelect?: boolean
}
type Output = {
  questions?: Question[]
  answers?: Record<string, string>
  response?: string
}

// 回答文字列を、選択肢ラベルにマッチしたもの（picked）とマッチしなかった自由入力（other）に分ける。
// 複数選択の回答はカンマ区切りで来るが、ラベル自体がカンマを含む場合もあるので、
// まず回答全体・ラベルの完全一致を優先して取り除いてから残りを分割する。
export function classify(
  answer: string,
  labels: string[],
): { picked: Set<string>; other: string[] } {
  const picked = new Set<string>()
  let rest = answer

  for (const label of [...labels].sort((a, b) => b.length - a.length)) {
    const pattern = new RegExp(
      `(^|,\\s*)${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s*,|$)`,
    )
    if (pattern.test(rest)) {
      picked.add(label)
      rest = rest.replace(pattern, '$1')
    }
  }

  const other = rest
    .split(',')
    .map(s => s.trim())
    .filter(s => s.length > 0)

  return { picked, other }
}

export const register: Register = on => {
  on('ui.render', { component: 'ToolResult' }, async ($, e, next) => {
    if (e.props.tool !== 'AskUserQuestion' || e.props.isErrored) {
      return next(e)
    }

    const output = e.props.output as Output | undefined
    const questions = output?.questions
    if (!questions || questions.length === 0) {
      return next(e)
    }

    const answers = output.answers ?? {}
    // ctrl+o（展開表示）のときだけ各選択肢の description も出す
    const showDescription = e.props.isExpanded === true
    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        <Text dimColor>Answered Claude's questions:</Text>
        {questions.map((q, qi) => {
          const answer = answers[q.question]
          const options = q.options ?? []
          const isChoice = (q.kind ?? 'choice') === 'choice' && options.length > 0

          if (!isChoice) {
            return (
              <Box key={`q${qi}`} flexDirection="column">
                <Text>· {q.question}</Text>
                <Text>
                  {'    → '}
                  {answer ?? '（未回答）'}
                </Text>
              </Box>
            )
          }

          const { picked, other } = classify(
            answer ?? '',
            options.map(o => o.label),
          )

          return (
            <Box key={`q${qi}`} flexDirection="column">
              <Text>
                · {q.question}
                {q.multiSelect ? ' [複数選択]' : ''}
              </Text>
              {options.map((o, oi) => {
                const isPicked = picked.has(o.label)
                return (
                  <Box key={`o${oi}`} flexDirection="column">
                    {isPicked ? (
                      <Text color="success" weight="bold">
                        {'    ● '}
                        {o.label}
                      </Text>
                    ) : (
                      <Text dimColor>
                        {'    ○ '}
                        {o.label}
                      </Text>
                    )}
                    {showDescription && o.description ? (
                      <Text dimColor>
                        {'        '}
                        {o.description}
                      </Text>
                    ) : null}
                  </Box>
                )
              })}
              {other.map((text, i) => (
                <Text key={`x${i}`} color="success" weight="bold">
                  {'    ● その他: '}
                  {text}
                </Text>
              ))}
              {answer === undefined ? (
                <Text dimColor>{'    （未回答）'}</Text>
              ) : null}
            </Box>
          )
        })}
        {output.response ? (
          <Text>
            {'· 自由記述: '}
            {output.response}
          </Text>
        ) : null}
      </Box>
    )
  })
}
