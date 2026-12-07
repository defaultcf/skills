import type { ClientKeyEvent, PromptBox, Register } from 'claude-code'

/**
 * Enter をそのまま送信として通すか。
 *
 * - 入力欄が空（空白だけ）のとき
 * - カーソルが空行にあり、そこから後ろが空白だけのとき（末尾で Enter を 2 回押したとき）
 *
 * 文章の途中（カーソルより後ろに文字がある位置）の空行では送信しない。
 * 末尾で空行を入れたいときは、この hook が触れない ctrl+j（chat:newline）を使う。
 */
export const shouldSubmit = ({ text, cursor }: PromptBox): boolean => {
  if (text.trim() === '') return true
  if (text.slice(cursor).trim() !== '') return false
  const lineStart = text.lastIndexOf('\n', cursor - 1) + 1
  return lineStart > 0 && text.slice(lineStart, cursor).trim() === ''
}

/** 修飾キーなしの Enter が送信に割り当たっているときだけ書き換えの対象にする */
export const isPlainSubmit = (e: ClientKeyEvent & { action?: string }): boolean =>
  e.action === 'chat:submit' && !e.ctrl && !e.shift && !e.meta

export const register: Register = on => {
  on('ui.key', { component: 'Prompt', key: 'return' }, async ($, e, next) => {
    // 修飾キー付きや、補完の確定など送信以外に割り当たった Enter には触れない
    if (!isPlainSubmit(e)) return next(e)
    if (shouldSubmit(await $.prompt.read())) return next(e)
    return next({ ...e, action: 'chat:newline' })
  })
}
