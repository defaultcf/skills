# ask-all-options

AskUserQuestion の回答表示に、選ばれなかった選択肢も含めて全選択肢を表示する Claude Code の mod です。
標準の表示では選んだ回答しか残らず、後から「ほかに何の選択肢があったか」が分かりません。この mod はそれを残します。

## インストール

```
/plugin marketplace add defaultcf/skills
/plugin install ask-all-options@defaultcf
```

## 表示

```
Answered Claude's questions:
· どの方式で実装しますか？
    ● 方式 A
    ○ 方式 B
    ○ 方式 C
· 対象を選んでください [複数選択]
    ● フロントエンド
    ○ バックエンド
    ● その他: ドキュメントも
```

- `●`：選んだ選択肢（強調表示）
- `○`：選ばなかった選択肢（薄い表示）
- `● その他: ...`：選択肢にない自由入力の回答
- 複数選択の質問には `[複数選択]` を付けます。
- 回答の無い質問には `（未回答）` と表示します。
- 選択式でない質問（テキスト・数値）は、質問と回答をそのまま表示します。

ctrl+o で展開表示にすると、各選択肢の description も表示します。

## ファイル構成

```
.claude-plugin/plugin.json   # manifest
hooks/hooks.json             # 読み込むモジュールの一覧
hooks/register.tsx           # 回答表示を差し替える本体
hooks/register.test.tsx      # テスト
```

## テスト

```
claude plugin test plugins/ask-all-options
```
