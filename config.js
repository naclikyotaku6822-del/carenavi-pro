// =========================================================================
// ケアナビ Pro 共通設定・6大分類＆サービス種別マスター定義 (config.js)
// =========================================================================
(function () {
  const GAS_URL_VALUE = "https://script.google.com/macros/s/AKfycbw6E2nuGsNkNoCXZ4zxiGgVpcjsYtoD-6_YzZnlLYDdVFYLIwOB1h-LdeNOMqtJ9Bga9g/exec";

  const BUCKETS = [
    "kyotaku",
    "iryo_byoin",
    "shisetsu",
    "sonota",
    "fukushi_yougu",
    "jirei"
  ];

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
        { id: "houmon_kaigo", name: "訪問介護", desc: "早朝夜間・夜間対応型・定期巡回型・土日祝営業・自費料金", page: "houmon_kaigo.html", icon: "fa-hands-holding-child", bar: "bg-sky-500", badge: "bg-sky-100 text-sky-800 border-sky-200" },
        { id: "houmon_kango", name: "訪問看護", desc: "医療処置・24時間緊急対応・看取り・精神科訪問看護", page: "houmon_kango.html", icon: "fa-user-nurse", bar: "bg-rose-500", badge: "bg-rose-100 text-rose-800 border-rose-200" },
        { id: "houmon_rehab", name: "訪問リハビリ", desc: "PT/OT/ST配置・退院直後集中リハ・指示書連携", page: "houmon_rehab.html", icon: "fa-person-walking-with-cane", bar: "bg-indigo-500", badge: "bg-indigo-100 text-indigo-800 border-indigo-200" },
        { id: "houmon_nyuyoku", name: "訪問入浴", desc: "特殊浴槽・看護職員同行・シーツ貸出・医療処置対応", page: "houmon_nyuyoku.html", icon: "fa-bath", bar: "bg-cyan-600", badge: "bg-cyan-100 text-cyan-800 border-cyan-200" },
        { id: "tsusho_kaigo", name: "通所介護（デイサービス）", desc: "一般型・地域密着型・認知症対応・機械浴・個別機能訓練", page: "tsusho_kaigo.html", icon: "fa-sun", bar: "bg-emerald-500", badge: "bg-emerald-100 text-emerald-800 border-emerald-200" },
        { id: "tsusho_rehab", name: "通所リハビリ（デイケア）", desc: "短時間リハ・定員規模・入浴設備・PT/OT/ST・看護師", page: "tsusho_rehab.html", icon: "fa-dumbbell", bar: "bg-green-600", badge: "bg-green-100 text-green-800 border-green-200" },
        { id: "shokibo_kantaki", name: "小規模多機能・看多機", desc: "通い・泊まり・訪問の柔軟対応・医療ニーズ受入", page: "shokibo_kantaki.html", icon: "fa-arrows-spin", bar: "bg-orange-500", badge: "bg-orange-100 text-orange-800 border-orange-200" },
        { id: "kyotaku_shien", name: "居宅介護支援事業所", desc: "特定事業所加算・主任ケアマネ・新規受入・看取り実績", page: "kyotaku_shien.html", icon: "fa-clipboard-user", bar: "bg-teal-600", badge: "bg-teal-100 text-teal-800 border-teal-200" }
      ]
    },
    {
      id: "iryo_byoin",
      title: "医療機関・歯科・薬局",
      subtitle: "病院・診療所・訪問診療・訪問歯科・在宅対応薬局",
      icon: "fa-stethoscope",
      colorBg: "bg-blue-50",
      colorText: "text-blue-700",
      colorBorder: "border-blue-500",
      badgeBg: "bg-blue-600",
      services: [
        { id: "byouin_shinryojo", name: "病院・診療所（訪問診療・往診）", desc: "定期訪問診療・緊急往診・24時間体制・在宅看取り・病床情報", page: "byouin_shinryojo.html", icon: "fa-stethoscope", bar: "bg-blue-600", badge: "bg-blue-100 text-blue-800 border-blue-200" },
        { id: "shika", name: "歯科（訪問歯科・口腔ケア）", desc: "ポータブル機器往診・嚥下内視鏡（VE）・義歯作製修理・口腔リハ", page: "shika.html", icon: "fa-tooth", bar: "bg-cyan-600", badge: "bg-cyan-100 text-cyan-800 border-cyan-200" },
        { id: "yakkyoku", name: "薬局（在宅訪問・居宅療養管理指導）", desc: "在宅訪問服薬指導・無菌調剤・麻薬対応・一包化・カレンダー配薬", page: "yakkyoku.html", icon: "fa-prescription-bottle-medical", bar: "bg-emerald-600", badge: "bg-emerald-100 text-emerald-800 border-emerald-200" }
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
        { id: "kaigo_iryoin", name: "介護医療院", desc: "Ⅰ型・Ⅱ型・重度医療処置・ターミナルケア・生活施設機能", page: "kaigo_iryoin.html", icon: "fa-hospital-user", bar: "bg-indigo-600", badge: "bg-indigo-100 text-indigo-900 border-indigo-300" },
        { id: "yuuryou_home", name: "有料老人ホーム", desc: "介護付き・住宅型・サ高住・最低月額費用帯・生活保護受入", page: "yuuryou_home.html", icon: "fa-hotel", bar: "bg-rose-500", badge: "bg-rose-100 text-rose-900 border-rose-300" },
        { id: "group_home", name: "グループホーム", desc: "ユニット数・空室状況・BPSD対応・医療連携体制・看取り", page: "group_home.html", icon: "fa-people-roof", bar: "bg-emerald-600", badge: "bg-emerald-100 text-emerald-900 border-emerald-300" },
        { id: "care_keihi", name: "ケアハウス・軽費・養護・生活支援", desc: "特定施設/一般型・軽費・養護老人ホーム・所得階層別料金", page: "care_keihi.html", icon: "fa-house-chimney", bar: "bg-amber-500", badge: "bg-amber-100 text-amber-900 border-amber-300" },
        { id: "tanki_seikatsu", name: "短期入所生活介護（ショートステイ）", desc: "単独型/併設型・ユニット個室/従来型・居室内トイレ・緊急受入・送迎対応", page: "tanki_seikatsu.html", icon: "fa-bed", bar: "bg-violet-600", badge: "bg-violet-100 text-violet-900 border-violet-300" },
        { id: "tanki_ryoyo", name: "短期入所療養介護（医療型ショート）", desc: "老健/病院/診療所/介護医療院・医療処置・リハビリ・居室内トイレ・緊急受入", page: "tanki_ryoyo.html", icon: "fa-bed-pulse", bar: "bg-pink-600", badge: "bg-pink-100 text-pink-900 border-pink-300" }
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

  const LEGACY_MAP = {
    "home_care": "houmon_kaigo", "訪問介護": "houmon_kaigo",
    "home_nursing": "houmon_kango", "訪問看護": "houmon_kango",
    "home_rehab": "houmon_rehab", "訪問リハビリ": "houmon_rehab", "訪問リハビリテーション": "houmon_rehab",
    "home_bathing": "houmon_nyuyoku", "houmon_nyuyoku": "houmon_nyuyoku", "訪問入浴": "houmon_nyuyoku", "訪問入浴介護": "houmon_nyuyoku",
    "day_service": "tsusho_kaigo", "通所介護": "tsusho_kaigo", "通所介護（デイサービス）※地密含む": "tsusho_kaigo",
    "day_care": "tsusho_rehab", "day_rehab": "tsusho_rehab", "通所リハビリ": "tsusho_rehab", "通所リハビリ（デイケア）": "tsusho_rehab",
    "shokibo": "shokibo_kantaki", "kan_shokibo": "shokibo_kantaki", "小規模多機能": "shokibo_kantaki", "看護小規模多機能": "shokibo_kantaki",
    "kyotaku_shien": "kyotaku_shien", "居宅介護支援": "kyotaku_shien", "居宅介護支援事業所": "kyotaku_shien",
    "byoin_shinryojo": "byouin_shinryojo", "byouin_shinryojo": "byouin_shinryojo", "hospital": "byouin_shinryojo", "clinic": "byouin_shinryojo", "訪問診療": "byouin_shinryojo", "往診": "byouin_shinryojo", "病院": "byouin_shinryojo", "診療所": "byouin_shinryojo", "病院・診療所": "byouin_shinryojo", "病院・診療所（訪問診療・往診）": "byouin_shinryojo",
    "shika": "shika", "dental": "shika", "訪問歯科": "shika", "歯科": "shika", "歯科（訪問歯科・口腔ケア）": "shika",
    "medical_guidance": "yakkyoku", "kyotaku_ryoyo": "yakkyoku", "居宅療養管理指導": "yakkyoku",
    "yakkyoku": "yakkyoku", "pharmacy": "yakkyoku", "薬局": "yakkyoku", "調剤薬局": "yakkyoku", "在宅対応薬局": "yakkyoku", "薬局（在宅訪問・居宅療養管理指導）": "yakkyoku",
    "tokuyou": "tokuyou", "特別養護老人ホーム": "tokuyou",
    "rouken": "rouken", "老健": "rouken", "介護老人保健施設": "rouken",
    "kaigo_iryoin": "kaigo_iryoin", "介護医療院": "kaigo_iryoin", "Ⅰ型介護医療院": "kaigo_iryoin", "Ⅱ型介護医療院": "kaigo_iryoin",
    "yuuryou_home": "yuuryou_home", "yuryo_rojin": "yuuryou_home", "有料老人ホーム": "yuuryou_home", "住宅型有料老人ホーム": "yuuryou_home", "介護付き有料老人ホーム": "yuuryou_home", "サ高住": "yuuryou_home",
    "group_home": "group_home", "グループホーム": "group_home",
    "care_house": "care_keihi", "keihi_home": "care_keihi", "yougo_home": "care_keihi", "seikatsu_shien_house": "care_keihi", "ケアハウス": "care_keihi", "軽費老人ホーム": "care_keihi", "養護老人ホーム": "care_keihi",
    "short_stay_life": "tanki_seikatsu", "tanki_seikatsu": "tanki_seikatsu", "短期入所生活介護": "tanki_seikatsu", "ショートステイ": "tanki_seikatsu",
    "short_stay_medical": "tanki_ryoyo", "tanki_ryoyo": "tanki_ryoyo", "短期入所療養介護": "tanki_ryoyo", "医療型ショートステイ": "tanki_ryoyo",
    "transport_support": "isou_taxi", "isou_shien": "isou_taxi", "kaigo_fukushi_taxi": "isou_taxi", "移送支援": "isou_taxi", "介護福祉タクシー": "isou_taxi",
    "meal_delivery": "haishoku", "配食サービス": "haishoku", "配食": "haishoku",
    "shopping_delivery": "kaimono_jihi", "self_pay_proxy": "kaimono_jihi", "買い物支援": "kaimono_jihi", "自費代行サービス": "kaimono_jihi",
    "welfare_equip": "fukushi_yougu_jigyosho", "fukushi_yougu": "fukushi_yougu_jigyosho", "福祉用具貸与": "fukushi_yougu_jigyosho"
  };

  // 長崎市地域包括支援センター20圏域（R5.10.1現在準拠）＋長与・時津＋他
  const AREAS = [
    "大浦",
    "小島・茂木",
    "桜馬場",
    "片淵・長崎",
    "戸町・小ヶ倉",
    "土井首",
    "深堀・香焼",
    "南部",
    "江平・山里",
    "西浦上・三川",
    "緑が丘",
    "淵",
    "小江原・式見",
    "西部",
    "岩屋",
    "滑石・横尾",
    "東長崎",
    "日見・橘",
    "三重・外海",
    "琴海",
    "長与・時津",
    "他"
  ];

  const AREA_ALIAS_MAP = {
    "小島": "小島・茂木",
    "茂木": "小島・茂木",
    "片淵": "片淵・長崎",
    "長崎": "片淵・長崎",
    "戸町": "戸町・小ヶ倉",
    "小ヶ倉": "戸町・小ヶ倉",
    "小ケ倉": "戸町・小ヶ倉",
    "深堀": "深堀・香焼",
    "香焼": "深堀・香焼",
    "江平": "江平・山里",
    "山里": "江平・山里",
    "西浦上": "西浦上・三川",
    "三川": "西浦上・三川",
    "小江原": "小江原・式見",
    "式見": "小江原・式見",
    "滑石": "滑石・横尾",
    "横尾": "滑石・横尾",
    "日見": "日見・橘",
    "橘": "日見・橘",
    "北部": "三重・外海",
    "三重": "三重・外海",
    "外海": "三重・外海",
    "その他": "他",
    "市外": "他",
    "中央エリア": "片淵・長崎",
    "大浦・南山手エリア": "大浦",
    "小ヶ倉・土井首エリア": "戸町・小ヶ倉",
    "浦上・滑石エリア": "滑石・横尾",
    "西浦上・三川エリア": "西浦上・三川",
    "東長崎エリア": "東長崎",
    "茂木・日見エリア": "日見・橘",
    "外海・三重・琴海エリア": "三重・外海",
    "長与・時津エリア": "長与・時津"
  };

  function normalizeAreaName(rawArea) {
    const s = String(rawArea || "").trim();
    if (!s) return "";
    if (AREAS.includes(s)) return s;
    return AREA_ALIAS_MAP[s] || s;
  }

  const TOWN_TO_HOUKATSU = {
    "相生町": "大浦", "相川町": "小江原・式見", "青山町": "緑が丘", "赤首町": "三重・外海",
    "赤迫": "岩屋", "秋月町": "西部", "飽の浦町": "西部", "曙町": "淵",
    "旭町": "西部", "畝刈町": "三重・外海", "畦別当町": "西浦上・三川", "畦町": "三重・外海",
    "愛宕": "小島・茂木", "網場町": "日見・橘", "油木町": "緑が丘", "油屋町": "桜馬場",
    "家野町": "江平・山里", "伊王島町": "深堀・香焼", "飯香浦町": "小島・茂木", "以下宿町": "南部",
    "池島町": "三重・外海", "石神町": "江平・山里", "泉町": "西浦上・三川", "泉": "西浦上・三川",
    "出雲": "大浦", "伊勢町": "桜馬場", "磯道町": "土井首", "稲佐町": "淵",
    "稲田町": "大浦", "今博多町": "片淵・長崎", "伊良林": "桜馬場", "入船町": "西部",
    "岩川町": "江平・山里", "岩瀬道町": "西部", "岩見町": "淵", "岩屋町": "岩屋",
    "上田町": "大浦", "上野町": "江平・山里", "魚の町": "桜馬場", "現川町": "東長崎",
    "馬町": "片淵・長崎", "梅香崎町": "大浦", "上町": "片淵・長崎",
    "江川町": "土井首", "江戸町": "桜馬場", "江の浦町": "西部", "恵美須町": "片淵・長崎",
    "江平": "江平・山里", "エミネント葉山町": "岩屋", "江里町": "緑が丘",
    "扇町": "江平・山里", "大井手町": "片淵・長崎", "大浦東町": "大浦", "大浦町": "大浦",
    "大籠町": "深堀・香焼", "大崎町": "小島・茂木", "大園町": "滑石・横尾", "太田尾町": "小島・茂木",
    "大谷町": "西部", "大手": "西浦上・三川", "大鳥町": "西部", "大橋町": "江平・山里",
    "大浜町": "西部", "大宮町": "滑石・横尾", "大山町": "戸町・小ヶ倉", "岡町": "江平・山里",
    "桶屋町": "片淵・長崎", "音無町": "緑が丘", "尾上町": "片淵・長崎", "御船蔵町": "片淵・長崎",
    "かき道": "日見・橘", "柿泊町": "小江原・式見", "籠町": "大浦", "風頭町": "桜馬場",
    "樫山町": "三重・外海", "鍛冶屋町": "桜馬場", "春日町": "日見・橘", "片淵": "片淵・長崎",
    "勝山町": "片淵・長崎", "金堀町": "緑が丘", "金屋町": "片淵・長崎", "鹿尾町": "土井首",
    "樺島町": "片淵・長崎", "上浦町": "小江原・式見", "上大野町": "三重・外海", "上黒崎町": "三重・外海",
    "上小島": "小島・茂木", "上銭座町": "江平・山里", "上戸石町": "日見・橘", "上戸町": "戸町・小ヶ倉",
    "上西山町": "片淵・長崎", "神ノ島町": "西部", "蚊焼町": "南部", "川内町": "日見・橘",
    "川上町": "大浦", "川口町": "江平・山里", "川平町": "西浦上・三川", "川原町": "南部",
    "館内町": "大浦",
    "北浦町": "小島・茂木", "木鉢町": "西部", "京太郎町": "土井首", "京泊": "三重・外海",
    "琴海大平町": "琴海", "琴海尾戸町": "琴海", "琴海形上町": "琴海", "琴海戸根町": "琴海",
    "琴海戸根原町": "琴海", "琴海村松町": "琴海", "銀屋町": "桜馬場",
    "草住町": "土井首", "黒浜町": "南部",
    "毛井首町": "土井首", "けやき台町": "西浦上・三川",
    "麹屋町": "桜馬場", "興善町": "片淵・長崎", "神浦江川町": "三重・外海", "神浦扇山町": "三重・外海",
    "神浦上大中尾町": "三重・外海", "神浦北大中尾町": "三重・外海", "神浦下大中尾町": "三重・外海",
    "神浦上道徳町": "三重・外海", "神浦下道徳町": "三重・外海", "神浦口福町": "三重・外海",
    "神浦夏井町": "三重・外海", "神浦丸尾町": "三重・外海", "神浦向町": "三重・外海",
    "小浦町": "西部", "古賀町": "東長崎", "小ケ倉町": "戸町・小ヶ倉", "小ヶ倉町": "戸町・小ヶ倉",
    "国分町": "戸町・小ヶ倉", "小菅町": "戸町・小ヶ倉", "小瀬戸町": "西部", "小曽根町": "大浦",
    "五島町": "片淵・長崎", "木場町": "片淵・長崎", "小峰町": "江平・山里", "米山町": "土井首",
    "小江町": "西部", "小江原": "小江原・式見", "香焼町": "深堀・香焼",
    "幸町": "江平・山里", "界": "日見・橘", "栄町": "桜馬場", "竿浦町": "土井首",
    "坂本": "江平・山里", "桜木町": "小島・茂木", "さくらの里": "三重・外海",
    "桜馬場": "桜馬場", "桜町": "片淵・長崎", "三京町": "三重・外海", "三景台町": "小島・茂木",
    "三和町": "土井首",
    "椎の木町": "大浦", "塩浜町": "西部", "潮見町": "日見・橘", "式見町": "小江原・式見",
    "下町": "大浦", "清水町": "緑が丘", "下大野町": "三重・外海", "下黒崎町": "三重・外海",
    "下西山町": "片淵・長崎", "宿町": "日見・橘", "昭和": "西浦上・三川", "白鳥町": "緑が丘",
    "白木町": "小島・茂木", "城山町": "淵", "新小が倉": "戸町・小ヶ倉", "新小ヶ倉": "戸町・小ヶ倉",
    "新大工町": "桜馬場", "新戸町": "戸町・小ヶ倉", "ダイヤランド": "戸町・小ヶ倉",
    "新地町": "大浦", "新中川町": "桜馬場", "十人町": "大浦", "城栄町": "淵",
    "新牧野町": "三重・外海",
    "末石町": "土井首", "芒塚町": "日見・橘", "住吉台町": "西浦上・三川", "住吉町": "西浦上・三川",
    "諏訪町": "桜馬場",
    "銭座町": "江平・山里",
    "園田町": "小江原・式見",
    "大黒町": "片淵・長崎", "多以良町": "三重・外海", "高丘": "大浦", "高尾町": "江平・山里",
    "高島町": "深堀・香焼", "高城台": "東長崎", "高浜町": "南部", "高平町": "小島・茂木",
    "田上": "小島・茂木", "宝町": "江平・山里", "竹の久保町": "淵", "立岩町": "緑が丘",
    "立山": "片淵・長崎", "田手原町": "小島・茂木", "田中町": "東長崎", "玉園町": "片淵・長崎",
    "為石町": "南部",
    "筑後町": "片淵・長崎", "千々町": "小島・茂木", "千歳町": "西浦上・三川",
    "築町": "桜馬場", "辻町": "江平・山里", "つつじが丘": "東長崎", "椿が丘町": "南部",
    "鶴の尾町": "東長崎", "鶴見台": "土井首",
    "出来大工町": "片淵・長崎", "手熊町": "小江原・式見", "出島町": "桜馬場",
    "寺町": "桜馬場", "天神町": "江平・山里",
    "戸石町": "日見・橘", "土井首町": "土井首", "銅座町": "桜馬場", "藤田尾町": "南部",
    "常盤町": "大浦", "戸町": "戸町・小ヶ倉",
    "中川": "桜馬場", "中小島": "大浦", "中新町": "大浦", "中園町": "西浦上・三川",
    "中里町": "東長崎", "永田町": "三重・外海", "中町": "片淵・長崎", "長浦町": "琴海",
    "浪の平町": "大浦", "鳴滝": "桜馬場", "鳴見台": "三重・外海", "鳴見町": "三重・外海",
    "南越町": "南部",
    "賑町": "桜馬場", "西町": "緑が丘", "西海町": "琴海", "虹が丘町": "岩屋",
    "錦": "緑が丘", "西北町": "岩屋", "西小島": "大浦", "西琴平町": "大浦",
    "西坂町": "片淵・長崎", "西出津町": "三重・外海", "西立神町": "西部", "西泊町": "西部",
    "西山台": "西浦上・三川", "西山本町": "片淵・長崎", "西山": "片淵・長崎",
    "布巻町": "南部",
    "野母崎樺島町": "南部", "野母町": "南部",
    "橋口町": "江平・山里", "八郎岳町": "土井首", "八景町": "大浦", "花丘町": "西浦上・三川",
    "花園町": "緑が丘", "浜町": "桜馬場", "浜口町": "江平・山里", "浜平": "片淵・長崎",
    "早坂町": "小島・茂木", "葉山": "岩屋", "春木町": "淵", "晴海台町": "南部",
    "東町": "東長崎", "東小島町": "小島・茂木", "東琴平": "大浦", "東出津町": "三重・外海",
    "東立神町": "淵", "東古川町": "桜馬場", "東山手町": "大浦", "東山町": "大浦",
    "彦見町": "小島・茂木", "光町": "大浦", "日の出町": "土井首", "平瀬町": "西部",
    "平野町": "江平・山里", "平間町": "東長崎", "平山台": "土井首", "平山町": "土井首",
    "夫婦川町": "片淵・長崎", "深堀町": "深堀・香焼", "福田本町": "西部", "富士見町": "淵",
    "淵町": "淵", "船石町": "東長崎", "船大工町": "大浦", "古町": "片淵・長崎",
    "古川町": "桜馬場", "古河町": "大浦", "古道町": "土井首", "文教町": "西浦上・三川",
    "平和町": "江平・山里", "弁天町": "淵",
    "宝栄町": "淵", "豊洋台": "三重・外海", "北栄町": "滑石・横尾", "北陽町": "滑石・横尾",
    "星取": "大浦", "本河内": "桜馬場",
    "牧島町": "日見・橘", "牧野町": "小江原・式見", "松が枝町": "大浦", "松崎町": "三重・外海",
    "松原町": "東長崎", "松山町": "淵", "丸尾町": "西部", "丸山町": "大浦",
    "万才町": "片淵・長崎",
    "三重町": "三重・外海", "三重田町": "三重・外海", "三川町": "西浦上・三川",
    "見崎町": "小江原・式見", "水の浦町": "西部", "三ツ山町": "西浦上・三川",
    "緑町": "江平・山里", "緑が丘町": "緑が丘", "みなと坂": "西部", "南町": "大浦",
    "南が丘町": "大浦", "南山手町": "大浦", "三原": "西浦上・三川", "宮崎町": "南部",
    "宮摺町": "小島・茂木", "三芳町": "緑が丘",
    "向町": "小江原・式見",
    "目覚町": "江平・山里", "女の都": "西浦上・三川",
    "茂木町": "小島・茂木", "元町": "大浦", "本尾町": "江平・山里", "本石灰町": "大浦",
    "本原町": "江平・山里", "元船町": "片淵・長崎", "茂里町": "江平・山里",
    "八百屋町": "片淵・長崎", "矢上町": "東長崎", "八千代町": "片淵・長崎", "八つ尾町": "東長崎",
    "梁川町": "江平・山里", "柳谷町": "岩屋", "柳田町": "小島・茂木", "矢の平": "桜馬場",
    "八幡町": "片淵・長崎", "弥生町": "小島・茂木",
    "横尾": "滑石・横尾", "四杖町": "小江原・式見", "寄合町": "大浦", "万屋町": "桜馬場",
    "炉粕町": "片淵・長崎",
    "若草町": "緑が丘", "若竹町": "岩屋", "若葉町": "西浦上・三川", "脇岬町": "南部"
  };

  function toHalfWidthDigits(str) {
    return String(str || "").replace(/[０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0));
  }

  function detectHoukatsuByAddress(rawAddress) {
    const addr = toHalfWidthDigits(rawAddress).replace(/\s+/g, "");
    if (!addr) return "";

    if (addr.includes("長与町") || addr.includes("時津町")) {
      return "長与・時津";
    }

    const chomeRules = [
      { town: "城山台", re: /城山台\s*([0-9]+)/, map: c => (c === 1 ? "緑が丘" : "小江原・式見") },
      { town: "滑石", re: /滑石\s*([0-9]+)/, map: c => (c <= 2 ? "岩屋" : "滑石・横尾") },
      { town: "三原", re: /三原\s*([0-9]+)/, map: c => (c === 1 ? "江平・山里" : "西浦上・三川") }
    ];
    for (const rule of chomeRules) {
      if (addr.includes(rule.town)) {
        const m = addr.match(rule.re);
        if (m) {
          return rule.map(parseInt(m[1], 10));
        }
      }
    }

    const body = addr.replace(/^長崎県/, "").replace(/^長崎市/, "");
    const sortedTowns = Object.keys(TOWN_TO_HOUKATSU).sort((a, b) => b.length - a.length);

    for (const town of sortedTowns) {
      if (body.startsWith(town)) {
        return TOWN_TO_HOUKATSU[town];
      }
    }
    for (const town of sortedTowns) {
      if (body.includes(town)) {
        return TOWN_TO_HOUKATSU[town];
      }
    }

    return "他";
  }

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
      major: MAJOR_CATEGORIES[0],
      sub: MAJOR_CATEGORIES[0].services[0]
    };
  }

  function getBucketByServiceId(serviceId) {
    const resolved = resolveService(serviceId);
    const majorId = resolved && resolved.major ? resolved.major.id : "sonota";
    return BUCKETS.includes(majorId) ? majorId : "sonota";
  }

  function getBucketStorageKey(bucket) {
    const b = BUCKETS.includes(bucket) ? bucket : "sonota";
    return `carenavi_facilities_v3_${b}`;
  }

  window.CARENAVI_CONFIG = {
    GAS_API_URL: GAS_URL_VALUE,
    GAS_WEB_APP_URL: GAS_URL_VALUE,
    STORAGE_KEY: "carenavi_facilities_v2",
    LEGACY_STORAGE_KEY: "carenavi_facilities_v1",
    CASES_STORAGE_KEY: "carenavi_cases_v1",
    FONT_SIZE_KEY: "carenavi_fontsize_v1",
    BUCKETS,
    MAJOR_CATEGORIES,
    LEGACY_MAP,
    AREAS,
    AREA_ALIAS_MAP,
    TOWN_TO_HOUKATSU,
    normalizeAreaName,
    detectHoukatsuByAddress,
    resolveService,
    getBucketByServiceId,
    getBucketStorageKey
  };
  window.CARE_NAVI_CONFIG = window.CARENAVI_CONFIG;
  window.GAS_URL = GAS_URL_VALUE;
})();
