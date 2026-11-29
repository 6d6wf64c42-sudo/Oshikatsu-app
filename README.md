# 推し帳

スマホの中だけで完結する、推し活の記録アプリです。アカウントもサーバーもありません。推しのプロフィール、グッズの購入、月ごとの支出を、この端末に保存します。

## できること

- 推しの登録と編集（名前、画像、色、ショップリンク）
- 写真つきの購入記録（アルバムまたは撮影、最大3枚）
- 月ごとの支出（合計、件数、推し別の横棒、日付ごとの一覧）
- グッズ詳細の「再購入する」（購入ページ、無ければショップリンクをブラウザで開く）
- 写真を含む ZIP バックアップの書き出しと、上書き確認つきの復元
- 支出 CSV の書き出し

写真は保存前に長辺 1280px 以内へ縮小し、JPEG に圧縮します。金額は「その買い物で支払った合計」です。個数は記録用で、支出合計には掛けません。

## 必要なもの

- Node.js 20 以上
- npm
- 実機で試す場合は、Expo SDK 58 に対応した Expo Go。古い Expo Go では開けないので、ストアのアプリを更新してください。

## セットアップ

```bash
npm install
```

## 起動

```bash
npx expo start
```

### Expo Go

ターミナルの QR コードを、iPhone ならカメラ、Android なら Expo Go で読みます。同じ Wi-Fi に接続してください。つながらないときは `npx expo start --tunnel` を使います。

### Web プレビュー

実機が無いときはブラウザで確認できます。

```bash
npx expo start --web
```

画面は幅 480px のカラムに収まります。広いブラウザでは左右に余白が出ます。Web では撮影ボタンは出ません。アルバム（ファイル選択）は使えます。

Web では `expo-file-system` が使えないため、写真は IndexedDB に保存します。iOS と Android ではアプリのドキュメントディレクトリ（`images/`）にコピーします。データベースはどちらも `expo-sqlite` です。Web の SQLite は WebAssembly と `SharedArrayBuffer` を使うので、開発サーバーは `Cross-Origin-Opener-Policy` と `Cross-Origin-Embedder-Policy` を付けています（`metro.config.js`）。

### 開発ビルド

Expo Go に入っていないネイティブ機能を足したあとは、開発ビルドが必要です。

```bash
npx expo run:ios
npx expo run:android
```

iOS は macOS と Xcode、Android は Android Studio が必要です。クラウドの EAS Build を使う場合は Expo アカウントで `npx eas-cli@latest build` を実行します。このリポジトリには署名用の資格情報を置いていません。

## テストと型チェック

```bash
npm test
npm run typecheck
```

`npm test` は月次集計、推し別内訳、バックアップ ZIP の往復、CSV を Node 上で検証します。

## データの置き場所

| 内容 | iOS / Android | Web プレビュー |
| --- | --- | --- |
| 推し・購入・設定 | `oshikatsu.db`（expo-sqlite） | 同左（ブラウザ内） |
| 写真 | ドキュメントディレクトリの `images/` | IndexedDB |

バックアップ ZIP の中身は次のとおりです。

```text
data.json
images/oshi/...
images/purchase/...
```

復元は確認のあと、現在の推し・購入記録・写真をすべて置き換えます。

## 画面

下のタブは ホーム / 推し / グッズ / 支出 / 設定 です。右下の「記録」から購入を追加します。
