# bash-badges

Bash ツールの行の下にラベルを足す Claude Code の mod です（旧名 `unsandboxed-badge`）。

- **sandbox 外での実行**：`dangerouslyDisableSandbox: true` で実行したコマンドに警告ラベルを付けます。どのコマンドが sandbox の保護なしで動いたかが一目で分かります。
- **拒否時のコメント**：許可確認で No を選び、コメント（Claude への指示）を書いたときに、その内容を行の下に残します。トランスクリプトを遡ったり、セッションを再開したりしても、何と伝えて止めたかを後から確認できます。

## インストール

```
/plugin marketplace add defaultcf/skills
/plugin install bash-badges@defaultcf
```

`unsandboxed-badge` を入れていた場合は、`/plugin uninstall unsandboxed-badge@defaultcf` で外してから入れ直してください。

## 表示

sandbox 外で実行したとき：

```
● Bash(git push origin main)
  ⚠ outside sandbox (done)
```

括弧内には実行状態を表示します。

| 表示 | 状態 |
|---|---|
| running | コマンドを実行している |
| done | 正常に終了した |
| rejected | 許可確認で No を選び、コメントを書いた |
| error/rejected | エラーで終わった、またはコメントなしで許可を拒否した |
| interrupted | 途中で中断した |

許可確認で No を選び、コメントを書いたとき（sandbox の内外を問いません）：

```
● Bash(git push origin main)
  ✎ rejection feedback: main ではなく作業ブランチに push して
```

コメントが複数行なら、すべての行を表示します。

sandbox 内で実行して拒否されなかった Bash や、Bash 以外のツールの表示は変えません。

## ファイル構成

```
.claude-plugin/plugin.json   # manifest
hooks/hooks.json             # 読み込むモジュールの一覧
hooks/register.tsx           # ツール行の描画にラベルを足す本体
tests/badges.test.tsx        # 表示のテスト（claude plugin test で実行）
```
