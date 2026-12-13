# Hot Games

IGDB API から話題・人気のゲーム情報を自動取得し、GitHub Pages 上で毎日最新状態に自動更新・公開する Web アプリケーションです。

## 主な機能

- **最新ゲームデータの自動取得**: Twitch (IGDB) API を利用し、スクリプト (`scripts/fetch-games.mjs`) によってゲームデータを `public/data/games.json` に生成します。
- **GitHub Actions による完全自動運用**:
  - 毎日定時（日本時間 06:00 頃）にデータを自動取得してビルド・デプロイを実行します。
  - `public/data/games.json` に差分がある場合は `github-actions[bot]` として自動コミット＆プッシュを行い、GitHub Actions の「60日間リポジトリ活動がないと定期実行が停止する」ルールを回避します。
  - 無限ループ防止のため、`public/data/games.json` のみの変更時は push トリガーを除外しています。

## ローカルでの開発・ビルド

### 前提条件

- Node.js 20 以上
- npm

### コマンド一覧

```bash
# 依存パッケージのインストール
npm ci

# ゲームデータの取得（環境変数 TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET が必要）
npm run fetch-games

# 開発サーバーの起動
npm run dev

# 型チェックと本番ビルド（dist/ に出力）
npm run build

# ビルド結果のローカルプレビュー
npm run preview
```

## IGDB API キーの取得手順（Twitch Developer Portal）

IGDB API を利用するには Twitch のクライアント ID とシークレットが必要です。

1. [Twitch Developer Console](https://dev.twitch.tv/console) にアクセスし、Twitch アカウントでログインします（二段階認証の有効化が必要です）。
2. **「アプリケーションを登録」**（Register Your Application）をクリックします。
3. 必要事項を入力して登録します：
   - **名前**: 任意のアプリ名（例: `hot-games-tracker`）
   - **OAuth リダイレクト URL**: `http://localhost` など任意の有効な URL
   - **カテゴリ**: `Website Integration` など
4. 登録後、対象アプリの **「管理」**（Manage）を開きます。
5. **クライアント ID**（Client ID）をコピーし、**「新しいシークレット」**（New Secret）をクリックして **クライアントシークレット**（Client Secret）を発行・コピーします。

## GitHub Pages 自動デプロイのセットアップ手順

リポジトリを GitHub にプッシュした後、以下の設定を行ってください。

### 1. GitHub Secrets の登録

1. GitHub リポジトリページの **Settings** > **Secrets and variables** > **Actions** を開きます。
2. **New repository secret** をクリックし、以下の 2 つを登録します：
   - `TWITCH_CLIENT_ID`: 取得した Twitch Client ID
   - `TWITCH_CLIENT_SECRET`: 取得した Twitch Client Secret

### 2. GitHub Actions の書き込み権限確認

1. リポジトリの **Settings** > **Actions** > **General** を開きます。
2. **Workflow permissions** セクションで **Read and write permissions** が選択されていることを確認します（未選択の場合は変更して **Save** をクリック）。

### 3. GitHub Pages の有効化

1. リポジトリの **Settings** > **Pages** を開きます。
2. **Build and deployment** の **Source** を **GitHub Actions** に変更します。

### 4. 初回デプロイの実行

1. リポジトリの **Actions** タブを開きます。
2. 左側のワークフロー一覧から **Deploy to GitHub Pages** を選択し、**Run workflow** から手動実行します。
3. ワークフローが成功すると、GitHub Pages の公開 URL が発行されます。以降は毎日日本時間 06:00 頃に自動更新されます。
