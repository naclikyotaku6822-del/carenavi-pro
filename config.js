// =========================================================================
// ケアナビ Pro 共通設定・5大分類＆サービス種別マスター定義 (config.js)
// =========================================================================
(function () {
  const GAS_URL_VALUE = "https://script.google.com/macros/s/AKfycbw6E2nuGsNkNoCXZ4zxiGgVpcjsYtoD-6_YzZnlLYDdVFYLIwOB1h-LdeNOMqtJ9Bga9g/exec";

  const MAJOR_CATEGORIES = [
    {
      id: "kyotaku",
      title: "居宅系サービス",
      subtitle: "自宅での生活を支える訪問・通所・居宅支援",
      icon: "fa-house-medical",
      colorBg: "bg-teal-50",
      colorText: "text-teal-700",
      colorBorder: "border-teal-500",
      badgeBg: "bg-teal-600",
      services: [
        { id: "houmon_kaigo", name: "訪問介護", desc: "早朝夜間対応・土日祝営業・ヘルパー体制・自費料金", page: "houmon_kaigo.html", icon: "fa-hands-holding-child", bar: "bg-sky-500", badge: "bg-sky-100 text-sky-800 border-sky-200" },
        { id: "houmon_kango", name: "訪問看護", desc: "医療処置・24時間緊急対応・看取り・精神科訪問看護", page: "houmon_kango.html", icon: "fa-user-nurse", bar: "bg-rose-500", badge: "bg-rose-100 text-rose-800 border-rose-200" },
        { id: "houmon_rehab", name: "訪問リハビリ", desc: "PT/OT/ST配置・退院直後集中リハ・指示書連携", page: "houmon_rehab.html", icon: "fa-person-walking-with-cane", bar: "bg-indigo-500", badge: "bg-indigo-100 text-indigo-800 border-indigo-200" },
        { id: "houmon_nyuyoku", name: "訪問入浴", desc: "特殊浴槽・看護職員同行・シーツ貸出・医療処置対応", page: "houmon_nyuyoku.html", icon: "fa-bath", bar: "bg-cyan-600", badge: "bg-cyan-100 text-cyan-800 border-cyan-200" },
        { id: "tsusho_kaigo", name: "通所介護（デイサービス）", desc: "一般型・地域密着型・認知症対応・機械浴・個別機能訓練", page: "tsusho_kaigo.html", icon: "fa-sun", bar: "bg-emerald-500", badge: "bg-emerald-100 text-emerald-800 border-emerald-200" },
        { id: "tsusho_rehab", name: "通所リハビリ（デイケア）", desc: "短時間リハ・定員規模・入浴設備・PT/OT/ST・看護師", page: "tsusho_rehab.html", icon: "fa-dumbbell", bar: "bg-green-600", badge: "bg-green-100 text-green-800 border-green-200" },
        { id: "shokibo_kantaki", name: "小規模多機能・看多機", desc: "通い・泊まり・訪問の柔軟対応・医療ニーズ受入", page: "shokibo_kantaki.html", icon: "fa-arrows-spin", bar: "bg-orange-500", badge: "bg-orange-100 text-orange-800 border-orange-200" },
        { id: "kyotaku_shien", name: "居宅介護支援事業所", desc: "特定事業所加算・主任ケアマネ・新規受入・看取り実績", page: "kyotaku_shien.html", icon: "fa-clipboard-user", bar: "bg-teal-600", badge: "bg-teal-100 text-teal-800 border-teal-200" },
        { id: "kyotaku_ryoyo", name: "居宅療養管理指導", desc: "訪問診療（往診）・訪問歯科・在宅対応薬局・管理栄養士", page: "kyotaku_ryoyo.html", icon: "fa-stethoscope", bar: "bg-blue-600", badge: "bg-blue-100 text-blue-800 border-blue-200" }
      ]
    },
    {
      id: "shisetsu",
      title: "施設系サービス",
      subtitle: "入所・入居・ショートステイの空床と受入条件",
      icon: "fa-building",
      colorBg: "bg-purple-50",
      colorText: "text-purple-700",
      colorBorder: "border-purple-500",
      badgeBg: "bg-purple-600",
      services: [
        { id: "tokuyou", name: "特別養護老人ホーム", desc: "従来型・ユニット型・看取り対応・医療処置受入・待機目安", page: "tokuyou.html", icon: "fa-building", bar: "bg-purple-600", badge: "bg-purple-100 text-purple-900 border-purple-300" },
        { id: "rouken", name: "介護老人保健施設（老健）", desc: "超強化型/強化型・在宅復帰支援・集中リハ・所定疾患対応", page: "rouken.html", icon: "fa-staff-snake", bar: "bg-fuchsia-600", badge: "bg-fuchsia-100 text-fuchsia-900 border-fuchsia-300" },
        { id: "yuuryou_home", name: "有料老人ホーム", desc: "介護付き・住宅型・サ高住・月額費用帯・生活保護受入", page: "yuuryou_home.html", icon: "fa-hotel", bar: "bg-rose-500", badge: "bg-rose-100 text-rose-900 border-rose-300" },
        { id: "group_home", name: "グループホーム", desc: "ユニット数・空室状況・BPSD対応・医療連携体制・看取り", page: "group_home.html", icon: "fa-people-roof", bar: "bg-emerald-600", badge: "bg-emerald-100 text-emerald-900 border-emerald-300" },
        { id: "care_keihi", name: "ケアハウス・軽費・生活支援", desc: "特定施設/一般型・所得階層別料金・自立〜要介護受入", page: "care_keihi.html", icon: "fa-house-chimney", bar: "bg-amber-500", badge: "bg-amber-100 text-amber-900 border-amber-300" }
      ]
    },
    {
      id: "sonota",
      title: "その他支援",
      subtitle: "移送・タクシー・買い物・配食・自費生活支援",
      icon: "fa-layer-group",
      colorBg: "bg-amber-50",
      colorText: "text-amber-700",
      colorBorder: "border-amber-500",
      badgeBg: "bg-amber-600",
      services: [
        { id: "isou_taxi", name: "移送支援・介護福祉タクシー", desc: "車椅子・ストレッチャー・院内介助・階段昇降・福祉券", page: "isou_taxi.html", icon: "fa-taxi", bar: "bg-sky-600", badge: "bg-sky-100 text-sky-800 border-sky-200" },
        { id: "haishoku", name: "配食サービス", desc: "治療食（腎臓/糖尿/塩分）・きざみ/ムース食・安否確認", page: "haishoku.html", icon: "fa-utensils", bar: "bg-orange-500", badge: "bg-orange-100 text-orange-800 border-orange-200" },
        { id: "kaimono_jihi", name: "買い物支援・自費代行", desc: "移動スーパー・ネット宅配・見守り・草刈り・院内付き添い", page: "kaimono_jihi.html", icon: "fa-bag-shopping", bar: "bg-teal-600", badge: "bg-teal-100 text-teal-800 border-teal-200" }
      ]
    },
    {
      id: "fukushi_yougu",
      title: "福祉用具",
      subtitle: "福祉用具貸与・特定福祉用具販売・住宅改修対応業者",
      icon: "fa-wheelchair",
      colorBg: "bg-indigo-50",
      colorText: "text-indigo-700",
      colorBorder: "border-indigo-500",
      badgeBg: "bg-indigo-600",
      services: [
        { id: "fukushi_yougu_jigyosho", name: "福祉用具貸与・販売事業所", desc: "緊急納品対応・取扱メーカー・住宅改修兼業・選定相談員", page: "fukushi_yougu.html", icon: "fa-wheelchair", bar: "bg-indigo-600", badge: "bg-indigo-100 text-indigo-800 border-indigo-200" }
      ]
    },
    {
      id: "jirei",
      title: "住宅改修事例集",
      subtitle: "写真付き Before/After 住宅改修・環境整備データベース",
      icon: "fa-camera-retro",
      colorBg: "bg-emerald-50",
      colorText: "text-emerald-700",
      colorBorder: "border-emerald-500",
      badgeBg: "bg-emerald-600",
      services: [
        { id: "jutaku_kaishu_jirei", name: "住宅改修・住環境整備 事例集", desc: "玄関・浴室・トイレ・廊下・スロープの写真＆費用事例", page: "jirei.html", icon: "fa-camera-retro", bar: "bg-emerald-600", badge: "bg-emerald-100 text-emerald-800 border-emerald-200" }
      ]
    }
  ];

  // 旧データのサービス種別名・IDを新しいサービス種別IDへ自動変換
  const LEGACY_MAP = {
    "home_care": "houmon_kaigo", "訪問介護": "houmon_kaigo",
    "home_nursing": "houmon_kango", "訪問看護": "houmon_kango",
    "home_rehab": "houmon_rehab", "訪問リハビリ": "houmon_rehab", "訪問リハビリテーション": "houmon_rehab",
    "home_bathing": "houmon_nyuyoku", "houmon_nyuyoku": "houmon_nyuyoku", "訪問入浴": "houmon_nyuyoku", "訪問入浴介護": "houmon_nyuyoku",
    "day_service": "tsusho_kaigo", "通所介護": "tsusho_kaigo", "通所介護（デイサービス）※地密含む": "tsusho_kaigo",
    "day_care": "tsusho_rehab", "通所リハビリ": "tsusho_rehab", "通所リハビリ（デイケア）": "tsusho_rehab",
    "shokibo": "shokibo_kantaki", "kan_shokibo": "shokibo_kantaki", "小規模多機能": "shokibo_kantaki", "看護小規模多機能": "shokibo_kantaki",
    "kyotaku_shien": "kyotaku_shien", "居宅介護支援": "kyotaku_shien", "居宅介護支援事業所": "kyotaku_shien",
    "medical_guidance": "kyotaku_ryoyo", "kyotaku_ryoyo": "kyotaku_ryoyo", "居宅療養管理指導": "kyotaku_ryoyo", "訪問診療": "kyotaku_ryoyo", "訪問歯科": "kyotaku_ryoyo", "薬局": "kyotaku_ryoyo",
    "tokuyou": "tokuyou", "特別養護老人ホーム": "tokuyou",
    "rouken": "rouken", "老健": "rouken", "介護老人保健施設": "rouken",
    "yuuryou_home": "yuuryou_home", "有料老人ホーム": "yuuryou_home", "住宅型有料老人ホーム": "yuuryou_home", "介護付き有料老人ホーム": "yuuryou_home",
    "group_home": "group_home", "グループホーム": "group_home",
    "care_house": "care_keihi", "keihi_home": "care_keihi", "seikatsu_shien_house": "care_keihi", "ケアハウス": "care_keihi", "軽費老人ホーム": "care_keihi",
    "transport_support": "isou_taxi", "isou_shien": "isou_taxi", "kaigo_fukushi_taxi": "isou_taxi", "移送支援": "isou_taxi", "介護福祉タクシー": "isou_taxi",
    "meal_delivery": "haishoku", "配食サービス": "haishoku", "配食": "haishoku",
    "shopping_delivery": "kaimono_jihi", "self_pay_proxy": "kaimono_jihi", "買い物支援": "kaimono_jihi", "自費代行サービス": "kaimono_jihi",
    "welfare_equip": "fukushi_yougu_jigyosho", "fukushi_yougu": "fukushi_yougu_jigyosho", "福祉用具貸与": "fukushi_yougu_jigyosho"
  };

  const AREAS = [
    "大浦", "小島", "桜馬場", "片淵", "戸町", "土井首", "深堀", "南部",
    "江平", "西浦上", "緑が丘", "淵", "小江原", "西部", "岩屋", "滑石",
    "東長崎", "日見", "北部", "中央エリア", "大浦・南山手エリア",
    "小ヶ倉・土井首エリア", "浦上・滑石エリア", "西浦上・三川エリア",
    "東長崎エリア", "茂木・日見エリア", "外海・三重・琴海エリア", "長与・時津エリア"
  ];

  function resolveService(rawType) {
    const raw = String(rawType || "").trim();
    const mappedId = LEGACY_MAP[raw] || raw;
    for (const major of MAJOR_CATEGORIES) {
      const sub = major.services.find(s => s.id === mappedId || s.name === raw);
      if (sub) {
        return { major, sub };
      }
    }
    return {
      major: MAJOR_CATEGORIES[2],
      sub: MAJOR_CATEGORIES[2].services[2]
    };
  }

  window.CARENAVI_CONFIG = {
    GAS_API_URL: GAS_URL_VALUE,
    GAS_WEB_APP_URL: GAS_URL_VALUE,
    STORAGE_KEY: "carenavi_facilities_v2",
    LEGACY_STORAGE_KEY: "carenavi_facilities_v1",
    CASES_STORAGE_KEY: "carenavi_cases_v1",
    FONT_SIZE_KEY: "carenavi_fontsize_v1",
    MAJOR_CATEGORIES,
    LEGACY_MAP,
    AREAS,
    resolveService
  };
  window.CARE_NAVI_CONFIG = window.CARENAVI_CONFIG;
  window.GAS_URL = GAS_URL_VALUE;
})();
