// =========================================================================
// ケアナビ Pro 共通設定ファイル (config.js) 完全版
// ※ 実ファイル名一致（kaigo_iryoin.html / tanki_seikatsu.html / tanki_ryoyo.html / isou_taxi.html）
//    ＋ 訪問看護・訪問リハ在宅系配置 ＋ 全サービスID正規化対応
// =========================================================================
window.CARENAVI_CONFIG = {
  // ★ここに現在お使いの Google Apps Script デプロイURL（.../exec）を設定してください
  GAS_API_URL: "https://script.google.com/macros/s/AKfycbw6E2nuGsNkNoCXZ4zxiGgVpcjsYtoD-6_YzZnlLYDdVFYLIwOB1h-LdeNOMqtJ9Bga9g/exec",

  STORAGE_KEY: "carenavi_facilities_v2",
  LEGACY_STORAGE_KEY: "carenavi_facilities_v1",

  BUCKETS: ["kyotaku", "shisetsu", "iryo_byoin", "sonota", "fukushi_yougu", "jirei"],

  AREAS: [
    "中央",
    "東長崎",
    "小ヶ倉・土井首",
    "深堀・香焼",
    "野母崎・三和",
    "滑石・横尾",
    "西浦上・三川",
    "北・三重",
    "琴海・外海",
    "高島・伊王島",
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
      subtitle: "特養・老健・介護医療院・有料・GH・短期入所（生活/療養）",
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
        { id: "tanki_seikatsu", name: "短期入所生活介護（ショート）", desc: "特養・単独型等の生活系ショートステイ", page: "tanki_seikatsu.html", icon: "fa-bed", bar: "bg-pink-600", badge: "bg-pink-50 text-pink-800 border-pink-200" },
        { id: "tanki_ryoyo", name: "短期入所療養介護（医療ショート）", desc: "老健・病院・医療院の医療系ショートステイ", page: "tanki_ryoyo.html", icon: "fa-notes-medical", bar: "bg-fuchsia-600", badge: "bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200" }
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
      short_stay: "tanki_seikatsu",
      tanki_nyusho: "tanki_seikatsu",
      "短期入所生活介護": "tanki_seikatsu",
      "短期入所": "tanki_seikatsu",
      "ショートステイ": "tanki_seikatsu",
      short_ryoyo: "tanki_ryoyo",
      "短期入所療養介護": "tanki_ryoyo",
      "医療ショート": "tanki_ryoyo",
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
    if (raw.includes("療養") && (raw.includes("短期") || raw.includes("ショート"))) return "tanki_ryoyo";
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
    if (s.includes("中央")) return "中央";
    if (s.includes("東長崎") || s.includes("矢上") || s.includes("戸石") || s.includes("古賀")) return "東長崎";
    if (s.includes("小ヶ倉") || s.includes("土井首") || s.includes("江川")) return "小ヶ倉・土井首";
    if (s.includes("深堀") || s.includes("香焼") || s.includes("蚊焼")) return "深堀・香焼";
    if (s.includes("野母崎") || s.includes("三和") || s.includes("為石") || s.includes("川原")) return "野母崎・三和";
    if (s.includes("滑石") || s.includes("横尾") || s.includes("虹が丘")) return "滑石・横尾";
    if (s.includes("西浦上") || s.includes("三川") || s.includes("住吉") || s.includes("昭和")) return "西浦上・三川";
    if (s.includes("北") || s.includes("三重") || s.includes("式見") || s.includes("畝刈")) return "北・三重";
    if (s.includes("琴海") || s.includes("外海") || s.includes("神浦") || s.includes("黒崎")) return "琴海・外海";
    if (s.includes("高島") || s.includes("伊王島")) return "高島・伊王島";
    return "他";
  },

  detectHoukatsuByAddress(address) {
    const addr = String(address || "").trim();
    if (!addr) return "";
    if (!addr.includes("長崎市")) return "他";

    if (/伊王島|高島/.test(addr)) return "高島・伊王島";
    if (/琴海|外海|神浦|黒崎|池島|下黒崎|上黒崎|西出津|東出津/.test(addr)) return "琴海・外海";
    if (/野母|脇岬|高浜|以下宿|樺島|為石|布巻|晴海台|川原|宮崎町|藤田尾/.test(addr)) return "野母崎・三和";
    if (/深堀|香焼|蚊焼|末石|椿が丘|竿浦|平山町|恵里/.test(addr)) return "深堀・香焼";
    if (/小ヶ倉|土井首|ダイヤランド|江川|磯道|三和町|柳田|平瀬|鶴見台|毛井首|南が丘/.test(addr)) return "小ヶ倉・土井首";
    if (/東長崎|矢上|田中町|かき道|界|現川|中里|古賀|松原|戸石|牧島|上戸石|船石|平間|宿町|鶴の尾|橘が丘/.test(addr)) return "東長崎";
    if (/滑石|横尾|北陽町|虹が丘|大園|岩屋|葉山|寺川内|鳴滝/.test(addr)) return "滑石・横尾";
    if (/三重|畝刈|京泊|さくらの里|光風台|式見|手熊|柿泊|小江|相川|福田|大浜|小瀬戸|神の島|木鉢|飽の浦|立神|西泊|水の浦/.test(addr)) return "北・三重";
    if (/住吉|千歳|若葉|中園|赤迫|泉|花丘|文教|昭和|三川|西山台|本原|扇町|三芳|大橋|岡町|松山|平和|城山|宝栄|竹の久保|梁川|稲佐|朝日|弁天|丸尾/.test(addr)) return "西浦上・三川";

    return "中央";
  }
};
