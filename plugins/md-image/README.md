# md-image

AI の返答に含まれる Markdown の画像記法（`![alt](https://...)`）を、端末上に画像として表示する Claude Code の mod です。

## インストール

```
/plugin marketplace add defaultcf/skills
/plugin install md-image@defaultcf
```

## 動作環境

- kitty graphics protocol に対応した端末（kitty、Ghostty、WezTerm など）
- macOS：画像の変換とサイズの取得に `/usr/bin/sips` を使います。sips の無い環境では画像は表示されず、エラー表示になります。
- `/usr/bin/curl`：画像のダウンロードに使います。

## 動作

1. 返答の中から `http://` / `https://` の画像記法を探します。コードブロックとインラインコードの中の記法は対象外です。
2. 画像を curl でダウンロードし、sips で PNG に変換して `/tmp/claude-md-image/` にキャッシュします（ファイル名は URL の SHA-256）。
3. 読み込み中は `[画像を読み込み中: alt]`、失敗したら `[画像を読み込めません: alt (理由)]` と表示し、準備ができたら画像に置き換えます。

画像記法以外の部分は通常どおり Markdown として描画します。

### 制限

- 表示サイズは最大 60 列 × 24 行です。端末の幅が狭いときはそれに合わせて縮めます。
- ダウンロードは 20 秒・20 MB までです。
- 画像を挟むテキストの一部分が 10,000 文字を超える返答は、通常の描画のままにします。
- 端末以外（デスクトップアプリなど）の表示では何もしません。

## ファイル構成

```
.claude-plugin/plugin.json   # manifest
hooks/hooks.json             # 読み込むモジュールの一覧
hooks/register.tsx           # 返答の描画を差し替える本体
hooks/parse.ts               # 画像記法のパーサ
types/index.d.ts             # 状態の型定義
tests/parse.test.ts          # パーサのテスト
```

## テスト

```
claude plugin test plugins/md-image
```
