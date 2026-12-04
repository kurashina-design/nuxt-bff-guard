# Nuxt BFF Guard

ドキュメントと使用例：https://nuxt-bff-guard.kurashina.jp （公開後）

既存の認証を使って Nuxt のサーバー API を保護します。各 API を `defineBffHandler` で定義すると、利用者の検証を通過してからハンドラーが実行されます。Cookie を使う更新リクエストには同一オリジンの確認も適用します。

## 導入

検証環境は Node.js 24、Nuxt 4.7.0、Nitro 2.14.0、h3 1.15.11、ofetch 1.5.1 です。Node.js のサーバー向けです。

このリポジトリで `npm ci`、`npm run build`、`npm pack` を実行し、利用側のディレクトリで生成された tarball を `npm install /path/to/kurashina-design-nuxt-bff-guard-0.1.0.tgz` で追加します。

```ts
export default defineNuxtConfig({
  modules: ['@kurashina-design/nuxt-bff-guard'],
  bffGuard: {
    verifyUser: './server/auth/verify-user.ts',
  },
})
```

認証が必要なルートを `defineBffHandler` で定義します。モジュールが提供する `#bff-guard` からインポートします。

```ts
// server/api/orders.get.ts
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  return await listOrdersForUser(event)
})
```

| 設定 | 既定値 | 動作 |
| --- | --- | --- |
| `routePatterns` | `['server/api/**']` | ビルド時に保護の宣言を確認するルートファイルの glob です。 |
| `verifyUser` | 未設定 | 検証関数を default export するサーバーファイルです。プロジェクトルートからの相対パス、または絶対パスを指定します。 |
| `writeMethods` | `['POST', 'PUT', 'PATCH', 'DELETE']` | 同一オリジン確認を行うメソッドです。GET では状態を変更しないでください。 |

## 保護の宣言漏れをビルドで検出する

既定では `server/api/**` のルートファイルを調べ、`#bff-guard` からインポートした `defineBffHandler` を `export default` で直接呼び出していないファイルがあれば、ビルドを失敗させます。名前付きインポートの別名は使えます。別ファイルの再エクスポートや、変数・独自ラッパーを経由した書き方は、ルートファイルで直接ラップする形へ変更してください。

例えば `server/routes/private/**` も検査するには、`nuxt.config.ts` で次のように指定します。指定した配列が既定値を置き換えるため、引き続き API を保護するには `server/api/**` も含めます。

```ts
bffGuard: {
  verifyUser: './server/auth/verify-user.ts',
  routePatterns: ['server/api/**', 'server/routes/private/**'],
}
```

各パターンの `server/` は Nitro のサーバー検索ディレクトリを指します。レイヤーや追加の検索ディレクトリにも同じ設定が適用されます。既定の `server/api/**` は Nitro の API ディレクトリ設定に従います。判定はビルド開始時に行います。開発サーバー起動後にルートを追加した場合は、再起動するか本番ビルドで確認してください。

## verifyUser を実装する

Auth0、Supabase、Keycloak、Firebase、独自認証など、利用中の認証基盤に合わせて `verifyUser` を実装します。アプリがすでに持っているサーバー側のセッション検証やトークン検証をこの関数から呼び出します。認証基盤の SDK や設定は利用側のアプリが管理します。

関数は `H3Event` を受け取り、利用者の認証に成功したら `{ viaBearer: boolean }` を返します。本人の Bearer を実際に検証した場合だけ `true` を返してください。

失敗の伝え方でガードの応答が決まります。ガードは検証エラーの詳細を伏せます。

| `verifyUser` が投げるもの | ガードの応答 |
| --- | --- |
| `statusCode: 403` のエラー（認証済みの利用者を拒否する） | 403 |
| `statusCode` が 401 などの 4xx のエラー（Cookie やトークンが無い・無効・期限切れ） | 401 |
| `statusCode` の無いエラー、5xx のエラー（認証基盤への通信失敗など） | 503 |

資格情報が無効なときは `createError({ statusCode: 401 })` を投げ、認証基盤の障害はそのまま投げてください。障害を 401 にすると、401 を受けてサインアウトするクライアントが、障害のたびに利用者をサインアウトさせてしまいます。本番では未設定のままビルド・起動できません。開発では未設定の保護対象に 401 を返します。

### Firebase Admin を使う場合の例

以下は Firebase Admin を既に使っているアプリでの例です。初期化済みの Auth インスタンスはアプリ側の構成に合わせます。

```ts
// server/auth/verify-user.ts
import { createError, getCookie, getRequestHeader } from 'h3'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'
import { auth } from './firebase-admin'

const infrastructure = new Set(['auth/internal-error', 'auth/invalid-credential', 'auth/project-not-found'])

export default (async (event) => {
  const authorization = getRequestHeader(event, 'authorization')
  const bearer = /^Bearer[ \t]+([^\s,]+)$/i.exec(authorization ?? '')?.[1]
  const session = getCookie(event, '__session')

  if (!bearer && (authorization !== undefined || !session)) {
    throw createError({ statusCode: 401 })
  }

  try {
    if (bearer) await auth.verifyIdToken(bearer)
    else if (session) await auth.verifySessionCookie(session, true)
  } catch (error) {
    // 資格情報のエラー（auth/…）は 401。通信の失敗（app/network-error など）や設定の誤りはそのまま投げて 503 にする
    const code = (error as { code?: string }).code ?? ''
    if (code.startsWith('auth/') && !infrastructure.has(code)) throw createError({ statusCode: 401 })
    throw error
  }

  return { viaBearer: Boolean(bearer) }
}) satisfies VerifyUser
```

アプリ全体の利用資格をクレームで判定している場合は、検証済みの結果を使って、この関数内で従来の 403 判定を行えます。個別のデータや操作に関する認可は各ルートで行います。

## 公開ルートとサーバー内の処理

生存確認やサインイン前の入口などは、ルート定義で明示的に公開します。

```ts
// server/api/health.get.ts
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(() => ({ ok: true }), { public: true })
```

公開する更新ルートにも同一オリジン確認を適用します。サインイン前のルート自身で必要なトークン検証を行い、公開してよいデータだけを返してください。公開指定はハンドラーに紐づきます。パスの正規化方法が変わっても、別のハンドラーに公開指定が移ることはありません。公開するキャッチオールから保護対象の処理に振り分ける構成は避けてください。

同一オリジン確認は公開ルートの更新にも適用されるため、`Origin` を送らない Webhook などのサーバー間の POST は、包んだルートでは 403 になります。それらは `server/routes/webhooks/` など `routePatterns` の外に置き、送り手の署名をそのハンドラーで検証してください。

サーバー内でのみ必要な処理は `server/utils/` などに関数として置き、サーバーコードから直接呼び出します。HTTP API を介する場合は、SSR やサーバー内の `$fetch` にも通常の認証が必要です。

## 同一オリジンと適用範囲

`Sec-Fetch-Site` があれば `same-origin` と `none` を許可します。無ければ `Origin` をリクエストのプロトコル・ホスト・ポートと照合します。信頼できるリバースプロキシが `X-Forwarded-Host` と `X-Forwarded-Proto` を設定する構成を想定しています。公開入口ではクライアント由来の転送ヘッダーを上書きしてください。検証済みの本人の Bearer を使う場合は、同一オリジン確認を省きます。

実行時の保護は `defineBffHandler` を使ったルートに適用され、検査対象のファイルベースルートではその宣言が必須です。検査対象外のルートに保護が必要な場合は、そのルートも検査範囲に追加してください。ビルド時の検査が見るのは、Nitro のサーバー検索ディレクトリにあるファイルベースのルートだけです。`nuxt.config.ts` の `nitro.handlers` で登録したハンドラーや、他のモジュールが `addServerHandler` で追加したハンドラーは検査されません。これらで保護が必要なものは、ハンドラー自体を `defineBffHandler` で包み、レビューで確認してください。上流へのトークン付与やリクエスト送信は、ガード通過後のハンドラー内で行ってください。Nitro ミドルウェア、フック、`routeRules.proxy` などで先に転送する構成には、別途その入口での保護が必要です。

保護する API を Nitro の `cache` や `swr`、CDN キャッシュで包まないでください。キャッシュがハンドラーより先に応答すると、利用者確認が実行されません。ガードは既定で `Cache-Control: private, no-store` を設定します。

開発時は Cookie も Bearer も届かなかった保護リクエストを記録します。拒否ログにはパス、メソッド、ステータスコードを記録します。クエリ文字列やヘッダー値は記録しません。URL パスにも認証情報を載せないでください。

## 既存の BFF ガードからの置き換え

1. 本人確認処理を `verifyUser` に切り出します。Cookie の名前、トークン検証の条件、アプリ利用資格の 403 判定を移します。
2. 保護する各ルートの既存ハンドラーを `defineBffHandler` に移します。上流への認証情報の付与や転送をミドルウェアで行っていた場合は、ガードを通過した後に呼ぶ関数に移します。
3. 認証フローを辿り、Cookie が未発行・削除済み・期限切れでも必要なルートに `{ public: true }` を指定します。内部専用の HTTP ルートは、サーバー関数の直接呼び出しに移します。
4. 旧版の `apiPrefix`、`publicPaths`、`internalRequests` を削除します。旧設定が残っている場合は起動時にエラーになります。旧式の内部印とグローバル `$fetch` の差し替えも撤去します。
5. 認証なしで BFF を呼び、対象ルートが 401 を返すことを確認します。続けて公開ルートと下記の手動項目を確認します。

## 開発と確認

`npm ci`、`npm run prepare:types`、`npm test`、`npm run build`。 `npm run dev` で playground を起動できます。`/api/upstream` は上流を模した応答を返し、ダミーの `Authorization: Bearer demo-user` で呼べます。

変更の検証方法や互換性の報告に必要な情報は [CONTRIBUTING.md](CONTRIBUTING.md) にまとめています。

- [ ] Cookie のない新しいブラウザプロファイルで、サインインからサインアウトまで完了できる。
- [ ] サインイン済みのブラウザで通常の画面が動き、トークン更新時の API 呼び出しも通る。
- [ ] Nitro または ofetch の更新後に統合テストを再実行する。上記の固定バージョン以降の挙動は未確認。

## ライセンス

[MIT](LICENSE)
