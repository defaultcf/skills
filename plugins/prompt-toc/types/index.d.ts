/** 目次の 1 項目: トランスクリプト上のユーザー入力 1 件 */
export type TocEntry = {
  /** 行の uuid。UserMessage 行の requestId で、$.ui.scroll の行き先 */
  id: string
  /** 入力本文（表示時に 1 行目を切り詰める） */
  text: string
  /** AI が付けた見出し。一度付いたら変えない（$.store にもキャッシュする） */
  summary?: string
}

declare module 'claude-code' {
  interface PluginState {
    'prompt-toc': { entries: Shaped<TocEntry[]> }
  }
}
