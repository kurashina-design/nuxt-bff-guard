# Nuxt Safe BFF

Nuxt のサーバー API は、設定した公開パス以外で利用者の確認を要求します。Cookie を使う更新リクエストには、公開パスを含めて同一オリジンの確認を適用します。

## 導入

検証環境は Node.js 24、Nuxt 4.7.0、Nitro 2.14.0、h3 1.15.11、ofetch 1.5.1 です。Node.js のサーバー向けです。

このリポジトリで `npm ci`、`npm run build`、`npm pack` を実行し、利用側のディレクトリで生成された tarball を `npm install /path/to/nuxt-safe-bff-0.1.0.tgz` で追加します。

```ts
export default defineNuxtConfig({
  modules: ['nuxt-safe-bff'],
  bffGuard: {
    verifyUser: './server/auth/verify-user.ts',
    publicPaths: ['/api/health', '/api/__session'],
  },
})
```

| 設定 | 既定値 | 動作 |
| --- | --- | --- |
| `apiPrefix` | `'/api'` | 接頭辞そのものと配下を保護します。Nitro の `apiBaseURL` を変える場合は合わせてください。 |
| `publicPaths` | `[]` | パスそのものと配下で利用者確認を省きます。 |
| `writeMethods` | `['POST', 'PUT', 'PATCH', 'DELETE']` | 同一オリジン確認を行うメソッドです。GET では状態を変更しないでください。 |
| `verifyUser` | 未設定 | 検証関数を default export するサーバーファイルです。プロジェクトルートからの相対パス、または絶対パスを指定します。 |
| `internalRequests.enabled` | `false` | プロセス内の自己呼び出しに印を付けます。 |
| `internalRequests.headerName` | `'x-internal-request'` | 印専用の `X-` ヘッダーです。 |
| `internalRequests.internalOnlyPaths` | `[]` | 有効時、印のないリクエストにはパスそのものと配下を 404 にします。 |
| `internalRequests.markFetch` | `'explicit'` | `internalFetch` で明示します。`'auto'` ではサーバーのグローバル `$fetch` でも付与します。 |

パス指定には末尾のスラッシュを省いたリテラルのパスを使い、アプリの `app.baseURL` は含めません。公開例外は小文字の正規パスに適用します。エンコード、ドット区間、大小文字、連続スラッシュなどで解釈が変わるパスには公開例外を適用しません。内部専用パスは複数の解釈のどれかが一致すれば 404 になります。内部専用と公開の両方に該当する場合は内部専用を優先します。

## verifyUser を実装する

Auth0、Supabase、Keycloak、Firebase、独自認証など、利用中の認証基盤に合わせて `verifyUser` を実装します。アプリがすでに持っているサーバー側のセッション検証やトークン検証をこの関数から呼び出します。認証基盤の SDK や設定は利用側のアプリが管理します。

関数は `H3Event` を受け取り、利用者の認証に成功したら `{ viaBearer: boolean }` を返します。本人の Bearer を実際に検証した場合だけ `true` を返してください。認証できなければ 401、認証済みの利用者を拒否するときは 403 を投げます。ガードは検証エラーの詳細を伏せ、403 以外の失敗を 401 として返します。本番では未設定のままビルド・起動できません。開発では未設定の保護対象に 401 を返します。

### Firebase Admin を使う場合の例

以下は Firebase Admin を既に使っているアプリでの例です。初期化済みの Auth インスタンスはアプリ側の構成に合わせます。

```ts
// server/auth/verify-user.ts
import { createError, getCookie, getRequestHeader } from 'h3'
import type { VerifyUser } from 'nuxt-safe-bff'
import { auth } from './firebase-admin'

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
  } catch {
    throw createError({ statusCode: 401 })
  }

  return { viaBearer: Boolean(bearer) }
}) satisfies VerifyUser
```

アプリ全体の利用資格をクレームで判定している場合は、検証済みの結果を使って、この関数内で従来の 403 判定を行えます。個別のデータや操作に関する認可は各ルートで行います。

## ルートを追加するとき

- 画面から呼ぶ API は既定で保護されます。
- サインイン前の入口、生存確認、セッション Cookie を発行・削除するルートは、必要なパスだけ `publicPaths` に登録します。公開ルート自身で必要なトークン検証を行い、未認証の呼び出しに機密データを返さないようにします。
- サーバー内でだけ使うルートは `internalOnlyPaths` に登録します。
- 認証フック、サインアウト処理、トークン更新処理の `$fetch`、`useFetch`、API クライアント呼び出しを辿り、Cookie が未発行・削除済み・期限切れでも必要な API を洗い出します。開発時に保護対象へ Cookie も Bearer も届かなかった場合、ログにパスとメソッドを出します。拒否ログはパス、メソッド、ステータスコードを記録します。クエリ文字列やヘッダー値の記録は行いません。URL パス自体にも認証情報を載せないでください。

## 内部呼び出し

```ts
// nuxt.config.ts の bffGuard 内
internalRequests: {
  enabled: true,
  internalOnlyPaths: ['/api/internal'],
  markFetch: 'explicit',
}
```

```ts
// Nitro サーバー側
export default defineEventHandler(() => internalFetch('/api/internal/cache'))
```

印は起動ごとに生成され、メモリに保持されます。ローカルの `/` 始まりの文字列を使います。印が付くのは ofetch の URL 解決後もプロセス内に届くリクエストだけです。ガードは検証結果を `event.context.bffGuard.internal` に保存し、印を受信ヘッダーから削除します。カスタム `onRequest` が ofetch の既定フックを上書きする場合、印の付与は無効になります。

`auto` で SSR ページが `$fetch('/api/...')` を使うと、訪問者の認証を省いて内部 API を呼べます。公開ページの SSR にそのレスポンスを出すと、訪問者にもデータが届きます。公開ルートや SSR ページから、利用者が指定した URL で内部呼び出しを行わないでください。`event.$fetch` や `useRequestFetch` は別の参照を使います。内部呼び出しを行う箇所を明示するには `explicit` を使います。

## 同一オリジンと実行順序

`Sec-Fetch-Site` があれば `same-origin` と `none` を許可します。無ければ `Origin` をリクエストのプロトコル・ホスト・ポートと照合します。信頼できるリバースプロキシが `X-Forwarded-Host` と `X-Forwarded-Proto` を設定する構成を想定しています。公開入口ではクライアント由来の転送ヘッダーを上書きしてください。本人の検証済み Bearer は同一オリジン確認の対象外です。公開更新ルートでは利用者検証を省くため、同一オリジン確認を適用します。

Nitro 2.14.0 では自動検出されたミドルウェアが `addServerHandler` 登録より先に配置されます。ガードは起動時に登録済みの h3 レイヤーを先頭に移します。レイヤーを特定できなければ起動時エラーになります。Nitro の `request` フックは h3 スタックより先に動くため、そこでヘッダーの転送や上流 API 呼び出しを行わないでください。CDN や Nitro の外で応答を返す構成では、入口側にも対応する制御が必要です。

実サーバーで観測した値は以下のとおりです。ガードは受信した URL、h3 のパス、`getRequestURL()` のパスを使います。判定での正規化はルートに渡す URL を書き換えません。

| 受信パス | h3 の `event.path` | `getRequestURL().pathname` |
| --- | --- | --- |
| `/probe//case/` | `/probe//case/` | `/probe//case/` |
| `/probe/%2e%2E/Q` | `/probe/../Q` | `/Q` |
| `/probe/%2fQ` | `/probe/%2FQ` | `/probe/%2fQ` |
| `/probe/%41` | `/probe/A` | `/probe/%41` |

## 既存の BFF ガードからの置き換え

1. 現在の本人確認処理を `verifyUser` に切り出し、Cookie の名前、トークンの検証条件、アプリ利用資格の 403 判定を移します。
2. 認証フローから公開パスを洗い出します。内部専用リストを移し、サーバー内の自己呼び出しを `internalFetch` に変更するか、既存のグローバル `$fetch` 呼び出しを使う箇所を確認して `auto` を選びます。
3. 既存のミドルウェアから入口の検証処理を除き、上流への認証情報付与と転送処理を残します。従来の `$fetch` 差し替えと旧式の内部印生成を撤去します。転送用ヘッダーの除外リストにも印のヘッダー名を残せます。
4. 依存を固定した環境で統合テストと下記の手動確認を行います。

## 開発と確認

`npm ci`、`npm run prepare:types`、`npm test`、`npm run build`。 `npm run dev` で playground を起動できます。`/api/upstream` は上流を模した応答を返し、ダミーの `Authorization: Bearer demo-user` で呼べます。

変更の検証方法や互換性の報告に必要な情報は [CONTRIBUTING.md](CONTRIBUTING.md) にまとめています。

- [ ] Cookie のない新しいブラウザプロファイルで、サインインからサインアウトまで完了できる。
- [ ] サインイン済みのブラウザで通常の画面が動き、トークン更新時の API 呼び出しも通る。
- [ ] Nitro または ofetch の更新後に統合テストを再実行する。上記の固定バージョン以降の挙動は未確認。
