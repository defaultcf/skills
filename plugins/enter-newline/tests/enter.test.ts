// ui.key はテストキットの $ から発火できないため、hook が使う判定関数をテストする
import { describe, expect, test } from 'claude-code/testing'
import { isPlainSubmit, shouldSubmit } from '../hooks/register'

describe('shouldSubmit', () => {
  test('文字のある行の末尾では送信しない（改行する）', () => {
    expect(shouldSubmit({ text: 'hello', cursor: 5 })).toBe(false)
    expect(shouldSubmit({ text: 'line1\nline2', cursor: 11 })).toBe(false)
  })

  test('末尾の空行では送信する', () => {
    expect(shouldSubmit({ text: 'hello\n', cursor: 6 })).toBe(true)
    expect(shouldSubmit({ text: 'hello\n  ', cursor: 8 })).toBe(true)
  })

  test('入力欄が空なら送信する', () => {
    expect(shouldSubmit({ text: '', cursor: 0 })).toBe(true)
  })

  test('途中の空行や、後ろに文字が残る位置では送信しない', () => {
    expect(shouldSubmit({ text: 'a\n\nb', cursor: 2 })).toBe(false)
    expect(shouldSubmit({ text: 'hello\n', cursor: 3 })).toBe(false)
    expect(shouldSubmit({ text: '\nhello', cursor: 0 })).toBe(false)
  })
})

describe('isPlainSubmit', () => {
  test('修飾キーなしで送信に割り当たった Enter だけが対象', () => {
    expect(isPlainSubmit({ key: 'return', action: 'chat:submit' })).toBe(true)
  })

  test('修飾キー付きの Enter は対象外', () => {
    expect(isPlainSubmit({ key: 'return', action: 'chat:submit', shift: true })).toBe(false)
    expect(isPlainSubmit({ key: 'return', action: 'chat:submit', meta: true })).toBe(false)
    expect(isPlainSubmit({ key: 'return', action: 'chat:submit', ctrl: true })).toBe(false)
  })

  test('送信以外に割り当たった Enter は対象外', () => {
    expect(isPlainSubmit({ key: 'return', action: 'autocomplete:accept' })).toBe(false)
    expect(isPlainSubmit({ key: 'return' })).toBe(false)
  })
})
