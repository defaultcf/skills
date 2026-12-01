# format-as-newspaper

記事リスト・要約・調査結果など任意の素材を、新聞の紙面風に整形して出力する skill です。
Claude Code と Codex の両方で使えます。

## インストール

### Claude Code

```
/plugin marketplace add defaultcf/skills
/plugin install format-as-newspaper@defaultcf
```

### Codex

```
codex plugin marketplace add defaultcf/skills
codex plugin add format-as-newspaper@defaultcf
```

## 使い方

素材を渡して「新聞風にして」「紙面風に」「newspaper layout」などと頼むと起動します。
Claude Code ではスラッシュコマンドとしても呼べます。

```
/format-as-newspaper:format-as-newspaper
/format-as-newspaper:format-as-newspaper markdown タブロイド風
/format-as-newspaper:format-as-newspaper html 業界紙風 2026-04-01 file
```

素材は、タイトル・本文・URL などを持つ構造化された記事リストでも、自由形式のテキストでも構いません。

### 引数

順序は問いません。複数指定できます。

| 種類 | 値の例 | デフォルト |
|---|---|---|
| 出力形式 | `html`, `markdown` | `html` |
| トーン | `タブロイド風`, `業界紙風`, `号外風`, `スポーツ紙風` など | 全国紙風（シリアス） |
| 日付 | `YYYY-MM-DD` | 今日 |
| HTML の出力先 | `artifact`, `file` | `artifact` |
| Markdown の出力先 | `file`, `inline` | 実行時に尋ねる |

## 出力

紙面名は素材の内容に合わせて毎回つけます。タイトルには日付を `M月D日` の形で添えます（例: `Tech Times 12月1日`）。
記事の本数や重要度に合わせてレイアウトを組み、外部 URL のある記事にはリンクを入れます。

### HTML

横書きの 1 ファイル完結の HTML です。画像は、明示的に頼まない限り入れません。

- `artifact`（デフォルト）：Artifact として公開し、URL を返します。外部リソースは Google Fonts だけ読み込みます。
- `file`：`/tmp/newspaper-YYYYMMDD-HHMMSS.html` に書き出してブラウザで開きます。外部リソースは読み込まず、オフラインで開けます。

Artifact ツールが使えない環境（Codex など）では、`artifact` を指定しても `file` として扱います。

### Markdown

見出し階層と引用記法で紙面の構成を表現します。罫線などの ASCII アートは使いません。
会話に直接出すか（`inline`）、`/tmp/newspaper-YYYYMMDD-HHMMSS.md` に書き出すか（`file`）を選べます。

## ファイル構成

```
.claude-plugin/plugin.json                 # Claude Code 用 manifest
.codex-plugin/plugin.json                  # Codex 用 manifest
skills/format-as-newspaper/SKILL.md        # skill 本体
```
