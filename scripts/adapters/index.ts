import type { MunicipalityAdapter } from "../core/types"
import { fukuokaCityAdapter } from "./fukuoka-city"
import { higashiosakaCityAdapter } from "./higashiosaka-city"
import { hirakataCityAdapter } from "./hirakata-city"
import { hiratsukaCityAdapter } from "./hiratsuka-city"
import { kagoshimaCityAdapter } from "./kagoshima-city"
import { kanazawaCityAdapter } from "./kanazawa-city"
import { kawachinaganoCityAdapter } from "./kawachinagano-city"
import { koganeiCityAdapter } from "./koganei-city"
import { hofuCityAdapter } from "./hofu-city"
import { maizuruCityAdapter } from "./maizuru-city"
import { nagahamaCityAdapter } from "./nagahama-city"
import { okinawaCityAdapter } from "./okinawa-city"
import { osakaCityAdapter } from "./osaka-city"
import { oshuCityAdapter } from "./oshu-city"
import { setagayaKuAdapter } from "./setagaya-ku"
import { shunanCityAdapter } from "./shunan-city"
import { sukagawaCityAdapter } from "./sukagawa-city"
import { yamagaCityAdapter } from "./yamaga-city"
import { yokohamaCityAdapter } from "./yokohama-city"
import { niigataCityAdapter } from "./niigata-city"
import { hachiojiCityAdapter } from "./hachioji-city"
import { tottoriCityAdapter } from "./tottori-city"
import { ichinomiyaCityAdapter } from "./ichinomiya-city"
import { hiroshimaCityAdapter } from "./hiroshima-city"
import { nakanoKuAdapter } from "./nakano-ku"
import { iwakiCityAdapter } from "./iwaki-city"
import { takamatsuCityAdapter } from "./takamatsu-city"
import { fukuiCityAdapter } from "./fukui-city"
import { ubeCityAdapter } from "./ube-city"
import { zamaCityAdapter } from "./zama-city"
import { inazawaCityAdapter } from "./inazawa-city"
import { sabaeCityAdapter } from "./sabae-city"
import { echizenCityAdapter } from "./echizen-city"
import { fukuiIkedaTownAdapter } from "./fukui-ikeda-town"
import { natoriCityAdapter } from "./natori-city"
import { hakusanCityAdapter } from "./hakusan-city"
import { higashiyamatoCityAdapter } from "./higashiyamato-city"
import { irumaCityAdapter } from "./iruma-city"
import { tottoriNanbuTownAdapter } from "./tottori-nanbu-town"
import { gosenCityAdapter } from "./gosen-city"
import { kanieTownAdapter } from "./kanie-town"
import { komatsushimaCityAdapter } from "./komatsushima-city"
import { takahamaTownAdapter } from "./takahama-town"
import { furanoCityAdapter } from "./furano-city"
import { tsubataTownAdapter } from "./tsubata-town"
import { kunitachiCityAdapter } from "./kunitachi-city"
import { eniwaCityAdapter } from "./eniwa-city"
import { kudamatsuCityAdapter } from "./kudamatsu-city"
import { toyamaCityAdapter } from "./toyama-city"
import { akitaCityAdapter } from "./akita-city"
import { takarazukaCityAdapter } from "./takarazuka-city"
import { hitachinakaCityAdapter } from "./hitachinaka-city"
import { osakaTaishiTownAdapter } from "./osaka-taishi-town"
import { fujiminoCityAdapter } from "./fujimino-city"
import { suooshimaTownAdapter } from "./suooshima-town"
import { nagatoCityAdapter } from "./nagato-city"
import { kagaCityAdapter } from "./kaga-city"
import { maniwaCityAdapter } from "./maniwa-city"
import { sanyoonodaCityAdapter } from "./sanyoonoda-city"
import { hiraoTownAdapter } from "./hirao-town"
import { nodaCityAdapter } from "./noda-city"
import { nishioCityAdapter } from "./nishio-city"

/** 登録済みアダプタ。自治体を追加するときはここに1行足す */
export const ADAPTERS: Record<string, MunicipalityAdapter> = {
  [osakaCityAdapter.slug]: osakaCityAdapter,
  [yokohamaCityAdapter.slug]: yokohamaCityAdapter,
  [higashiosakaCityAdapter.slug]: higashiosakaCityAdapter,
  [hirakataCityAdapter.slug]: hirakataCityAdapter,
  [kawachinaganoCityAdapter.slug]: kawachinaganoCityAdapter,
  [hiratsukaCityAdapter.slug]: hiratsukaCityAdapter,
  [kagoshimaCityAdapter.slug]: kagoshimaCityAdapter,
  [okinawaCityAdapter.slug]: okinawaCityAdapter,
  [sukagawaCityAdapter.slug]: sukagawaCityAdapter,
  [nagahamaCityAdapter.slug]: nagahamaCityAdapter,
  [fukuokaCityAdapter.slug]: fukuokaCityAdapter,
  [maizuruCityAdapter.slug]: maizuruCityAdapter,
  [kanazawaCityAdapter.slug]: kanazawaCityAdapter,
  [yamagaCityAdapter.slug]: yamagaCityAdapter,
  [setagayaKuAdapter.slug]: setagayaKuAdapter,
  [hofuCityAdapter.slug]: hofuCityAdapter,
  [shunanCityAdapter.slug]: shunanCityAdapter,
  [oshuCityAdapter.slug]: oshuCityAdapter,
  [koganeiCityAdapter.slug]: koganeiCityAdapter,
  [niigataCityAdapter.slug]: niigataCityAdapter,
  [hachiojiCityAdapter.slug]: hachiojiCityAdapter,
  [tottoriCityAdapter.slug]: tottoriCityAdapter,
  [ichinomiyaCityAdapter.slug]: ichinomiyaCityAdapter,
  [hiroshimaCityAdapter.slug]: hiroshimaCityAdapter,
  [nakanoKuAdapter.slug]: nakanoKuAdapter,
  [iwakiCityAdapter.slug]: iwakiCityAdapter,
  [takamatsuCityAdapter.slug]: takamatsuCityAdapter,
  [fukuiCityAdapter.slug]: fukuiCityAdapter,
  [ubeCityAdapter.slug]: ubeCityAdapter,
  [zamaCityAdapter.slug]: zamaCityAdapter,
  [inazawaCityAdapter.slug]: inazawaCityAdapter,
  [sabaeCityAdapter.slug]: sabaeCityAdapter,
  [echizenCityAdapter.slug]: echizenCityAdapter,
  [fukuiIkedaTownAdapter.slug]: fukuiIkedaTownAdapter,
  [natoriCityAdapter.slug]: natoriCityAdapter,
  [hakusanCityAdapter.slug]: hakusanCityAdapter,
  [higashiyamatoCityAdapter.slug]: higashiyamatoCityAdapter,
  [irumaCityAdapter.slug]: irumaCityAdapter,
  [tottoriNanbuTownAdapter.slug]: tottoriNanbuTownAdapter,
  [gosenCityAdapter.slug]: gosenCityAdapter,
  [kanieTownAdapter.slug]: kanieTownAdapter,
  [komatsushimaCityAdapter.slug]: komatsushimaCityAdapter,
  [takahamaTownAdapter.slug]: takahamaTownAdapter,
  [furanoCityAdapter.slug]: furanoCityAdapter,
  [tsubataTownAdapter.slug]: tsubataTownAdapter,
  [kunitachiCityAdapter.slug]: kunitachiCityAdapter,
  [eniwaCityAdapter.slug]: eniwaCityAdapter,
  [kudamatsuCityAdapter.slug]: kudamatsuCityAdapter,
  [toyamaCityAdapter.slug]: toyamaCityAdapter,
  [akitaCityAdapter.slug]: akitaCityAdapter,
  [takarazukaCityAdapter.slug]: takarazukaCityAdapter,
  [hitachinakaCityAdapter.slug]: hitachinakaCityAdapter,
  [osakaTaishiTownAdapter.slug]: osakaTaishiTownAdapter,
  [fujiminoCityAdapter.slug]: fujiminoCityAdapter,
  [suooshimaTownAdapter.slug]: suooshimaTownAdapter,
  [nagatoCityAdapter.slug]: nagatoCityAdapter,
  [kagaCityAdapter.slug]: kagaCityAdapter,
  [maniwaCityAdapter.slug]: maniwaCityAdapter,
  [sanyoonodaCityAdapter.slug]: sanyoonodaCityAdapter,
  [hiraoTownAdapter.slug]: hiraoTownAdapter,
  [nodaCityAdapter.slug]: nodaCityAdapter,
  [nishioCityAdapter.slug]: nishioCityAdapter,
}
