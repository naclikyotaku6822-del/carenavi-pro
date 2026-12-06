// =========================================================================
// ケアナビ Pro 共通設定ファイル (config.js)
// ※ 大分類バケット別クラウド保存・長崎市地域包括自動判定・全サービス定義 完全版
// =========================================================================
window.CARENAVI_CONFIG = {
  // ▼ 現在運用中の Google Apps Script ウェブアプリURL（/exec）を設定してください
  GAS_API_URL: "https://script.google.com/macros/s/AKfycbx_YOUR_DEPLOYED_WEB_APP_ID/exec",

  // ローカルストレージキー（旧互換＋バケット別）
  STORAGE_KEY: "carenavi_facilities_v2",
  LEGACY_STORAGE_KEY: "carenavi_facilities_v1",

  // 大分類バケット一覧（GAS側のシート名 DB_<bucket> と連動）
  BUCKETS: [
    "kyotaku",
    "shisetsu",
    "iryo_byoin",
    "fukushi_yougu",
    "sonota"
  ],

  // 長崎市 地域包括支援センター（主担当エリア）一覧
  AREAS: [
    "中央",
    "大浦・梅香崎",
    "小ヶ倉・土井首",
    "深堀・香焼・伊王島・高島",
    "野母崎・三和",
    "茂木・日見",
    "東長崎",
    "矢上・古賀",
    "戸石・橘",
    "片淵・伊良林",
    "西山・三原",
    "本原・城山",
    "滑石・大園",
    "横尾・虹が丘",
    "式見・福田・小江原",
    "三重・外海",
    "琴海",
    "他"
  ],

  // 大分類・サービス種別マスター定義
  MAJOR_CATEGORIES: [
    {
      id: "kyotaku",
      title: "在宅系サービス",
      colorText: "text-teal-700",
      colorBg: "bg-teal-50",
      colorBorder: "border-teal-200",
      badgeBg: "bg-teal-600",
      services: [
        {
          id: "home_care",
          name: "訪問介護",
          page: "zaitaku.html",
          icon: "fa-hands-holding-child",
          badge: "bg-teal-50 text-teal-800 border-teal-200",
          bar: "bg-teal-500",
          desc: "身体介護・生活援助・通院等乗降介助"
        },
        {
          id: "home_nursing",
          name: "訪問看護",
          page: "homon_kango.html",
          icon: "fa-user-nurse",
          badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
          bar: "bg-emerald-500",
          desc: "医療処置・ターミナルケア・精神科訪問看護・リハビリ"
        },
        {
          id: "home_bathing",
          name: "訪問入浴",
          page: "homon_nyuyoku.html",
          icon: "fa-bath",
          badge: "bg-cyan-50 text-cyan-800 border-cyan-200",
          bar: "bg-cyan-500",
          desc: "移動入浴車による居宅での入浴介護"
        },
        {
          id: "home_rehab",
          name: "訪問リハビリ",
          page: "homon_rehab.html",
          icon: "fa-person-walking-with-cane",
          badge: "bg-sky-50 text-sky-800 border-sky-200",
          bar: "bg-sky-500",
          desc: "PT・OT・STによる在宅リハビリテーション"
        },
        {
          id: "day_service",
          name: "通所介護（デイサービス）",
          page: "day_service.html",
          icon: "fa-sun",
          badge: "bg-amber-50 text-amber-800 border-amber-200",
          bar: "bg-amber-500",
          desc: "一般型・認知症対応型・機能訓練特化・半日型デイ"
        },
        {
          id: "day_rehab",
          name: "通所リハビリ（デイケア）",
          page: "day_rehab.html",
          icon: "fa-dumbbell",
          badge: "bg-orange-50 text-orange-800 border-orange-200",
          bar: "bg-orange-500",
          desc: "病院・老健併設のリハビリ専門通所サービス"
        },
        {
          id: "short_stay",
          name: "短期入所生活介護（ショート）",
          page: "short_stay.html",
          icon: "fa-bed",
          badge: "bg-indigo-50 text-indigo-800 border-indigo-200",
          bar: "bg-indigo-500",
          desc: "特養併設・単独型の短期入所生活介護"
        },
        {
          id: "short_rehab",
          name: "短期入所療養介護",
          page: "short_rehab.html",
          icon: "fa-hospital-user",
          badge: "bg-violet-50 text-violet-800 border-violet-200",
          bar: "bg-violet-500",
          desc: "老健・病院等の医療管理下での短期入所"
        },
        {
          id: "kyotaku_shien",
          name: "居宅介護支援事業所",
          page: "kyotaku_shien.html",
          icon: "fa-clipboard-list",
          badge: "bg-slate-100 text-slate-800 border-slate-300",
          bar: "bg-slate-600",
          desc: "ケアマネジャー事業所・特定事業所加算・受け入れ状況"
        }
      ]
    },
    {
      id: "shisetsu",
      title: "施設・居住系サービス",
      colorText: "text-indigo-700",
      colorBg: "bg-indigo-50",
      colorBorder: "border-indigo-200",
      badgeBg: "bg-indigo-600",
      services: [
        {
          id: "tokuyou",
          name: "特別養護老人ホーム",
          page: "shisetsu.html",
          icon: "fa-building-shield",
          badge: "bg-indigo-50 text-indigo-800 border-indigo-200",
          bar: "bg-indigo-600",
          desc: "介護老人福祉施設（要介護3〜5・特例入所）"
        },
        {
          id: "rouken",
          name: "介護老人保健施設（老健）",
          page: "rouken.html",
          icon: "fa-hospital",
          badge: "bg-blue-50 text-blue-800 border-blue-200",
          bar: "bg-blue-600",
          desc: "在宅復帰支援・リハビリ強化・超強化型老健"
        },
        {
          id: "yuryo_rojin",
          name: "有料老人ホーム・サ高住",
          page: "yuryo_rojin.html",
          icon: "fa-house-chimney-medical",
          badge: "bg-purple-50 text-purple-800 border-purple-200",
          bar: "bg-purple-600",
          desc: "介護付・住宅型有料老人ホーム・サービス付き高齢者向け住宅"
        },
        {
          id: "group_home",
          name: "グループホーム",
          page: "group_home.html",
          icon: "fa-people-roof",
          badge: "bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200",
          bar: "bg-fuchsia-600",
          desc: "認知症対応型共同生活介護（ユニット数・空室状況）"
        },
        {
          id: "care_house",
          name: "ケアハウス・養護老人ホーム",
          page: "care_house.html",
          icon: "fa-building-user",
          badge: "bg-rose-50 text-rose-800 border-rose-200",
          bar: "bg-rose-500",
          desc: "軽費老人ホーム（A型・ケアハウス）・養護老人ホーム"
        }
      ]
    },
    {
      id: "iryo_byoin",
      title: "医療・病院・薬局",
      colorText: "text-sky-700",
      colorBg: "bg-sky-50",
      colorBorder: "border-sky-200",
      badgeBg: "bg-sky-600",
      services: [
        {
          id: "byoin_shinryojo",
          name: "病院・診療所（訪問診療・歯科）",
          page: "byoin_shinryojo.html",
          icon: "fa-stethoscope",
          badge: "bg-sky-50 text-sky-800 border-sky-200",
          bar: "bg-sky-600",
          desc: "地域連携室・訪問診療・往診・訪問歯科診療"
        },
        {
          id: "yakkyoku",
          name: "調剤薬局（在宅訪問）",
          page: "yakkyoku.html",
          icon: "fa-pills",
          badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
          bar: "bg-emerald-600",
          desc: "居宅療養管理指導・一包化・配達対応薬局"
        }
      ]
    },
    {
      id: "fukushi_yougu",
      title: "福祉用具・住宅改修",
      colorText: "text-amber-700",
      colorBg: "bg-amber-50",
      colorBorder: "border-amber-200",
      badgeBg: "bg-amber-600",
      services: [
        {
          id: "fukushi_yougu",
          name: "福祉用具貸与・販売・住宅改修",
          page: "fukushi_yougu.html",
          icon: "fa-wheelchair",
          badge: "bg-amber-50 text-amber-800 border-amber-200",
          bar: "bg-amber-600",
          desc: "車いす・特殊寝台・特定福祉用具販売・手すり住宅改修"
        }
      ]
    },
    {
      id: "sonota",
      title: "行政・相談・生活支援",
      colorText: "text-slate-700",
      colorBg: "bg-slate-100",
      colorBorder: "border-slate-300",
      badgeBg: "bg-slate-700",
      services: [
        {
          id: "houkatsu_gyosei",
          name: "地域包括支援センター・行政窓口",
          page: "sonota.html",
          icon: "fa-landmark",
          badge: "bg-slate-100 text-slate-800 border-slate-300",
          bar: "bg-slate-700",
          desc: "長崎市地域包括支援センター・市役所介護保険課・保健所"
        },
        {
          id: "kaimono_jihi",
          name: "配食・買い物・自費生活支援",
          page: "kaimono_jihi.html",
          icon: "fa-basket-shopping",
          badge: "bg-orange-50 text-orange-800 border-orange-200",
          bar: "bg-orange-500",
          desc: "配食サービス・移動スーパー・家事代行・福祉タクシー"
        }
      ]
    }
  ],

  // サービスIDまたは旧表記から大分類・小分類を解決する
  resolveService(rawServiceId) {
    const key = String(rawServiceId || "").trim();
    const aliasMap = {
      "訪問介護": "home_care",
      "訪問看護": "home_nursing",
      "訪問入浴": "home_bathing",
      "訪問リハビリ": "home_rehab",
      "通所介護": "day_service",
      "デイサービス": "day_service",
      "通所リハビリ": "day_rehab",
      "デイケア": "day_rehab",
      "短期入所生活介護": "short_stay",
      "ショートステイ": "short_stay",
      "短期入所療養介護": "short_rehab",
      "居宅介護支援": "kyotaku_shien",
      "特別養護老人ホーム": "tokuyou",
      "特養": "tokuyou",
      "介護老人保健施設": "rouken",
      "老健": "rouken",
      "有料老人ホーム": "yuryo_rojin",
      "サ高住": "yuryo_rojin",
      "グループホーム": "group_home",
      "ケアハウス": "care_house",
      "養護老人ホーム": "care_house",
      "病院": "byoin_shinryojo",
      "診療所": "byoin_shinryojo",
      "薬局": "yakkyoku",
      "調剤薬局": "yakkyoku",
      "福祉用具": "fukushi_yougu",
      "住宅改修": "fukushi_yougu",
      "地域包括支援センター": "houkatsu_gyosei",
      "担当包括": "houkatsu_gyosei",
      "配食": "kaimono_jihi",
      "自費サービス": "kaimono_jihi"
    };
    const normalizedId = aliasMap[key] || key;

    for (const major of this.MAJOR_CATEGORIES) {
      const sub = major.services.find(s => s.id === normalizedId);
      if (sub) {
        return { major, sub };
      }
    }

    const fallbackMajor = this.MAJOR_CATEGORIES[this.MAJOR_CATEGORIES.length - 1];
    const fallbackSub = fallbackMajor.services[0];
    return { major: fallbackMajor, sub: fallbackSub };
  },

  // サービスIDから保存バケット名（DB_<bucket> の <bucket> 部分）を取得
  getBucketByServiceId(serviceId) {
    const resolved = this.resolveService(serviceId);
    const majorId = resolved && resolved.major ? resolved.major.id : "sonota";
    return this.BUCKETS.includes(majorId) ? majorId : "sonota";
  },

  // バケットごとの localStorage キーを取得
  getBucketStorageKey(bucket) {
    const b = this.BUCKETS.includes(bucket) ? bucket : "sonota";
    return `carenavi_facilities_v3_${b}`;
  },

  // エリア表記ゆれの正規化
  normalizeAreaName(rawArea) {
    const s = String(rawArea || "").trim();
    if (!s) return "";
    if (this.AREAS.includes(s)) return s;

    const clean = s
      .replace(/長崎市/g, "")
      .replace(/地域包括支援センター/g, "")
      .replace(/地域包括/g, "")
      .replace(/包括/g, "")
      .replace(/圏域/g, "")
      .trim();

    if (this.AREAS.includes(clean)) return clean;

    const partial = this.AREAS.find(a => a !== "他" && (a.includes(clean) || clean.includes(a)));
    return partial || s;
  },

  // 長崎市の住所（町名）から担当の地域包括支援センターを自動判定
  detectHoukatsuByAddress(address) {
    const addr = String(address || "").replace(/\s+/g, "");
    if (!addr) return "";

    if (addr.includes("長与町") || addr.includes("時津町") || addr.includes("諫早市") || addr.includes("西海市")) {
      return "他";
    }

    const rules = [
      {
        area: "中央",
        towns: ["万才町", "興善町", "桜町", "勝山町", "諏訪町", "賑町", "万屋町", "浜町", "銅座町", "築町", "江戸町", "出島町", "元船町", "五島町", "大黒町", "恵美須町", "西坂町", "八千代町", "玉浪町", "宝町", "幸町", "銭座町", "茂里町", "目覚町", "浦上町", "岩川町", "坂本", "浜口町", "川口町", "平野町", "松山町", "岡町", "大橋町", "文教町", "江里町", "中園町", "赤迫", "住吉町", "千歳町", "若葉町", "花丘町", "昭和", "家野町", "清水町", "白鳥町", "女の都", "川平町", "三川町", "西山台"]
      },
      {
        area: "大浦・梅香崎",
        towns: ["大浦町", "相生町", "松が枝町", "南山手町", "東山手町", "館内町", "新地町", "籠町", "船大工町", "本石灰町", "丸山町", "寄合町", "思案橋", "油屋町", "鍛冶屋町", "古川町", "銀屋町", "東古川町", "麹屋町", "寺町", "風頭町", "伊良林", "愛宕", "八景町", "弥生町", "白木町", "田上", "茂木町", "星取", "小菅町", "国分町", "戸町", "新戸町", "上戸町", "ダイヤランド", "磯道町", "八つ尾町"]
      },
      {
        area: "小ヶ倉・土井首",
        towns: ["小ヶ倉町", "新小ヶ倉", "土井首町", "江川町", "竿浦町", "柳田町", "平瀬町", "鶴見台", "三和町", "布巻町", "為石町", "藤田尾町", "晴海台"]
      },
      {
        area: "深堀・香焼・伊王島・高島",
        towns: ["深堀町", "末石町", "蚊焼町", "香焼町", "伊王島町", "高島町"]
      },
      {
        area: "野母崎・三和",
        towns: ["野母町", "脇岬町", "高浜町", "以下宿町", "樺島町", "南越町", "黒浜町", "川原町", "宮崎町", "椿が丘"]
      },
      {
        area: "茂木・日見",
        towns: ["茂木町", "北浦町", "宮摺町", "大崎町", "千々町", "藤田尾町", "飯香浦町", "早坂町", "芒塚町", "宿町", "網場町", "界", "春日町", "潮見町"]
      },
      {
        area: "東長崎",
        towns: ["矢上町", "現川町", "平間町", "東町", "田中町", "中里町", "かき道", "つつじが丘", "三景台町", "高城台", "鶴の尾町", "松原町"]
      },
      {
        area: "矢上・古賀",
        towns: ["古賀町", "船石町", "木場町", "中里町"]
      },
      {
        area: "戸石・橘",
        towns: ["戸石町", "上戸石町", "川内町", "牧島町", "田手原町", "池原町"]
      },
      {
        area: "片淵・伊良林",
        towns: ["片淵", "新大工町", "出来大工町", "諏訪町", "上西山町", "立山", "炉粕町", "桜馬場", "新中川町", "中川", "螢茶屋", "本河内", "妙相寺町", "鳴滝", "彦見町", "矢の平", "高平町", "小峰町", "八幡町"]
      },
      {
        area: "西山・三原",
        towns: ["西山", "三原", "本原町", "辻町", "三芳町", "扇町", "高尾町", "平和町", "上野町", "山里町"]
      },
      {
        area: "本原・城山",
        towns: ["城山町", "城山台", "若草町", "金堀町", "春木町", "油木町", "竹の久保町", "淵町", "梁川町", "宝栄町", "稲佐町", "旭町", "丸尾町", "平戸小屋町", "大鳥町", "江の浦町", "入船町", "水の浦町", "大谷町", "飽の浦町", "塩浜町", "秋月町", "立神町", "西泊町", "木鉢町", "小瀬戸町", "みなと坂"]
      },
      {
        area: "滑石・大園",
        towns: ["滑石", "大園町", "北栄町", "北陽町", "寺川内町", "大神宮町", "岩屋町", "葉山", "西町", "錦", "音無町", "柳谷町", "泉", "若竹町", "白鳥町"]
      },
      {
        area: "横尾・虹が丘",
        towns: ["横尾", "虹が丘町", "西北町", "油木町"]
      },
      {
        area: "式見・福田・小江原",
        towns: ["福田本町", "大浜町", "小浦町", "神ノ島町", "四杖町", "式見町", "向町", "園田町", "牧野町", "見崎町", "相川町", "手熊町", "柿泊町", "上浦町", "小江原", "小江町", "春木町", "さくらの里"]
      },
      {
        area: "三重・外海",
        towns: ["三重町", "三重田町", "京泊", "畝刈町", "多以良町", "樫山町", "黒崎町", "永田町", "下黒崎町", "上黒崎町", "新牧野町", "赤首町", "神浦", "池島町", "大野町", "出津"]
      },
      {
        area: "琴海",
        towns: ["琴海", "長浦町", "形上町", "尾戸町", "西海町", "村松町", "戸根町", "戸根原町"]
      }
    ];

    for (const rule of rules) {
      if (rule.towns.some(t => addr.includes(t))) {
        return rule.area;
      }
    }

    if (addr.includes("長崎市")) {
      return "中央";
    }
    return "他";
  }
};
