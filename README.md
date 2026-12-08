# skills

defaultcf のコーディングエージェント向けプラグイン集です。

- **mod**：Claude Code の画面や操作を拡張します。Claude Code 専用です。
- **skill**：Claude Code と Codex の両方で使えます。

## プラグイン一覧

| プラグイン | 種類 | Claude Code | Codex | 内容 |
|---|---|:---:|:---:|---|
| [format-as-newspaper](plugins/format-as-newspaper) | skill | ✓ | ✓ | 記事リスト・要約・調査結果など任意の素材を新聞の紙面風に整形する |
| [md-image](plugins/md-image) | mod | ✓ | | AI の返答に含まれる Markdown の画像記法を、kitty graphics protocol 対応端末で画像として表示する |
| [bash-badges](plugins/bash-badges) | mod | ✓ | | Bash ツールの行に、sandbox 外（`dangerouslyDisableSandbox: true`）での実行と、許可確認で拒否したときに書いたコメントを表示する |
| [ask-all-options](plugins/ask-all-options) | mod | ✓ | | AskUserQuestion の回答表示に、選ばれなかった選択肢も含めて全選択肢を表示する |
| [prompt-toc](plugins/prompt-toc) | mod | ✓ | | 自分の入力を目次としてペインに並べ、クリックでトランスクリプトのその位置へジャンプする |
| [enter-newline](plugins/enter-newline) | mod | ✓ | | 入力欄で Enter を押すと送信ではなく改行する。末尾の空行で Enter（Enter 2 回）を押すと送信する。末尾に空行を入れたいときは ctrl+j |

## インストール

### Claude Code

```
/plugin marketplace add defaultcf/skills
/plugin install prompt-toc@defaultcf
```

### Codex

```
codex plugin marketplace add defaultcf/skills
codex plugin add format-as-newspaper@defaultcf
```

## リポジトリの構成

```
.claude-plugin/marketplace.json   # Claude Code 用。全プラグインを登録
.agents/plugins/marketplace.json  # Codex 用。skill のプラグインだけを登録
plugins/<name>/
├── .claude-plugin/plugin.json    # Claude Code 用 manifest
├── .codex-plugin/plugin.json     # Codex 用 manifest（Codex でも使うプラグインだけ）
├── skills/                       # skill
└── hooks/                        # mod
```

プラグインを追加・変更するときは、両方の marketplace.json と plugin.json の内容（name・description）を揃えてください。

## License

[MIT](LICENSE)
