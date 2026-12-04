// =========================================================================
// ケアナビ Pro 共通設定ファイル (config.js)
// ・医療・薬局・歯科 3分割（病院・診療所 / 薬局 / 歯科）完全対応
// ・旧 clinic_pharmacy データをすべて「薬局」＋「居宅療養管理指導」チェック済へ自動移行
// =========================================================================
window.CARENAVI_CONFIG = {
  // Google Apps Script WebアプリURL（ご自身のデプロイURLを設定してください）
  GAS_API_URL: "https://script.google.com/macros/s/AKfycbz_placeholder_replace_with_yours/exec",
  STORAGE_KEY: "carenavi_pro_facilities_v2",
  LEGACY_STORAGE_KEY: "carenavi_pro_facilities_v1",
  RESIDENCE_KEY: "carenavi_pro_residence_v1",
  DRIVE_CACHE_KEY: "carenavi_pro_drive_cache_v1",

  // 長崎市 地区区分
  NAGASAKI_AREAS: [
    "中央地区（駅前・大波止・銅座・新大工・愛宕・小島・茂木等）",
    "北部地区（住吉・昭和・西浦上・滑石・葉山・横尾・時津方面等）",
    "東部地区（矢上・東長崎・古賀・戸石・日見・網場等）",
    "南部地区（戸町・小ヶ倉・土井首・深堀・香焼・野母崎等）",
    "西部地区（稲佐・飽の浦・福田・小江原・式見・外海等）",
    "琴海・三重地区（三重・京泊・畝刈・琴海・長浦等）",
    "市外・その他"
  ],

  // 大分類・中分類サービス定義
  MAJOR_CATEGORIES: [
    {
      id: "zaitaku",
      title: "在宅系サービス",
      badgeBg: "bg-teal-600",
      colorText: "text-teal-700",
      colorBg: "bg-teal-50",
      colorBorder: "border-teal-200",
      services: [
        {
          id: "houmon_kaigo",
          name: "訪問介護",
          page: "houmon_kaigo.html",
          icon: "fa-hands-holding-circle",
          desc: "身体介護・生活援助・通院乗降・夜間対応型・定期巡回型・自費料金",
          badge: "bg-teal-50 text-teal-800 border-teal-200",
          bar: "bg-teal-500"
        },
        {
          id: "houmon_nyuyoku",
          name: "訪問入浴介護",
          page: "houmon_nyuyoku.html",
          icon: "fa-bath",
          desc: "移動入浴車での居宅入浴介助・看護師同行・医療ケア対応",
          badge: "bg-cyan-50 text-cyan-800 border-cyan-200",
          bar: "bg-cyan-500"
        },
        {
          id: "houmon_kango",
          name: "訪問看護",
          page: "houmon_kango.html",
          icon: "fa-user-nurse",
          desc: "緊急時訪問看護・ターミナルケア・精神科訪問看護・医療処置対応",
          badge: "bg-rose-50 text-rose-800 border-rose-200",
          bar: "bg-rose-500"
        },
        {
          id: "houmon_rehab",
          name: "訪問リハビリ",
          page: "houmon_rehab.html",
          icon: "fa-person-walking-with-cane",
          desc: "PT・OT・STによる在宅リハビリ・住宅改修/福祉用具助言",
          badge: "bg-amber-50 text-amber-800 border-amber-200",
          bar: "bg-amber-500"
        },
        {
          id: "day_service",
          name: "通所介護（デイ）",
          page: "day_service.html",
          icon: "fa-sun",
          desc: "定員規模・入浴設備（個浴/特殊/機械/リフト）・認知症対応・延長",
          badge: "bg-orange-50 text-orange-800 border-orange-200",
          bar: "bg-orange-500"
        },
        {
          id: "day_rehab",
          name: "通所リハビリ（デイケア）",
          page: "day_rehab.html",
          icon: "fa-dumbbell",
          desc: "短時間/長時間リハビリ・定員規模・入浴設備・専門職配置",
          badge: "bg-lime-50 text-lime-800 border-lime-200",
          bar: "bg-lime-600"
        },
        {
          id: "short_stay",
          name: "短期入所（ショート）",
          page: "short_stay.html",
          icon: "fa-bed",
          desc: "生活介護・療養介護・居室タイプ・居室内トイレ・食費/滞在費・空き状況",
          badge: "bg-purple-50 text-purple-800 border-purple-200",
          bar: "bg-purple-500"
        },
        {
          id: "fukushi_yougu",
          name: "福祉用具貸与・販売",
          page: "fukushi_yougu.html",
          icon: "fa-wheelchair",
          desc: "車いす・特殊寝台・歩行器・住宅改修・緊急搬入対応",
          badge: "bg-blue-50 text-blue-800 border-blue-200",
          bar: "bg-blue-500"
        }
      ]
    },
    {
      id: "shisetsu",
      title: "施設・居住系サービス",
      badgeBg: "bg-indigo-600",
      colorText: "text-indigo-700",
      colorBg: "bg-indigo-50",
      colorBorder: "border-indigo-200",
      services: [
        {
          id: "tokuyou",
          name: "特別養護老人ホーム",
          page: "tokuyou.html",
          icon: "fa-building-user",
          desc: "ユニット型個室・従来型個室・多床室・食費/居住費・待機目安",
          badge: "bg-indigo-50 text-indigo-800 border-indigo-200",
          bar: "bg-indigo-500"
        },
        {
          id: "rouken",
          name: "介護老人保健施設",
          page: "rouken.html",
          icon: "fa-hospital-user",
          desc: "在宅復帰強化・リハビリ体制・居室タイプ・食費/居住費",
          badge: "bg-violet-50 text-violet-800 border-violet-200",
          bar: "bg-violet-500"
        },
        {
          id: "kaigo_iryouin",
          name: "介護医療院",
          page: "kaigo_iryouin.html",
          icon: "fa-heart-pulse",
          desc: "長期療養・医療処置（喀痰吸引・経管栄養・看取り）・居室・費用",
          badge: "bg-pink-50 text-pink-800 border-pink-200",
          bar: "bg-pink-500"
        },
        {
          id: "group_home",
          name: "グループホーム",
          page: "group_home.html",
          icon: "fa-house-chimney-user",
          desc: "認知症対応型共同生活介護・ユニット数・家賃/食費/管理費・飲酒/喫煙/生保",
          badge: "bg-amber-50 text-amber-800 border-amber-200",
          bar: "bg-amber-500"
        },
        {
          id: "yuuryou_roujin",
          name: "有料老人ホーム・サ高住",
          page: "yuuryou_roujin.html",
          icon: "fa-hotel",
          desc: "住宅型・サ高住・介護付き・連絡先2枠・保証人条件・月額費用・飲酒/喫煙/生保",
          badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
          bar: "bg-emerald-500"
        },
        {
          id: "keihi_roujin",
          name: "軽費老人ホーム・ケアハウス",
          page: "keihi_roujin.html",
          icon: "fa-house-medical",
          desc: "自立/特定施設・所得階層別料金・居室設備・生活保護相談",
          badge: "bg-teal-50 text-teal-800 border-teal-200",
          bar: "bg-teal-500"
        }
      ]
    },
    {
      id: "sonota",
      title: "医療・薬局・歯科・地域支援",
      badgeBg: "bg-sky-600",
      colorText: "text-sky-700",
      colorBg: "bg-sky-50",
      colorBorder: "border-sky-200",
      services: [
        {
          id: "byouin_shinryojo",
          name: "病院・診療所",
          page: "byouin_shinryojo.html",
          icon: "fa-hospital",
          desc: "居宅療養管理指導（医師）・訪問診療・往診・対応診療科目・病床数",
          badge: "bg-sky-50 text-sky-800 border-sky-200",
          bar: "bg-sky-500"
        },
        {
          id: "yakkyoku",
          name: "薬局",
          page: "yakkyoku.html",
          icon: "fa-prescription-bottle-medical",
          desc: "居宅療養管理指導（薬剤師）・在宅訪問服薬指導・お薬配達・無菌調剤",
          badge: "bg-emerald
