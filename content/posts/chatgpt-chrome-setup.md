---
title: "ChatGPTのインストールとChrome連携・初期設定ガイド"
description: "ChatGPTを初めて使う人向けに、アプリの導入・ログイン・Workモードの選択から、Chrome拡張機能の設定と接続確認までを説明します。"
date: "2026-12-11"
category: "手続きと準備"
permalink: "/chatgpt-chrome-setup/"
---

ChatGPTアプリを初めて導入する人のための設定ガイドです。**インストール → ログイン → Chrome連携 → 接続確認**の順に進めます。

Academic Express 3の記事から来た方は、設定後に[Academic Express 3の使い方](/notes/academic-express-3-chatgpt/)へ戻ってください。

## ① ChatGPTを入れて、新しいWorkチャットを開く

1. [ChatGPTの公式ダウンロードページ](https://chatgpt.com/download/)を開き、使っているパソコン用のアプリをダウンロードします。
2. ダウンロードしたファイルを開き、画面の案内に沿ってインストールします。
3. アプリを起動します。アカウントがなければ画面の案内から作成し、ChatGPTにログインします。
4. 新しいチャットを開き、**ChatGPT → Work**を選びます。通常の「Chat」ではなく「Work」に切り替えるのがポイントです。

![公式ページからアプリを入れ、サインイン後、新しいチャットでWorkを選ぶ流れ](/assets/chatgpt-setup/install-work.svg)

*図は操作イメージです。実際のボタン名・配置はアプリのバージョンによって異なります。*

**Workが表示されないとき：** アプリを更新し、[公式のプラン案内](https://chatgpt.com/download/)で利用対象を確認してください。WorkはPlus・Pro・Business・Enterpriseの対応プランで提供されています。契約が必要な場合は、料金と内容を自分で確認してから進めます。

操作方法の公式案内：[ChatGPTのはじめ方](https://learn.chatgpt.com/docs/quickstart)

## ② 初回だけ、Chrome連携を設定する

Chromeがまだ入っていなければ、[Googleの公式サイト](https://www.google.com/chrome/)からインストールします。

1. ChatGPTアプリの**設定 → Computer Use**を開きます。
2. **Google Chrome**を選びます。プラグインの案内が出たら、その案内に従って追加します。
3. Chromeの横の**Install**から拡張機能のページを開き、ChatGPTの拡張機能を追加します。表示される権限を確認してください。
4. ChatGPTの設定に戻り、Chromeが**Manage**と表示されることを確認します。Chromeを選ぶスイッチもオンにします。

![ChatGPTの設定でComputer Useを開き、Chrome拡張機能を追加してManage表示を確認する流れ](/assets/chatgpt-setup/connect-chrome.svg)

*図は設定の流れを示すイメージです。*

**拡張機能を入れたChromeのプロフィールを、そのまま使ってください。** 別のプロフィールでは連携できないことがあります。

操作方法の公式案内：[ブラウザ拡張機能の設定](https://learn.chatgpt.com/docs/chrome-extension)

## ③ 接続を確認して使い始める

1. Chromeで、操作を依頼したいページを開きます。ログインが必要なサイトでは、自分でログインしておきます。
2. ChatGPTアプリの新しいWorkチャットで、入力欄に **@** を入力し、候補から **Chrome** を選びます。
3. まずは「今開いているページのタイトルを教えてください」と依頼して、Chromeにつながるか確認します。
4. サイトの操作許可を求められたら、対象のサイトと依頼内容を確認して許可します。

ページの情報が返ってきたら、接続の確認は完了です。以後は、同じ手順でChromeを選んで具体的な作業を依頼できます。

## うまくつながらないとき

| 状況 | 確認するところ |
| --- | --- |
| Workが見つからない | アプリの更新、ログイン中のアカウント、対応プランを確認 |
| @Chromeが候補に出ない | 設定のChrome連携・スイッチと、拡張機能を入れたプロフィールを確認 |
| ChromeがInstallのまま | 拡張機能の追加を済ませ、設定に戻ってManage表示を確認 |
| ページを操作できない | 対象サイトの操作許可を確認。必要に応じてChromeとChatGPTを再起動 |

設定が済んだら、[Academic Express 3の使い方へ進む](/notes/academic-express-3-chatgpt/)。

*設定案内の確認日：2026年12月10日。アプリや拡張機能の更新により、画面・提供条件・操作方法が変わる場合があります。*
