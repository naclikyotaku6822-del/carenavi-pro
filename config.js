// =========================================================================
// ケアナビ Pro 共通設定ファイル (config.js) 完全版
// ※ 長崎市町名別地域包括支援センター一覧（全20圏域＋他）完全準拠
// ※ 短期入所（生活、療養）介護統合（tanki_seikatsu.html）
//    ＋ 実ファイル名一致（kaigo_iryoin.html / isou_taxi.html / jirei.html）
//    ＋ 訪問看護・訪問リハ在宅系配置 ＋ 全サービスID正規化対応
// =========================================================================
window.CARENAVI_CONFIG = {
  // ★ここに現在お使いの Google Apps Script デプロイURL（.../exec）を設定してください
  GAS_API_URL: "https://script.google.com/macros/s/AKfycbw6E2nuGsNkNoCXZ4zxiGgVpcjsYtoD-6_YzZnlLYDdVFYLIwOB1h-LdeNOMqtJ9Bga9g/exec",

  STORAGE_KEY: "carenavi_facilities_v2",
  LEGACY_STORAGE_KEY: "carenavi_facilities_v1",

  BUCKETS: ["kyotaku", "shisetsu", "iryo_byoin", "sonota", "fukushi_yougu", "jirei"],

  // 長崎市町名別地域包括支援センター一覧（全20圏域＋市外等）
  AREAS: [
    "片淵・長崎",
    "桜馬場",
    "大浦",
    "小島・茂木",
    "戸町・小ヶ倉",
    "土井首",
    "深堀・香焼",
    "南部",
    "淵",
    "西部",
    "江平・山里",
    "緑が丘",
    "岩屋",
    "西浦上・三川",
    "滑石・横尾",
    "小江原・式見",
    "三重・外海",
    "琴海",
    "日見・橘",
    "東長崎",
    "他"
  ],

  MAJOR_CATEGORIES: [
    {
      id: "kyotaku",
      title: "在宅系サービス",
      subtitle: "居宅介護支援・訪問介護・看護・リハ・入浴・通所・小多機",
      icon: "fa-house-medical",
      colorBg: "bg-teal-50",
      colorBorder: "border-teal-200",
      colorText: "text-teal-700",
      badgeBg: "bg-teal-600",
      services: [
        { id: "kyotaku_shien", name: "居宅介護支援事業所", desc: "ケアプラン作成・介護相談窓口", page: "kyotaku_shien.html", icon: "fa-clipboard-user", bar: "bg-teal-600", badge: "bg-teal-50 text-teal-800 border-teal-200" },
        { id: "houmon_kaigo", name: "訪問介護", desc: "身体介護・生活援助・通院等乗降介助", page: "houmon_kaigo.html", icon: "fa-hand-holding-heart", bar: "bg-sky-600", badge: "bg-sky-50 text-sky-800 border-sky-200" },
        { id: "houmon_kango", name: "訪問看護", desc: "医療処置・看取り・精神科訪問看護", page: "houmon_kango.html", icon: "fa-user-nurse", bar: "bg-blue-600", badge: "bg-blue-50 text-blue-800 border-blue-200" },
        { id: "houmon_rehab", name: "訪問リハビリテーション", desc: "理学療法士・作業療法士・言語聴覚士", page: "houmon_rehab.html", icon: "fa-person-walking", bar: "bg-indigo-600", badge: "bg-indigo-50 text-indigo-800 border-indigo-200" },
        { id: "houmon_nyuyoku", name: "訪問入浴介護", desc: "巡回入浴車による自宅入浴支援", page: "houmon_nyuyoku.html", icon: "fa-bath", bar: "bg-cyan-600", badge: "bg-cyan-50 text-cyan-800 border-cyan-200" },
        { id: "tsusho_kaigo", name: "通所介護（デイサービス）", desc: "日帰り通所・入浴・機能訓練・認知症対応", page: "tsusho_kaigo.html", icon: "fa-sun", bar: "bg-emerald-600", badge: "bg-emerald-50 text-emerald-800 border-emerald-200" },
        { id: "tsusho_rehab", name: "通所リハビリ（デイケア）", desc: "医療機関・老健での専門リハビリ", page: "tsusho_rehab.html", icon: "fa-person-walking-with-cane", bar: "bg-lime-600", badge: "bg-lime-50 text-lime-800 border-lime-200" },
        { id: "shokibo_kantaki", name: "小規模多機能・看多機", desc: "通い・泊まり・訪問の柔軟な組み合わせ", page: "shokibo_kantaki.html", icon: "fa-house-chimney-medical", bar: "bg-violet-600", badge: "bg-violet-50 text-violet-800 border-violet-200" }
      ]
    },
    {
      id: "shisetsu",
      title: "施設・居住系・ショート",
      subtitle: "特養・老健・介護医療院・有料・GH・短期入所（生活、療養）",
      icon: "fa-building-user",
      colorBg: "bg-amber-50",
      colorBorder: "border-amber-200",
      colorText: "text-amber-800",
      badgeBg: "bg-amber-600",
      services: [
        { id: "tokuyou", name: "特別養護老人ホーム", desc: "要介護3以上の長期入所施設", page: "tokuyou.html", icon: "fa-building", bar: "bg-amber-600", badge: "bg-amber-50 text-amber-800 border-amber-200" },
        { id: "rouken", name: "介護老人保健施設（老健）", desc: "在宅復帰を目指したリハビリ・療養", page: "rouken.html", icon: "fa-hospital-user", bar: "bg-orange-600", badge: "bg-orange-50 text-orange-800 border-orange-200" },
        { id: "kaigo_iryoin", name: "介護医療院", desc: "長期療養と生活施設機能を併せ持つ施設", page: "kaigo_iryoin.html", icon: "fa-bed-pulse", bar: "bg-rose-600", badge: "bg-rose-50 text-rose-800 border-rose-200" },
        { id: "yuuryou_home", name: "有料老人ホーム・サ高住", desc: "介護付・住宅型有料老人ホーム・サ高住", page: "yuuryou_home.html", icon: "fa-hotel", bar: "bg-yellow-600", badge: "bg-yellow-50 text-yellow-800 border-yellow-200" },
        { id: "group_home", name: "グループホーム", desc: "認知症対応型共同生活介護", page: "group_home.html", icon: "fa-people-roof", bar: "bg-purple-600", badge: "bg-purple-50 text-purple-800 border-purple-200" },
        { id: "tanki_seikatsu", name: "短期入所（生活、療養）介護", desc: "短期入所生活介護・短期入所療養介護（ショートステイ）", page: "tanki_seikatsu.html", icon: "fa-bed", bar: "bg-pink-600", badge: "bg-pink-50 text-pink-800 border-pink-200" }
      ]
    },
    {
      id: "iryo_byoin",
      title: "医療・歯科・薬局",
      subtitle: "病院・診療所（訪問診療・往診）・訪問歯科・薬局",
      icon: "fa-stethoscope",
      colorBg: "bg-sky-50",
      colorBorder: "border-sky-200",
      colorText: "text-sky-800",
      badgeBg: "bg-sky-600",
      services: [
        { id: "byouin_shinryojo", name: "病院・診療所（訪問診療・往診）", desc: "在宅療養支援病院・診療所・連携窓口", page: "byouin_shinryojo.html", icon: "fa-hospital", bar: "bg-sky-600", badge: "bg-sky-50 text-sky-800 border-sky-200" },
        { id: "shika", name: "訪問歯科診療", desc: "居宅・施設での歯科治療・口腔ケア・嚥下", page: "shika.html", icon: "fa-tooth", bar: "bg-cyan-600", badge: "bg-cyan-50 text-cyan-800 border-cyan-200" },
        { id: "yakkyoku", name: "薬局（居宅療養管理指導）", desc: "訪問薬剤管理・服薬指導・クリーンベンチ", page: "yakkyoku.html", icon: "fa-pills", bar: "bg-emerald-600", badge: "bg-emerald-50 text-emerald-800 border-emerald-200" }
      ]
    },
    {
      id: "fukushi_yougu",
      title: "福祉用具・住宅改修",
      subtitle: "福祉用具貸与・特定福祉用具販売・住宅改修",
      icon: "fa-wheelchair",
      colorBg: "bg-emerald-50",
      colorBorder: "border-emerald-200",
      colorText: "text-emerald-800",
      badgeBg: "bg-emerald-600",
      services: [
        { id: "fukushi_yougu", name: "福祉用具貸与・販売", desc: "車いす・特殊寝台・手すりレンタル・特定福祉用具販売", page: "fukushi_yougu.html", icon: "fa-wheelchair", bar: "bg-emerald-600", badge: "bg-emerald-50 text-emerald-800 border-emerald-200" }
      ]
    },
    {
      id: "sonota",
      title: "生活支援・自費・地域資源",
      subtitle: "配食・介護タクシー・移送支援・自費ヘルパー",
      icon: "fa-hands-helping",
      colorBg: "bg-violet-50",
      colorBorder: "border-violet-200",
      colorText: "text-violet-800",
      badgeBg: "bg-violet-600",
      services: [
        { id: "haishoku", name: "配食サービス", desc: "見守り安否確認・治療食・やわらか食対応", page: "haishoku.html", icon: "fa-utensils", bar: "bg-orange-600", badge: "bg-orange-50 text-orange-800 border-orange-200" },
        { id: "isou_taxi", name: "介護タクシー・移送支援", desc: "車いす・ストレッチャー対応福祉車両", page: "isou_taxi.html", icon: "fa-taxi", bar: "bg-amber-600", badge: "bg-amber-50 text-amber-800 border-amber-200" },
        { id: "kaimono_jihi", name: "自費サービス・生活支援", desc: "保険外ヘルパー・家事代行・外出同行", page: "kaimono_jihi.html", icon: "fa-cart-shopping", bar: "bg-violet-600", badge: "bg-violet-50 text-violet-800 border-violet-200" }
      ]
    },
    {
      id: "jirei",
      title: "住宅改修・支援事例",
      subtitle: "住宅改修施工事例・福祉用具活用事例の共有",
      icon: "fa-folder-open",
      colorBg: "bg-slate-100",
      colorBorder: "border-slate-300",
      colorText: "text-slate-800",
      badgeBg: "bg-slate-700",
      services: [
        { id: "jutaku_kaishu_jirei", name: "住宅改修・福祉用具事例集", desc: "手すり設置・段差解消・福祉用具の施工写真と費用目安", page: "jirei.html", icon: "fa-hammer", bar: "bg-slate-700", badge: "bg-slate-100 text-slate-800 border-slate-300" }
      ]
    }
  ],

  normalizeServiceId(rawId) {
    const raw = String(rawId || "").trim();
    if (!raw) return "";

    const aliasMap = {
      kyotaku: "kyotaku_shien",
      "居宅介護支援": "kyotaku_shien",
      "居宅介護支援事業所": "kyotaku_shien",
      home_care: "houmon_kaigo",
      "訪問介護": "houmon_kaigo",
      home_nursing: "houmon_kango",
      "訪問看護": "houmon_kango",
      home_rehab: "houmon_rehab",
      "訪問リハビリ": "houmon_rehab",
      "訪問リハビリテーション": "houmon_rehab",
      home_bathing: "houmon_nyuyoku",
      "訪問入浴": "houmon_nyuyoku",
      "訪問入浴介護": "houmon_nyuyoku",
      day_service: "tsusho_kaigo",
      "通所介護": "tsusho_kaigo",
      "デイサービス": "tsusho_kaigo",
      day_rehab: "tsusho_rehab",
      "通所リハビリ": "tsusho_rehab",
      "通所リハビリテーション": "tsusho_rehab",
      "デイケア": "tsusho_rehab",
      shokibo: "shokibo_kantaki",
      kantaki: "shokibo_kantaki",
      "小規模多機能": "shokibo_kantaki",
      "看護小規模多機能": "shokibo_kantaki",
      "特別養護老人ホーム": "tokuyou",
      "特養": "tokuyou",
      "介護老人保健施設": "rouken",
      "老健": "rouken",
      iryouin: "kaigo_iryoin",
      kaigo_iryouin: "kaigo_iryoin",
      "介護医療院": "kaigo_iryoin",
      "医療院": "kaigo_iryoin",
      yuuryou: "yuuryou_home",
      yuryo_home: "yuuryou_home",
      sa_kouju: "yuuryou_home",
      "有料老人ホーム": "yuuryou_home",
      "サービス付き高齢者向け住宅": "yuuryou_home",
      "サ高住": "yuuryou_home",
      "グループホーム": "group_home",
      short_seikatsu: "tanki_seikatsu",
      short_ryoyo: "tanki_seikatsu",
      short_stay: "tanki_seikatsu",
      tanki_nyusho: "tanki_seikatsu",
      tanki_ryoyo: "tanki_seikatsu",
      "短期入所": "tanki_seikatsu",
      "短期入所生活介護": "tanki_seikatsu",
      "短期入所療養介護": "tanki_seikatsu",
      "短期入所（生活、療養）介護": "tanki_seikatsu",
      "ショートステイ": "tanki_seikatsu",
      "医療ショート": "tanki_seikatsu",
      byoin_shinryojo: "byouin_shinryojo",
      "病院": "byouin_shinryojo",
      "診療所": "byouin_shinryojo",
      "訪問診療": "byouin_shinryojo",
      "往診": "byouin_shinryojo",
      "訪問歯科": "shika",
      "訪問歯科診療": "shika",
      kyotaku_ryoyo: "yakkyoku",
      "薬局": "yakkyoku",
      "居宅療養管理指導": "yakkyoku",
      fukushi_taiyo: "fukushi_yougu",
      fukushi_hanbai: "fukushi_yougu",
      "福祉用具": "fukushi_yougu",
      "福祉用具貸与": "fukushi_yougu",
      "福祉用具販売": "fukushi_yougu",
      "配食": "haishoku",
      "配食サービス": "haishoku",
      isou_shien: "isou_taxi",
      kaigo_taxi: "isou_taxi",
      taxi: "isou_taxi",
      idou_shien: "isou_taxi",
      "介護タクシー": "isou_taxi",
      "移送支援": "isou_taxi",
      "福祉タクシー": "isou_taxi",
      jihi: "kaimono_jihi",
      seikatsu_shien: "kaimono_jihi",
      "自費サービス": "kaimono_jihi",
      "生活支援": "kaimono_jihi",
      jirei: "jutaku_kaishu_jirei",
      jutaku_kaishu: "jutaku_kaishu_jirei",
      kaishu_jirei: "jutaku_kaishu_jirei",
      "住宅改修": "jutaku_kaishu_jirei",
      "住宅改修事例": "jutaku_kaishu_jirei",
      "事例": "jutaku_kaishu_jirei"
    };

    if (aliasMap[raw]) return aliasMap[raw];
    if (raw.includes("医療院")) return "kaigo_iryoin";
    if (raw.includes("短期入所") || raw.includes("ショート")) return "tanki_seikatsu";
    if (raw.includes("タクシー") || raw.includes("移送")) return "isou_taxi";
    if (raw.includes("事例") || raw.includes("住宅改修")) return "jutaku_kaishu_jirei";
    if (raw.includes("福祉用具")) return "fukushi_yougu";
    if (raw.includes("訪問看護")) return "houmon_kango";
    if (raw.includes("訪問リハ")) return "houmon_rehab";
    return raw;
  },

  getBucketByServiceId(serviceId) {
    const norm = this.normalizeServiceId(serviceId);
    if (!norm) return "sonota";
    for (const major of this.MAJOR_CATEGORIES) {
      if (major.id === norm) return major.id;
      if (Array.isArray(major.services) && major.services.some(s => s.id === norm)) {
        return major.id;
      }
    }
    return "sonota";
  },

  getBucketStorageKey(bucket) {
    return `carenavi_facilities_v3_${bucket}`;
  },

  resolveService(serviceId) {
    const targetId = this.normalizeServiceId(serviceId);

    for (const major of this.MAJOR_CATEGORIES) {
      const hit = major.services.find(s => s.id === targetId || s.name === targetId);
      if (hit) {
        return { major, sub: hit };
      }
    }

    const fallbackMajor = this.MAJOR_CATEGORIES.find(m => m.id === "sonota") || this.MAJOR_CATEGORIES[0];
    const fallbackSub = fallbackMajor.services[0];
    return { major: fallbackMajor, sub: fallbackSub };
  },

  normalizeAreaName(rawArea) {
    const s = String(rawArea || "").trim();
    if (!s) return "";
    if (this.AREAS.includes(s)) return s;

    if (s.includes("片淵") || s.includes("長崎")) return "片淵・長崎";
    if (s.includes("桜馬場")) return "桜馬場";
    if (s.includes("大浦")) return "大浦";
    if (s.includes("小島") || s.includes("茂木")) return "小島・茂木";
    if (s.includes("戸町") || s.includes("小ヶ倉") || s.includes("小ケ倉")) return "戸町・小ヶ倉";
    if (s.includes("土井首")) return "土井首";
    if (s.includes("深堀") || s.includes("香焼")) return "深堀・香焼";
    if (s.includes("南部") || s.includes("三和") || s.includes("野母崎")) return "南部";
    if (s === "淵" || s.includes("淵")) return "淵";
    if (s.includes("西部") || s.includes("飽の浦") || s.includes("福田")) return "西部";
    if (s.includes("江平") || s.includes("山里")) return "江平・山里";
    if (s.includes("緑が丘")) return "緑が丘";
    if (s.includes("岩屋")) return "岩屋";
    if (s.includes("西浦上") || s.includes("三川")) return "西浦上・三川";
    if (s.includes("滑石") || s.includes("横尾")) return "滑石・横尾";
    if (s.includes("小江原") || s.includes("式見")) return "小江原・式見";
    if (s.includes("三重") || s.includes("外海")) return "三重・外海";
    if (s.includes("琴海")) return "琴海";
    if (s.includes("日見") || s.includes("橘")) return "日見・橘";
    if (s.includes("東長崎")) return "東長崎";
    return "他";
  },

  // 長崎市町名別地域包括支援センター一覧（PDF全町名ルール）に基づく住所自動判定
  detectHoukatsuByAddress(address) {
    const addr = String(address || "").trim().replace(/ケ/g, "ヶ");
    if (!addr) return "";
    if (!addr.includes("長崎市")) return "他";

    // 1. 丁目単位で圏域が分かれる町名を最優先判定
    if (/滑石[12１２]丁目/.test(addr)) return "岩屋";
    if (/滑石[3-6３-６]丁目/.test(addr)) return "滑石・横尾";
    if (/城山台[1１]丁目/.test(addr)) return "緑が丘";
    if (/城山台[2２]丁目/.test(addr)) return "小江原・式見";
    if (/三原[1１]丁目/.test(addr)) return "江平・山里";
    if (/三原[23２３]丁目/.test(addr)) return "西浦上・三川";

    // 2. 琴海
    if (/琴海|長浦町|西海町/.test(addr)) return "琴海";

    // 3. 三重・外海
    if (/赤首町|畝刈町|畦町|池島町|樫山町|上大野町|上黒崎町|神浦|京泊|さくらの里|三京町|下大野町|下黒崎町|新牧野町|多以良町|永田町|鳴見台|鳴見町|西出津町|東出津町|豊洋台|牧野町|三重|向町/.test(addr)) {
      return "三重・外海";
    }

    // 4. 小江原・式見
    if (/相川町|柿泊町|上浦町|小江原|式見町|園田町|手熊町|見崎町|四杖町/.test(addr)) {
      return "小江原・式見";
    }

    // 5. 滑石・横尾
    if (/大園町|大宮町|北栄町|北陽町|横尾/.test(addr)) {
      return "滑石・横尾";
    }

    // 6. 岩屋
    if (/赤迫|岩屋町|エミネント葉山町|虹が丘町|西北町|葉山|柳谷町|若竹町/.test(addr)) {
      return "岩屋";
    }

    // 7. 緑が丘
    if (/青山町|油木町|江里町|音無町|金堀町|清水町|白鳥町|立岩町|西町|錦[1-3１-３]?丁目|花園町|緑が丘町|三芳町|若草町/.test(addr)) {
      return "緑が丘";
    }

    // 8. 西浦上・三川
    if (/畦別当町|泉[1-3１-３]?丁目|泉町|大手[1-3１-３]?丁目|川平町|けやき台町|昭和[1-3１-３]?丁目|住吉台町|住吉町|千歳町|中園町|西山台|花丘町|文教町|三川町|三ツ山町|女の都|若葉町/.test(addr)) {
      return "西浦上・三川";
    }

    // 9. 江平・山里
    if (/家野町|石神町|岩川町|上野町|江平|扇町|大橋町|岡町|上銭座町|川口町|小峰町|坂本|栄町|山里町|城栄町|銭座町|高尾町|宝町|辻町|天神町|橋口町|浜口町|平野町|平和町|緑町|目覚町|本尾町|本原町|茂里町/.test(addr)) {
      return "江平・山里";
    }

    // 10. 淵
    if (/曙町|稲佐町|岩見町|城山町|竹の久保町|春木町|光町|日の出町|東立神町|富士見町|淵町|弁天町|宝栄町|丸尾町|梁川町/.test(addr)) {
      return "淵";
    }

    // 11. 西部
    if (/秋月町|飽の浦町|旭町|入船町|岩瀬道町|江の浦町|大鳥町|大浜町|大谷町|神ノ島町|木鉢町|小江町|小瀬戸町|塩浜町|立神町|西立神町|西泊町|東町|平瀬町|福田本町|松が枝町|水の浦町|みなと坂/.test(addr)) {
      return "西部";
    }

    // 12. 深堀・香焼
    if (/伊王島町|大籠町|香焼町|高島町|深堀町/.test(addr)) {
      return "深堀・香焼";
    }

    // 13. 南部
    if (/以下宿町|蚊焼町|川原町|黒浜町|高浜町|為石町|椿が丘町|布巻町|野母崎樺島町|野母町|晴海台町|藤田尾町|南越町|宮崎町|脇岬町/.test(addr)) {
      return "南部";
    }

    // 14. 土井首
    if (/磯道町|江川町|鹿尾町|京太郎町|草住町|毛井首町|竿浦町|三和町|末石町|鶴見台|土井首町|八郎岳町|平山台|平山町|古道町|柳田町/.test(addr)) {
      return "土井首";
    }

    // 15. 戸町・小ヶ倉
    if (/大山町|上戸町|小ヶ倉町|国分町|小菅町|新戸町|新小が倉|ダイヤランド|戸町|南が丘町/.test(addr)) {
      return "戸町・小ヶ倉";
    }

    // 16. 小島・茂木
    if (/愛宕|飯香浦町|大崎町|太田尾町|上小島|北浦町|桜木町|三景台町|田上|田手原町|千々町|早坂町|東小島町|彦見町|宮摺町|茂木町|弥生町/.test(addr)) {
      return "小島・茂木";
    }

    // 17. 大浦
    if (/相生町|出雲|稲田町|上田町|梅香崎町|大浦東町|大浦町|籠町|川上町|館内町|五島町|椎の木町|下町|十人町|新地町|高丘|常盤町|中小島|中新町|浪の平町|西小島|西琴平町|八景町|東琴平|東山町|東山手町|船大工町|古河町|星取|本石灰町|南町|南山手町|元町|寄合町/.test(addr)) {
      return "大浦";
    }

    // 18. 桜馬場
    if (/油屋町|伊勢町|伊良林|魚の町|江戸町|風頭町|鍛冶屋町|銀屋町|麹屋町|小浦町|桜馬場|新大工町|新中川町|諏訪町|築町|出島町|寺町|銅座町|中川|鳴滝|賑町|浜町|東古川町|古川町|本河内|丸山町|万屋町/.test(addr)) {
      return "桜馬場";
    }

    // 19. 日見・橘
    if (/網場町|かき道|春日町|上戸石町|川内町|界|潮見町|宿町|芒塚町|戸石町|牧島町/.test(addr)) {
      return "日見・橘";
    }

    // 20. 東長崎
    if (/現川町|古賀町|高城台|田中町|つつじが丘|鶴の尾町|中里町|東町|平間町|船石町|松原町|矢上町|八つ尾町/.test(addr)) {
      return "東長崎";
    }

    // 21. 片淵・長崎
    if (/今博多町|馬町|上町|恵美須町|大井手町|桶屋町|尾上町|御船蔵町|片淵|勝山町|金屋町|樺島町|上西山町|興善町|木場町|米屋町|桜町|下西山町|大黒町|立山|玉園町|筑後町|出来大工町|中町|西坂町|西山|西山本町|浜平|夫婦川町|古町|万才町|元船町|八百屋町|八千代町|八幡町|炉粕町/.test(addr)) {
      return "片淵・長崎";
    }

    return "片淵・長崎";
  }
};
