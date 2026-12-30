import { describe, expect, it } from "vitest"
import {
  buildBySlug,
  buildPostalShards,
  makeResolver,
  parseKenAllLine,
  slugsWithoutPostal,
  type RegistryLike,
} from "./postal"

const registry: RegistryLike[] = [
  {
    slug: "osaka-city",
    lg_code: "271004",
    pref: "大阪府",
    name_ja: "大阪市",
    name_en: "Osaka City",
    status: "supported",
  },
  {
    slug: "higashiosaka-city",
    lg_code: "272272",
    pref: "大阪府",
    name_ja: "東大阪市",
    name_en: "Higashiosaka City",
    status: "supported",
  },
  {
    slug: "chiyoda-ku",
    lg_code: "131016",
    pref: "東京都",
    name_ja: "千代田区",
    name_en: "Chiyoda City",
    status: "unsupported",
  },
  {
    slug: "mutsu-city",
    lg_code: "022080",
    pref: "青森県",
    name_ja: "むつ市",
    name_en: "Mutsu City",
    status: "unsupported",
  },
  {
    slug: "higashidori-village",
    lg_code: "024244",
    pref: "青森県",
    name_ja: "東通村",
    name_en: "Higashidori Village",
    status: "unsupported",
  },
]

describe("parseKenAllLine", () => {
  it("必要な列(団体コード・7桁・都道府県・市区町村)を取り出す", () => {
    expect(
      parseKenAllLine(
        '27127,"530  ","5300001","ｵｵｻｶﾌ","ｵｵｻｶｼｷﾀｸ","ｳﾒﾀﾞ","大阪府","大阪市北区","梅田",0,0,1,0,0,0'
      )
    ).toEqual({
      code5: "27127",
      zip: "5300001",
      pref: "大阪府",
      city: "大阪市北区",
    })
  })
  it("町域名に引用符つきのカンマがあっても列がずれない", () => {
    const row = parseKenAllLine(
      '02208,"035  ","0350000","ｱｵﾓﾘｹﾝ","ﾑﾂｼ","ｲｶﾆ","青森県","むつ市","大字田名部（字町、字本町）",0,0,0,0,0,0'
    )
    expect(row?.city).toBe("むつ市")
    expect(
      parseKenAllLine(
        '02208,"035  ","0350000","ｱｵﾓﾘｹﾝ","ﾑﾂｼ","ｲｶﾆ","青森県","むつ市","川内町（a、b）",0,0,0,0,0,0'
      )?.zip
    ).toBe("0350000")
  })
  it("空行は null、形式の違う行は止める", () => {
    expect(parseKenAllLine("")).toBeNull()
    expect(() => parseKenAllLine("abc,def")).toThrow()
    expect(() =>
      parseKenAllLine(
        '2712,"530  ","530001","x","x","x","大阪府","大阪市北区","梅田"'
      )
    ).toThrow()
  })
})

describe("makeResolver", () => {
  const resolve = makeResolver(registry)
  it("団体コードの頭5桁でつなぐ(東京23区は区のまま)", () => {
    expect(
      resolve({
        code5: "13101",
        zip: "1000001",
        pref: "東京都",
        city: "千代田区",
      })?.slug
    ).toBe("chiyoda-ku")
  })
  it("政令指定都市の区は市にまとめる(東大阪市を大阪市と取り違えない)", () => {
    expect(
      resolve({
        code5: "27127",
        zip: "5300001",
        pref: "大阪府",
        city: "大阪市北区",
      })?.slug
    ).toBe("osaka-city")
  })
  it("団体コードが合っても都道府県が違えばつながない", () => {
    expect(
      resolve({
        code5: "13101",
        zip: "1000001",
        pref: "大阪府",
        city: "千代田区",
      })
    ).toBeNull()
  })
  it("同じ都道府県でも、団体コードと市区町村名が食い違えばつながない", () => {
    const row = { code5: "27227", zip: "5300001", pref: "大阪府" }
    expect(resolve({ ...row, city: "大阪市北区" })).toBeNull()
    // 名前の終わりだけが同じ別の市(大阪市の番号で東大阪市)
    expect(
      resolve({ ...row, code5: "27100", city: "東大阪市" })
    ).toBeNull()
  })
  it("行政区の番号と市の名前が食い違えばつながない", () => {
    const cities = makeResolver([
      ...registry,
      {
        ...registry[0],
        slug: "osaka-sakai-city",
        lg_code: "271403",
        pref: "大阪府",
        name_ja: "堺市",
      },
    ])
    const row = { zip: "5300001", pref: "大阪府" }
    const slug = (code5: string, city: string) =>
      cities({ ...row, code5, city })?.slug ?? null
    expect(slug("27127", "大阪市北区")).toBe("osaka-city")
    expect(slug("27146", "堺市北区")).toBe("osaka-sakai-city")
    expect(slug("27127", "堺市北区")).toBeNull()
    expect(slug("27146", "大阪市北区")).toBeNull()
    expect(slug("99999", "大阪市北区")).toBeNull()
  })
  it("郡・島の名前と字体の違いは同じ自治体とみなす", () => {
    const names = [
      ["39405", "高知県", "梼原町", "高岡郡檮原町"],
      ["13381", "東京都", "三宅村", "三宅島三宅村"],
    ] as const
    for (const [code5, pref, name_ja, city] of names) {
      const only = makeResolver([
        { ...registry[0], lg_code: `${code5}0`, pref, name_ja },
      ])
      expect(only({ code5, zip: "0000000", pref, city })?.name_ja).toBe(name_ja)
    }
  })
  it("つなげなければ null", () => {
    expect(
      resolve({
        code5: "99999",
        zip: "9999999",
        pref: "大阪府",
        city: "架空市",
      })
    ).toBeNull()
    // 区で終わらない名前は、頭が同じでも市にまとめない
    expect(
      resolve({
        code5: "99998",
        zip: "9999998",
        pref: "大阪府",
        city: "大阪市町",
      })
    ).toBeNull()
  })
})

describe("buildBySlug / buildPostalShards", () => {
  const rows = [
    { code5: "27127", zip: "5300001", pref: "大阪府", city: "大阪市北区" },
    { code5: "27127", zip: "5300001", pref: "大阪府", city: "大阪市北区" },
    { code5: "27227", zip: "5770001", pref: "大阪府", city: "東大阪市" },
    { code5: "13101", zip: "1000001", pref: "東京都", city: "千代田区" },
    { code5: "02208", zip: "0350000", pref: "青森県", city: "むつ市" },
    { code5: "02424", zip: "0350000", pref: "青森県", city: "下北郡東通村" },
    { code5: "01695", zip: "1001100", pref: "北海道", city: "色丹郡色丹村" },
  ]
  it("自治体ごとに、重複を除いて昇順。北方領土の村は除く", () => {
    expect(buildBySlug(rows, registry)).toEqual({
      "osaka-city": "5300001",
      "higashiosaka-city": "5770001",
      "chiyoda-ku": "1000001",
      "mutsu-city": "0350000",
      "higashidori-village": "0350000",
    })
  })
  it("つなげない団体コードがあれば止める", () => {
    expect(() =>
      buildBySlug(
        [
          ...rows,
          { code5: "99999", zip: "9999999", pref: "大阪府", city: "架空市" },
        ],
        registry
      )
    ).toThrow(/99999/)
  })
  it("上3桁ごとのファイル。またがる番号は2つの自治体を指す", () => {
    const shards = buildPostalShards(buildBySlug(rows, registry), registry)
    expect(shards.size).toBe(1000)
    expect(
      [...shards].filter(([, s]) => s.m.length > 0).map(([prefix]) => prefix)
    ).toEqual(["035", "100", "530", "577"])
    // 自治体の無い上3桁も、空のファイルがある
    expect(shards.get("000")).toEqual({ m: [], z: {} })
    expect(shards.get("035")).toEqual({
      m: [
        ["mutsu-city", "青森県", "むつ市", "Mutsu City", 0],
        ["higashidori-village", "青森県", "東通村", "Higashidori Village", 0],
      ],
      z: { "0000": [0, 1] },
    })
    expect(shards.get("530")?.m[0][4]).toBe(1)
  })
  it("レジストリに無い自治体があれば止める", () => {
    expect(() =>
      buildPostalShards({ "nowhere-city": "1234567" }, registry)
    ).toThrow(/nowhere-city/)
  })
  it("郵便番号の無い自治体を数える", () => {
    expect(slugsWithoutPostal({ "osaka-city": "5300001" }, registry)).toContain(
      "chiyoda-ku"
    )
  })
})
