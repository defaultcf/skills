# prompt-toc

自分の入力を目次としてペインに並べ、クリックでトランスクリプトのその位置へジャンプする Claude Code の mod です。
長いセッションで「あのとき何を頼んだか」をすぐに見返せます。

## インストール

```
/plugin marketplace add defaultcf/skills
/plugin install prompt-toc@defaultcf
```

## 使い方

`/toc` で目次ペインを開閉します。開くと最新の入力までスクロールします。
項目をクリックすると、トランスクリプトのその入力の位置へ移動します。

### キーで開閉する

`~/.claude/keybindings.json` で `app:toggleDiffNoiseFilter` にキーを割り当てると、そのキーでも開閉できます。
mod は独自のアクション名を作れないため、既定のキーが無く普段は使われないこのアクションを借りています。

## 動作

- 自分が送った入力を目次に追加します。サブエージェントへの入力やシステムのメッセージは含めません。
- `--resume` / `--continue` で再開したときは、既存の会話から目次を作り直します。
- 目次は最大 1,000 件です。

### 見出しの AI 要約

複数行の入力や長い入力（表示幅 30 桁超）は、見出しを sonnet で全角 30 文字以内に要約します。

- 要約は目次ペインを開いている間だけ、裏で行います。要約が付くまでは入力の 1 行目を表示します。
- 要約は `$.store` にキャッシュし（最大 2,000 件）、セッションをまたいで再利用します。同じ入力を要約し直すことはありません。
- 要約にはモデルの呼び出しが発生します。モデルには入力の先頭 2,000 文字だけを渡します。

## ファイル構成

```
.claude-plugin/plugin.json   # manifest
hooks/hooks.json             # 読み込むモジュールの一覧
hooks/register.tsx           # 本体
types/index.d.ts             # 状態の型定義
tests/toc.test.tsx           # テスト
```

## テスト

```
claude plugin test plugins/prompt-toc
```
