# unsandboxed-badge

sandbox 外（`dangerouslyDisableSandbox: true`）で実行した Bash ツールの行の下に、警告ラベルを表示する Claude Code の mod です。
どのコマンドが sandbox の保護なしで動いたかが、トランスクリプト上で一目で分かります。

## インストール

```
/plugin marketplace add defaultcf/skills
/plugin install unsandboxed-badge@defaultcf
```

## 表示

```
● Bash(git push origin main)
  ⚠ sandbox 外 (実行済み)
```

括弧内には実行状態を表示します。

| 表示 | 状態 |
|---|---|
| 実行中 | コマンドを実行している |
| 実行済み | 正常に終了した |
| エラー/拒否 | エラーで終わった、または許可を拒否した |
| 中断 | 途中で中断した |

sandbox 内で実行した Bash や、Bash 以外のツールの表示は変えません。

## ファイル構成

```
.claude-plugin/plugin.json   # manifest
hooks/hooks.json             # 読み込むモジュールの一覧
hooks/register.tsx           # ツール行の描画にラベルを足す本体
```
