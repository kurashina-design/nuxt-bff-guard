# 開発に参加する

Nuxt Safe BFF は、Nuxt のサーバー API に、既存の利用者検証を一か所で適用するモジュールです。認証基盤ごとの連携は `verifyUser` の実装例として歓迎します。例では、既存のセッションや Bearer の検証をどこで呼ぶかと、`viaBearer` を返す条件が分かるようにしてください。

## ローカルで検証する

```sh
npm ci
npm run prepare:types
npx tsc --noEmit
npm test
npm run build
BFF_TEST_DIST=1 npm test
```

統合テストはローカル HTTP サーバーを起動します。ルート判定、ミドルウェアの順番、内部印、同一オリジンの扱いを変える場合は、実際の HTTP 応答を確認するテストを追加または更新してください。Nuxt、Nitro、h3、ofetch の対応範囲を広げる場合は、検証したバージョンの組み合わせを変更内容に添えてください。

## 問題を報告する

Node.js と各依存のバージョン、関連する `bffGuard` 設定、期待したステータスと実際のステータスを添えてください。再現にはダミーの Cookie やトークンを使い、実際の認証情報や利用者データは含めないでください。
