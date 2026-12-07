# enter-newline

Claude Code の入力欄で Enter を押したときに、送信ではなく改行する mod です。
複数行のプロンプトを、Enter だけで書けます。

## インストール

```
/plugin marketplace add defaultcf/skills
/plugin install enter-newline@defaultcf
```

Claude Code 2.1.337 以上が必要です（`ui.key` フックを使うため）。

## 使い方

| 操作 | 動作 |
|---|---|
| 文字のある行で Enter | 改行する |
| 末尾の空行で Enter（Enter を 2 回） | 送信する |
| 入力欄が空のときに Enter | 送信する（従来どおり） |
| 文章の途中の空行で Enter | 改行する |
| ctrl+j | 改行する（末尾に空行を入れたいとき） |

`/help` などのコマンドも、打ってから Enter を 2 回押すと実行できます。

## 動作

- `ui.key` フックでプロンプトの Enter を受け取り、`chat:submit` を `chat:newline` に差し替えます。
- `ui.key` は `chat:submit` へは差し替えられないため、送信するときは Enter をそのまま通します。そのときは `$.prompt.read()` で入力欄とカーソル位置を読んで判断します。
- 修飾キー付きの Enter（Shift+Enter など）や、補完の確定など送信以外に割り当たった Enter には触れません。
- `ui.key` フックは 50 ms 以内に答えないとキーが押したとおりに処理されるため、入力欄の読み取りが遅れると、改行のつもりが送信になることがあります。

## ファイル構成

```
.claude-plugin/plugin.json   # manifest
hooks/hooks.json             # 読み込むモジュールの一覧
hooks/register.tsx           # 本体
tests/enter.test.ts          # テスト（判定ロジック）
```

## テスト

```
claude plugin test plugins/enter-newline
```

`ui.key` はテストキットから発火できないため、テストは送信するかどうかの判定関数だけを確かめています。
