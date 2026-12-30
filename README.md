# 🌱 もったいナビ

**「これ、どう手放す?」— ごみの捨て方と、捨てる前の選択肢をまとめて調べられる非公式ナビ**

https://mottainavi.kaztada.eco

![もったいナビ OGP](public/ogp.png)

お住まいの自治体を選んで品目名を検索すると、その自治体での分別区分・出し方に加えて、**捨てる前に検討できる選択肢**(リユース・拠点回収・寄付・買取・譲り合い)を1画面で提示します。コンセプトは「捨てる前に、ちょっとだけ立ち止まれる場所」。

## 特徴

- 🔍 **あいまい検索** — ひらがな・カタカナ・漢字・別名・英語のどれでもヒット(例:「ぎたー」「PET」「iron」)
- ♻️ **手放し導線** — 品目カテゴリに応じたリユース選択肢を、押しつけないトーンで提案
- 🗑 **正確さ優先の分別情報** — 自治体の注意文言を欠かさず表示。粗大ごみは申込先(ネット・電話)と、データにある自治体では手数料も
- 🌏 **日英切替** — UI の全文言と、品目名の一部の英訳(順次追加中)。英訳のない品目はローマ字表示でフォロー
- 📮 **郵便番号から自治体を選べる** — 7桁を入れると市区町村を案内(地図・一覧からも選べます)
- 📱 **モバイルファースト・静的サイト** — サーバもDBも使わない。品目データは静的な JSON として配信し、ブラウザで読み込んで表示

## 対応している自治体

| 自治体             | 出典(各自治体が公開しているデータ)                                                                                   | ライセンス   |
| ------------------ | -------------------------------------------------------------------------------------------------------------------- | ------------ |
| 大阪市(大阪府)     | [品目別収集区分一覧表](https://www.city.osaka.lg.jp/kankyo/page/0000201907.html)                                     | CC BY 4.0    |
| 横浜市(神奈川県)   | [ごみと資源物の出し方一覧表](https://www.city.yokohama.lg.jp/kurashi/sumai-kurashi/gomi-recycle/gomi/dashikata.html) | CC BY 4.0    |
| 東大阪市(大阪府)   | [ゴミの分別方法一覧](https://data.bodik.jp/dataset/272272_28)                                                        | CC BY 4.0    |
| 枚方市(大阪府)     | [ごみの分別一覧表50音順オープンデータ](https://www.city.hirakata.osaka.jp/0000024067.html)                           | CC BY 2.1 JP |
| 河内長野市(大阪府) | [家庭用ごみの分別辞典](https://www.city.kawachinagano.lg.jp/soshiki/15/1796.html)                                    | CC BY 4.0    |
| 平塚市(神奈川県)   | [ごみの分別方法一覧](https://www.city.hiratsuka.kanagawa.jp/keikaku/page81_00019.html)                               | CC BY 4.0    |
| 鹿児島市(鹿児島県) | [ごみの分別一覧](https://data.bodik.jp/dataset/462012_gomibunbetsu)                                                  | CC BY 4.0    |
| 沖縄市(沖縄県)     | [ごみの分別方法一覧](https://data.bodik.jp/dataset/472115_separate_garbage_20241201)                                 | CC BY 4.0    |
| 須賀川市(福島県)   | [ゴミの分別方法一覧](https://www.city.sukagawa.fukushima.jp/shisei/gaiyo/opendata/1004902/8865.html)                 | CC BY 4.0    |
| 長浜市(滋賀県)     | [ごみ分別表](https://data.bodik.jp/dataset/252034_garbage_separation)                                                | CC BY 4.0    |
| 福岡市(福岡県)     | [ごみの分け方（品目）検索](https://data.bodik.jp/dataset/401307_disposing-method)                                    | CC BY 4.0    |
| 舞鶴市(京都府)     | [ゴミの分別方法一覧](https://data.bodik.jp/dataset/262021_garbage_separation)                                        | CC BY 4.0    |
| 金沢市(石川県)     | [金沢市 ごみ分別辞典](https://catalog-data.city.kanazawa.ishikawa.jp/dataset/172014-gomibunbetsujiten)               | CC BY        |
| 山鹿市(熊本県)     | [家庭ごみ分別一覧](https://data.bodik.jp/dataset/432083_bunbetsu)                                                    | CC BY 4.0    |
| 世田谷区(東京都)   | [ごみ分別一覧(自治体標準オープンデータセット)](https://www.city.setagaya.lg.jp/opendata/22308.html)                  | CC BY 4.0    |
| 防府市(山口県)     | [【防府市】ゴミの分別方法一覧](https://yamaguchi-opendata.jp/ckan/dataset/352063-garbage_separation)                 | PDL1.0       |
| 周南市(山口県)     | [【周南市】ゴミの分別方法一覧](https://yamaguchi-opendata.jp/ckan/dataset/352152_garbage_separation)                 | PDL1.0       |
| 奥州市(岩手県)     | [ゴミの分別方法一覧](https://www.city.oshu.iwate.jp/opendata/8/16379.html)                                           | CC BY 4.0    |
| 小金井市(東京都)   | [ゴミの分別方法一覧](https://catalog.data.metro.tokyo.lg.jp/dataset/t132101d0000000038)                              | CC BY 4.0    |
| 新潟市(新潟県)     | [ごみ分別表](https://www.city.niigata.lg.jp/shisei/seisaku/it/open-data/opendata-tetsuduki/od-gomibunbetsuhyou.html) | CC BY 2.1 JP |
| 八王子市(東京都)   | [ゴミの分別方法一覧](https://www.city.hachioji.tokyo.jp/contents/open/002/p005873.html)                              | CC BY 4.0    |
| 鳥取市(鳥取県)     | [鳥取市ごみの分別方法一覧](https://odp-pref-tottori.tori-info.co.jp/dataset/1891.html)                               | CC BY 4.0    |
| 一宮市(愛知県)     | [資源とごみの分別に関するデータ](https://www.city.ichinomiya.aichi.jp/kankyou/haikibutsutaisaku/1043987/1043988/1000388/1060886.html) | CC BY 4.0    |
| 広島市(広島県)     | [広島市_家庭ごみ分別50音事典](https://hiroshima-opendata.dataeye.jp/datasets/1338)                                   | PDL1.0       |
| 中野区(東京都)     | [ごみ分別一覧](https://catalog.data.metro.tokyo.lg.jp/dataset/t131148d0000000139)                                    | CC BY 4.0    |
| いわき市(福島県)   | [ごみの分別](https://www.city.iwaki.lg.jp/www/contents/1001000001837/index.html)                                     | CC BY 2.1 JP |
| 福井市(福井県)     | [ごみ分別一覧](https://www.pref.fukui.lg.jp/doc/dx-suishin/list_ct_gomibunbetu.html)(福井・美山地域)                  | CC BY 4.0    |
| 宇部市(山口県)     | [【宇部市】ごみ収集](https://yamaguchi-opendata.jp/ckan/dataset/352021_garbage_collection)                             | PDL1.0       |
| 稲沢市(愛知県)     | [ゴミの分別方法一覧](https://www.city.inazawa.aichi.jp/0000003563.html)                                               | CC BY 4.0    |
| 座間市(神奈川県)   | [ごみ分別リスト](https://www.city.zama.kanagawa.jp/opendata/opendata/kenkyo/1005833.html)                             | CC BY 4.0    |
| 高松市(香川県)     | [ごみ分別一覧](https://opendata.smartcity-takamatsu.jp/ckan/dataset/garbage_separation_list)                          | CC BY 4.0    |
| 鯖江市(福井県)     | [ごみ分別一覧](https://www.pref.fukui.lg.jp/doc/dx-suishin/list_ct_gomibunbetu.html)                                  | CC BY 4.0    |
| 越前市(福井県)     | [ごみ分別一覧](https://www.pref.fukui.lg.jp/doc/dx-suishin/list_ct_gomibunbetu.html)                                  | CC BY 4.0    |
| 池田町(福井県)     | [ごみ分別一覧](https://www.pref.fukui.lg.jp/doc/dx-suishin/list_ct_gomibunbetu.html)                                  | CC BY 4.0    |
| 名取市(宮城県)     | [【名取市】ゴミの分別方法一覧](https://miyagi.dataeye.jp/datasets/710)                                                | CC BY 4.0    |
| 白山市(石川県)     | [白山市 ゴミの分別方法一覧](https://catalog-data.city.kanazawa.ishikawa.jp/dataset/172103_garbage_separation)          | CC BY        |
| 東大和市(東京都)   | [ゴミの分別方法](https://catalog.data.metro.tokyo.lg.jp/dataset/t132209d0000000013)                                    | CC BY 4.0    |
| 入間市(埼玉県)     | [【入間市】ごみの分別辞典](https://opendata.pref.saitama.lg.jp/datasets/1265)                                          | PDL1.0       |
| 南部町(鳥取県)     | [南部町ゴミの分別方法一覧](https://odp-pref-tottori.tori-info.co.jp/dataset/1874.html)                                 | CC BY 2.1 JP |
| 五泉市(新潟県)     | [ゴミの分別方法一覧](https://www.city.gosen.lg.jp/organization/3/opendata/10588.html)                                  | CC BY 4.0    |
| 蟹江町(愛知県)     | [ごみの出し方一覧](https://www.town.kanie.aichi.jp/soshiki/2/opendata.html)                                            | CC BY 4.0    |
| 小松島市(徳島県)   | [小松島市ゴミの分別方法一覧](https://opendata.pref.tokushima.lg.jp/dataset/5149.html)                                 | CC BY        |
| 高浜町(福井県)     | [ごみ分別一覧](https://www.pref.fukui.lg.jp/doc/dx-suishin/list_ct_gomibunbetu.html)                                  | CC BY 4.0    |
| 富良野市(北海道)   | [ごみ分別辞典【富良野市】](https://www.harp.lg.jp/opendata/dataset/2228.html)                                         | CC BY 4.0    |
| 津幡町(石川県)     | [ごみ分別辞典](https://www.town.tsubata.lg.jp/page/1773.html)                                                         | CC BY 4.0    |
| 国立市(東京都)     | [ごみの分類一覧](https://catalog.data.metro.tokyo.lg.jp/dataset/t132152d0000000011)                                    | CC BY 4.0    |
| 恵庭市(北海道)     | [ごみ分別辞典【恵庭市】](https://www.harp.lg.jp/opendata/dataset/1974.html)                                            | CC BY 4.0    |
| 下松市(山口県)     | [【下松市】ゴミの分別方法一覧](https://yamaguchi-opendata.jp/ckan/dataset/352071_garbage_separation)                  | PDL1.0       |
| 富山市(富山県)     | [ごみ分別辞典](https://www.city.toyama.lg.jp/kurashi/gomi/1010228/1010229/index.html) | 表記なし(参照。品目名と区分のみ) |
| 秋田市(秋田県)     | [品目ごとのごみ分別一覧50音順](https://www.city.akita.lg.jp/kurashi/recycle/1006071/1006255.html) | 表記なし(参照。品目名と区分のみ) |
| 宝塚市(兵庫県)     | [ごみの分別検索](https://www.city.takarazuka.hyogo.jp/cleancenter/household_garbage/1061777.html) | 表記なし(参照。品目名と区分のみ) |
| ひたちなか市(茨城県) | [家庭ごみ分別辞典](https://www.city.hitachinaka.lg.jp/kurashi/gomi/search/bunbetsu.html) | 表記なし(参照。品目名と区分のみ) |
| 太子町(大阪府)     | [品目別ごみ分別表](https://www.town.taishi.osaka.jp/kurashi/gomi_kankyo/gomi_shinyosyusyu/3375.html) | 表記なし(参照。品目名と区分のみ) |
| ふじみ野市(埼玉県) | [ごみ分別辞典(オープンデータ)](https://www.city.fujimino.saitama.jp/soshikiichiran/joho_tokeika/digital/opendata/10554.html) | ふじみ野市オープンデータ利用規約(CC BY 4.0 互換) |
| 周防大島町(山口県) | [【周防大島町】ゴミの分別方法一覧](https://yamaguchi-opendata.jp/ckan/dataset/gomibunbetsu) | やまぐちオープンデータカタログ利用規約 |
| 長門市(山口県)     | [ごみの分け方・出し方(冊子)](https://yamaguchi-opendata.jp/ckan/dataset/seikatsu1) | CC BY |
| 加賀市(石川県)     | [ごみ分別一覧](https://ckan.opendata.pref.ishikawa.lg.jp/dataset/172065_gomibunbetu) | CC BY |
| 真庭市(岡山県)     | [ごみの分別一覧(50音順)](https://www.city.maniwa.lg.jp/soshiki/14/1801.html) | CC BY |
| 山陽小野田市(山口県) | [【山陽小野田市】ゴミの分別方法一覧](https://yamaguchi-opendata.jp/ckan/dataset/352161_howtotrush) | CC BY |
| 平生町(山口県)     | [【平生町】ゴミの分別方法一覧](https://yamaguchi-opendata.jp/ckan/dataset/353442_garbage_separation) | CC BY |
| 野田市(千葉県)     | [ごみ分別一覧](https://www.city.noda.chiba.jp/kurashi/kankyo/gomi/1000606.html) | 表記なし(参照。品目名と区分のみ) |
| 西尾市(愛知県)     | [50音順別家庭ごみの分け方・出し方](https://www.city.nishio.aichi.jp/kurashi/gomi/1001393/1001864.html) | 表記なし(参照。品目名と区分のみ) |

品目データを二次利用できるライセンスで公開している自治体から、順に追加しています。利用条件の表記が無い自治体(サイトポリシーに転載の禁止の記載が無いもの)は、市の案内を参照して品目名と区分だけを載せ、注意書きはもったいナビが自分の言葉で書いています(削除・訂正の依頼があればすぐに対応します)。まだ対応していない自治体を選ぶと、その自治体の公式サイトへの案内を表示します。

## 技術スタック

- Next.js 15 (App Router) + TypeScript / Tailwind CSS v4
- 検索: Fuse.js(クライアントサイド・軽量インデックスを遅延ロード)
- データ検証: zod(パイプラインとアプリで共用)
- データパイプライン: TypeScript + cheerio + exceljs + kuromoji(`scripts/build-data.ts`、自治体ごとのアダプタは `scripts/adapters/`)
- ホスティング: Vercel

## 公開構成

- 本番: https://mottainavi.kaztada.eco(Vercel / プロジェクト名 tebanashi-navi)
- DNS: kaztada.eco のネームサーバーは Cloudflare。サブドメイン mottainavi は CNAME で Vercel を指す(Cloudflare のプロキシは使わない「DNS only」)。kaztada.eco 本体(個人サイト)は別のサーバーで、もったいナビとは独立している
- アプリはサーバー処理なし(SSG + 静的 JSON)。ただし next.config.ts の redirects / rewrites / headers は Next.js のサーバー(Vercel や `next start`)で動くもので、静的ファイルだけを別のホストで配信するなら同じ設定をそのホストで用意する必要がある。Vercel Analytics は Vercel を前提にしている
- デプロイ: PR を main にマージすると Vercel が本番を自動更新する。PR のブランチへの push ごとにプレビューができる
- データの更新確認: GitHub Actions(週1回)

## 開発

```bash
npm install
npm run dev          # 開発サーバ
npm run build-data -- --municipality osaka-city   # 自治体の品目データ生成(キャッシュ優先。--refresh で再取得)
npm run build-data -- --all   # 対応しているすべての自治体の品目データを生成
npm run check-data   # 生成したデータの検査(再現性・版番号・変わる品目の一覧)
npm run build-registry   # 全国の自治体レジストリを総務省コードから再生成(通常は不要)
npm test             # Vitest(パース・検索正規化のユニットテスト)
npm run build        # 本番ビルド
```

- 配信用の `public/data/` は `npm run build` の prebuild で自動生成される
- 変更はプルリクエストで行う。CI(GitHub Actions)が lint・テスト・データの検査・ビルドを実行し、main へのマージで Vercel が自動デプロイする
- データの更新は、週1回の GitHub Actions(`.github/workflows/update-data.yml`)が各自治体の公開データを確かめ、更新があればプルリクエストか Issue を作る
- 設計書は `docs/`(要件・データ構造・画面・技術選定・ロードマップ)

## データ出典

品目データは、上の表の各自治体が公開しているデータを加工して作成しています。自治体ごとの出典の表記(各自治体の利用規約に沿った書き方)は、サイトの各品目ページと、自治体ごとの「このサイトについて」ページに表示しています。

自治体を選ぶ画面の地図は、「[国土数値情報(行政区域データ)](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2021.html)」(国土交通省、2021年版)を加工して作成しています。利用条件は[国土数値情報の利用規約](https://nlftp.mlit.go.jp/ksj/other/agreement.html)(出典の記載と、加工した旨の記載)に従います。境界を軽くしたデータは、スマートニュース メディア研究所の [japan-topography](https://github.com/smartnews-smri/japan-topography)(2021年9月28日取得の国土数値情報を加工したもの)を使っています。

自治体を選ぶ画面の郵便番号の対応は、日本郵便「[郵便番号データ](https://www.post.japanpost.jp/service/search/zipcode/download/utf-zip.html)」(住所の郵便番号、UTF-8形式)を加工して作成しています。郵便番号データについて、日本郵便は著作権を主張しないとしています。

- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)
- [CC BY 2.1 JP](https://creativecommons.org/licenses/by/2.1/jp/)

**本サイトは各自治体の公式サービスではありません。** 分別ルールは変わることがあります。最新・正確な情報は、必ず各自治体の公式サイトでご確認ください。

## ライセンス

- コード: [MIT](LICENSE)
- 品目データ: 各自治体のライセンス(上の表)に従います

## 作者

Kaz Tada — [kaztada.eco](https://kaztada.eco) / #ちるエコ日和

誤りの報告・提案は [Issues](https://github.com/kaztada/mottainavi/issues) へどうぞ。
