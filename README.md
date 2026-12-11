# まなびの栞

大学に関する小さな情報をまとめる、GitHub Pages用の閲覧専用サイトです。記事はMarkdownで管理し、Node.jsで静的HTMLに変換します。サーバー、データベース、管理画面は不要です。

## ローカルで見る

Node.js 22以降を用意し、リポジトリ内で実行します。

```sh
npm ci
npm test
npm run build
npm run preview
```

ブラウザで <http://127.0.0.1:4173> を開きます。編集後は `npm run build` を再実行してブラウザを更新してください。プレビューサーバーはローカル接続のみを受け付けます。

## GitHub Pagesに公開する

1. GitHubのリポジトリで **Settings → Pages → Build and deployment → Source → GitHub Actions** を選択します。
2. 変更を `main` にpushします。
3. Actionsの **Build and deploy campus notes** が成功すると、`github-pages` 環境のURLに公開されます。

以後、`main` へのpushで自動更新されます。手動実行も可能です。Pull Requestではテストとビルドのみを実行し、公開はしません。GitHub Pagesの設定・push・実際の公開は、このファイルの作成だけでは実行されません。

ユーザーサイトのルートURLと、プロジェクトサイトのサブパスの両方に対応します。公開時のパスはGitHub Pagesから取得します。サイト名・説明・カテゴリは `site.config.json` で変更できます。

参考：[GitHub Pagesの公開元を設定する](https://docs.github.com/ja/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)、[カスタムワークフロー](https://docs.github.com/ja/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。

## 記事を追加する

1. `templates/post.md` を `content/posts/my-new-note.md` などの名前でコピーします。
2. ファイル先頭の設定と本文を書き換えます。
3. 公開時に `draft: false` に変更し、ビルドして表示を確認します。
4. `main` に反映すると、記事一覧・カテゴリ・検索に自動で追加されます。

```yaml
---
title: "記事のタイトル"
description: "一覧に表示する説明文"
date: "2026-12-09"
category: "学びと履修"
draft: false
sample: false
pinned: false
---
```

- `date` は引用符付きの `YYYY-MM-DD` 形式です。表示順は新しい日付順、同日の場合はパス順です。未来の日付も公開対象になります。公開を止めたい記事は必ず `draft: true` にしてください。
- `category` は `site.config.json` のカテゴリから選びます。カテゴリを追加する際は設定も更新します。
- `pinned: true` にするとトップのおすすめに表示します。複数ある場合は一覧順で最初の1件です。指定がなければ最初の記事を表示します。
- `sample: true` は記事例であることを一覧と本文に表示します。実際の大学の情報に置き換えた後で解除してください。
- ファイル名・フォルダ名は半角英小文字・数字・ハイフンを使います。`my-new-note.md` のURLは `/notes/my-new-note/` です。`content/posts/library/borrowing.md` のような階層にも対応します。
- URLを維持してページを移す場合は、先頭の設定に `permalink: "/chatgpt-chrome-setup/"` のように指定できます。半角英小文字・数字・ハイフンで構成した、末尾が `/` のパスを使います。
- 本文では見出し、箇条書き、引用、表、コード、リンクなどが使えます。HTMLの直接埋め込みは無効です。
- コピーして使う長い文章は、コードブロックの言語名を `prompt` にすると、コピーボタンと折りたたみ表示が付きます。本文の読了時間には含めません。コピー機能はHTTPSまたはlocalhostで使えます。
- 画像は `public/assets/` に置き、`![説明](/assets/photo.webp)` のように参照します。公開前に画像のEXIFなどのメタデータや写り込みを確認してください。外部画像の埋め込みはビルド時に拒否します。
- 本文内の `/notes/.../` や `/about/` などのルート相対リンクは、公開先のサブパスに合わせて変換されます。

**注意：`draft: true` はサイトへの出力を止めるだけです。公開リポジトリに保存した下書きは、GitHub上では読めます。秘密情報は下書きにも書かないでください。**

最初に用意した5件のサンプル記事は削除済みです。実際の記事には、必要に応じて公式情報のリンクと確認日を添えてください。

## 固定ページを増やす

`templates/page.md` を `content/pages/guide.md` などにコピーし、`draft: false` に変更します。`/guide/` に出力されます。`navigation: true` にするとヘッダーにもリンクを追加します。通常のページは記事一覧には出ないため、別の記事やページからリンクしてください。階層化も可能です。

`/`、`/404.html`、`/assets/`、既存の記事と同じURLは使えません。`content/pages/about.md` はフッターから参照される固定ページです。

## オーナー以外の書き込みを防ぐ

サイトには書き込み用API・投稿フォーム・コメント・管理ログインを設けていません。閲覧者がページを操作してリポジトリを書き換えることはできません。編集権限はGitHub側で管理します。

公開前にリポジトリの **Settings → Collaborators**（組織では **Collaborators and teams / Manage access**）を開き、オーナー以外にWrite・Maintain・Admin相当の権限を付与しないでください。組織所有の場合は、継承されるチーム権限やベース権限も確認します。この設定はコードからは変更していません。

GitHubの **Settings → Environments → github-pages** で公開可能なブランチを `main` に限定すると、公開元も制限できます。GitHubアカウントの2要素認証と、不要なアクセストークン・連携アプリの整理も推奨します。

外部の人は公開リポジトリをフォークしたりPull Requestを送ったりできますが、書き込み権限がなければ元の `main` に直接反映できません。ワークフローはPRからの公開を行わず、ビルドの権限は `contents: read`、公開ジョブにだけPagesの公開権限を付与します。

## オーナーの個人情報を載せない

- 公開HTMLには氏名・メール・プロフィール・著者メタデータを出力しません。Git履歴・設定・README・Markdown原稿・テンプレートは配信ファイルに含めません。
- 外部フォント、独自のアクセス解析、広告、Cookie、外部コメントサービスは使いません。検索はブラウザ内で完結します。
- **完全な匿名性を保証するものではありません。** 標準のGitHub Pages URLにはアカウント名が含まれます。独自ドメインでも、公開リポジトリやDNS情報からアカウントとの関連が分かる場合があります。
- 公開リポジトリのプロフィール、README、ファイル、コミット履歴、Actionsログ、著者名・メールは別に閲覧され得ます。GitHubアカウント名自体が個人に結び付く場合は、匿名運営専用アカウントでの運用を検討してください。
- GitHubの **個人設定 → Emails** でメールを非公開にし、表示されるGitHubの `noreply` アドレスをGitのコミットメールに設定してください。必要に応じて、メールが公開されるpushをブロックする設定も有効にします。

```sh
git config --local user.name "匿名の表示名"
git config --local user.email "GitHubのEmails設定に表示されるnoreplyアドレス"
```

上の値は例です。実在する本人の情報はこのREADMEに書かないでください。この変更は今後のコミットにのみ適用され、既存の履歴は変わりません。既存履歴の書き換えは自動で行っていません。

参考：[コミットメールの設定](https://docs.github.com/ja/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address)、[メールアドレスのプライバシー](https://docs.github.com/ja/account-and-profile/how-tos/email-preferences/blocking-command-line-pushes-that-expose-your-personal-email-address)。

## 構成

```text
content/posts/       記事（一覧と検索に追加）
content/pages/       日付に依存しない固定ページ
templates/           新規作成用のひな形（配信しない）
public/assets/       CSS・JavaScript・画像
scripts/build.mjs    Markdownから静的HTMLを生成
scripts/preview.mjs  ローカル表示用サーバー
test/               生成と公開範囲の検証
dist/               生成物（Gitの管理対象外・この中だけを公開）
```
