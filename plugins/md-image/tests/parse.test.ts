import { expect, test } from 'claude-code/testing'

import { parseImages } from '../hooks/parse'

test('splits text around a markdown image', () => {
  expect(parseImages('before ![smile](https://example.com/a.jpg) after')).toEqual([
    { kind: 'text', text: 'before ' },
    { kind: 'image', alt: 'smile', url: 'https://example.com/a.jpg' },
    { kind: 'text', text: ' after' },
  ])
})

test('ignores images inside code', () => {
  const text = 'inline `![x](https://example.com/x.png)`\n```\n![y](https://example.com/y.png)\n```'
  expect(parseImages(text)).toEqual([{ kind: 'text', text }])
})

test('ignores non-http sources', () => {
  expect(parseImages('![x](./local.png)')).toEqual([{ kind: 'text', text: '![x](./local.png)' }])
})
