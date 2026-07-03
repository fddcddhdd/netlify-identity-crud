# ボードゲーム一覧管理アプリ

Netlify Identity / Netlify Functions / Netlify Blobs を使った、ボードゲーム一覧管理アプリです。

## できること

- 未ログインでもゲーム一覧を閲覧できます。
- 一般ユーザは、自分の「遊びたい」「遊んだ」「評価」「メモ」を保存できます。
- 管理ユーザは、ゲームマスタを追加・編集・削除できます。
- 管理ユーザは、全ユーザの記録を確認・削除できます。
- 初期状態で15件のボードゲームが入っています。

## 重要な注意

管理者アカウントや一般ユーザアカウントのパスワードは、このZIPには入れていません。
ユーザはNetlify Identity側で登録・招待して作ります。

管理者にする方法は2つあります。

1. Netlify Identity のユーザ画面で、対象ユーザの Roles に `admin` を追加する。
2. Netlifyの環境変数 `ADMIN_EMAILS` に管理者メールアドレスを入れる。

例：

```text
ADMIN_EMAILS=t.suzuki@example.com,admin@example.com
```

## ローカルで確認する場合

```bash
npm install
npm run build
npm run dev
```

ローカルURLは通常こちらです。

```text
http://localhost:8888
```

Windows環境で `netlify dev` がDeno関連のエラーで止まる場合があります。
その場合でも `npm run build` が成功していれば、GitHubにpushしてNetlify上で確認して大丈夫です。

## GitHubにpushする手順

空のリポジトリに入れ直す場合は、展開したフォルダで以下を実行します。

```bash
git init
git add .
git commit -m "Create board game identity app"
git branch -M main
git remote add origin git@github-personal:fddcddhdd/netlify-identity-crud.git
git push -u origin main
```

リポジトリ名を変えた場合は、remote URLも変えてください。

## Netlifyの設定

NetlifyでGitHubリポジトリを選びます。

ビルド設定は `netlify.toml` に入っています。
手入力する場合は以下です。

```text
Build command: npm run build
Publish directory: dist
Functions directory: netlify/functions
```

デプロイ後、Netlifyの管理画面でIdentityを有効化します。

```text
Project configuration
↓
Identity
↓
Enable Identity
```

ユーザ登録を誰でも許可するなら `Open`、招待制にするなら `Invite only` を選びます。

## 管理ユーザの作り方

### 方法A: Rolesで管理者にする

Netlify管理画面で対象サイトを開きます。

```text
Identity
↓
Users
↓
対象ユーザ
↓
Roles
↓
admin を追加
```

ロールを追加したら、一度ログアウトして再ログインしてください。

### 方法B: ADMIN_EMAILSで管理者にする

Netlify管理画面で対象サイトを開きます。

```text
Project configuration
↓
Environment variables
↓
Add a variable
```

以下のように設定します。

```text
Key: ADMIN_EMAILS
Value: t.suzuki@example.com
```

複数人ならカンマ区切りです。

```text
Value: t.suzuki@example.com,admin@example.com
```

設定後、再デプロイしてください。

## 初期ゲーム一覧を戻す方法

管理ユーザでログインすると、右側に「初期ゲーム一覧に戻す」ボタンが表示されます。
押すとゲームマスタが初期15件に戻ります。

## ファイル構成

```text
boardgame-netlify-identity/
├── index.html
├── package.json
├── netlify.toml
├── src/
│   ├── main.js
│   └── styles.css
└── netlify/
    └── functions/
        ├── games.js
        ├── me.js
        ├── records.js
        ├── seed.js
        └── _lib/
            ├── data.js
            └── default-games.js
```

## 保存データ

ゲーム一覧とユーザ記録は Netlify Blobs に保存します。

- `games.json`: ゲームマスタ
- `records.json`: ユーザごとの記録

外部DBを使わない簡易構成です。
本格運用で同時編集・検索・大量データを扱う場合は、SupabaseやNeonなどのDBに移す方が安全です。
"# netlify-identity-crud" 
