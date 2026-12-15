// =========================================================================
// ケアナビ Pro 共通設定ファイル (config.js)
// ※ 長崎市 介護・医療・地域資源 統合プラットフォーム
// ※ Google Drive 画像URL正規化・段階フォールバック対応
// =========================================================================
(function () {
  const GAS_API_URL =
    "https://script.google.com/macros/s/AKfycbzg42vJ0q8-7kY7yL3w3f2d0M5x3d4K5e6F7g8H9i0J1k2L3m4N5o6P7q8R9s0T1u2V3w4X5y6Z7a8B9c0/exec";

  const AREAS = [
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
    "長与・時津",
    "他"
  ];

  const MAJOR_CATEGORIES = [
    {
      id: "kyotaku",
      title: "在宅系サービス",
      colorText: "text-teal-700",
      services: [
        {
          id: "home_care",
          name: "訪問介護（ホームヘルプ）",
          desc: "自宅を訪問し、身体介護や生活援助を行うサービス",
          page: "zaitaku.html?service=home_care",
          icon: "fa-house-medical",
          bar: "bg-teal-600",
          badge: "bg-teal-50 text-teal-800 border-teal-200"
        },
        {
          id: "home_bathing",
          name: "訪問入浴介護",
          desc: "浴槽を搬入し、自宅での入浴介助を行うサービス",
          page: "zaitaku.html?service=home_bathing",
          icon: "fa-bath",
          bar: "bg-cyan-600",
          badge: "bg-cyan-50 text-cyan-800 border-cyan-200"
        },
        {
          id: "home_nursing",
          name: "訪問看護",
          desc: "看護師等が自宅を訪問し、療養上の世話や診療補助を行うサービス",
          page: "zaitaku.html?service=home_nursing",
          icon: "fa-user-nurse",
          bar: "bg-sky-600",
          badge: "bg-sky-50 text-sky-800 border-sky-200"
        },
        {
          id: "home_rehab",
          name: "訪問リハビリテーション",
          desc: "理学療法士等が自宅を訪問し、自立支援のリハビリを行うサービス",
          page: "zaitaku.html?service=home_rehab",
          icon: "fa-person-walking",
          bar: "bg-emerald-600",
          badge: "bg-emerald-50 text-emerald-800 border-emerald-200"
        },
        {
          id: "day_service",
          name: "通所介護（デイサービス）",
          desc: "日帰り施設で食事・入浴・機能訓練・レクリエーションを行うサービス",
          page: "zaitaku.html?service=day_service",
          icon: "fa-sun",
          bar: "bg-amber-600",
          badge: "bg-amber-50 text-amber-800 border-amber-200"
        },
        {
          id: "day_rehab",
          name: "通所リハビリテーション（デイケア）",
          desc: "医療機関や介護老人保健施設等で専門的なリハビリを行う日帰りサービス",
          page: "zaitaku.html?service=day_rehab",
          icon: "fa-dumbbell",
          bar: "bg-orange-600",
          badge: "bg-orange-50 text-orange-800 border-orange-200"
        },
        {
          id: "short_stay",
          name: "短期入所生活介護（ショートステイ）",
          desc: "短期間施設に宿泊し、入浴・排泄・食事等の介護や機能訓練を受けるサービス",
          page: "zaitaku.html?service=short_stay",
          icon: "fa-bed",
          bar: "bg-indigo-600",
          badge: "bg-indigo-50 text-indigo-800 border-indigo-200"
        },
        {
          id: "care_management",
          name: "居宅介護支援（ケアマネ事業所）",
          desc: "ケアプラン作成やサービス事業所との連絡調整を行う事業所",
          page: "zaitaku.html?service=care_management",
          icon: "fa-clipboard-list",
          bar: "bg-violet-600",
          badge: "bg-violet-50 text-violet-800 border-violet-200"
        }
      ]
    },
    {
      id: "shisetsu",
      title: "施設・住まい系サービス",
      colorText: "text-indigo-700",
      services: [
        {
          id: "yuuryou_home",
          name: "有料老人ホーム",
          desc: "介護付・住宅型・健康型などの民間高齢者向け住まい",
          page: "shisetsu.html?service=yuuryou_home",
          icon: "fa-building",
          bar: "bg-indigo-600",
          badge: "bg-indigo-50 text-indigo-800 border-indigo-200"
        },
        {
          id: "tokuyou",
          name: "特別養護老人ホーム（特養）",
          desc: "常時介護が必要で自宅での生活が困難な方向けの公的施設",
          page: "shisetsu.html?service=tokuyou",
          icon: "fa-hotel",
          bar: "bg-blue-700",
          badge: "bg-blue-50 text-blue-800 border-blue-200"
        },
        {
          id: "rouken",
          name: "介護老人保健施設（老健）",
          desc: "在宅復帰を目指してリハビリや医療・看護・介護を提供する施設",
          page: "shisetsu.html?service=rouken",
          icon: "fa-hospital-user",
          bar: "bg-cyan-700",
          badge: "bg-cyan-50 text-cyan-800 border-cyan-200"
        },
        {
          id: "group_home",
          name: "グループホーム（認知症対応型共同生活介護）",
          desc: "認知症の高齢者が少人数で共同生活を送りながら支援を受ける住まい",
          page: "shisetsu.html?service=group_home",
          icon: "fa-people-roof",
          bar: "bg-purple-600",
          badge: "bg-purple-50 text-purple-800 border-purple-200"
        },
        {
          id: "sakouju",
          name: "サービス付き高齢者向け住宅（サ高住）",
          desc: "安否確認や生活相談等のサービスを備えた高齢者向け賃貸住宅",
          page: "shisetsu.html?service=sakouju",
          icon: "fa-house-chimney-user",
          bar: "bg-teal-700",
          badge: "bg-teal-50 text-teal-800 border-teal-200"
        }
      ]
    },
    {
      id: "iryo",
      title: "医療・薬局系",
      colorText: "text-rose-700",
      services: [
        {
          id: "byouin_shinryojo",
          name: "病院・診療所",
          desc: "一般外来・入院・在宅医療・専門外来を行う医療機関",
          page: "shika.html?service=byouin_shinryojo",
          icon: "fa-hospital",
          bar: "bg-rose-600",
          badge: "bg-rose-50 text-rose-800 border-rose-200"
        },
        {
          id: "shika",
          name: "歯科・訪問歯科",
          desc: "外来歯科診療および居宅・施設への訪問歯科診療を行う歯科医院",
          page: "shika.html?service=shika",
          icon: "fa-tooth",
          bar: "bg-pink-600",
          badge: "bg-pink-50 text-pink-800 border-pink-200"
        },
        {
          id: "yakkyoku",
          name: "薬局・在宅薬学管理",
          desc: "調剤・服薬指導および居宅療養管理指導（在宅訪問）を行う薬局",
          page: "shika.html?service=yakkyoku",
          icon: "fa-pills",
          bar: "bg-emerald-700",
          badge: "bg-emerald-50 text-emerald-800 border-emerald-200"
        }
      ]
    },
    {
      id: "fukushi_yougu",
      title: "福祉用具・住宅改修",
      colorText: "text-amber-700",
      services: [
        {
          id: "fukushi_yougu_taiyo",
          name: "福祉用具貸与・販売",
          desc: "車いす・介護ベッド・歩行器等のレンタルおよび特定福祉用具販売",
          page: "sonota.html?service=fukushi_yougu_taiyo",
          icon: "fa-wheelchair",
          bar: "bg-amber-600",
          badge: "bg-amber-50 text-amber-800 border-amber-200"
        },
        {
          id: "jutaku_kaishu",
          name: "住宅改修・手すり施工",
          desc: "手すり設置・段差解消・スロープ等、介護保険住宅改修やリフォーム",
          page: "sonota.html?service=jutaku_kaishu",
          icon: "fa-hammer",
          bar: "bg-orange-700",
          badge: "bg-orange-50 text-orange-800 border-orange-200"
        }
      ]
    },
    {
      id: "sonota",
      title: "配食・介護タクシー・買い物/自費・地域資源",
      colorText: "text-emerald-700",
      services: [
        {
          id: "haishoku",
          name: "配食サービス",
          desc: "栄養バランスや嚥下・塩分等に配慮したお弁当・食事の宅配サービス",
          page: "sonota.html?service=haishoku",
          icon: "fa-utensils",
          bar: "bg-lime-700",
          badge: "bg-lime-50 text-lime-800 border-lime-200"
        },
        {
          id: "isou_taxi",
          name: "介護タクシー・福祉有償運送",
          desc: "車いす・ストレッチャー対応車両での通院・転院・外出移送サービス",
          page: "sonota.html?service=isou_taxi",
          icon: "fa-taxi",
          bar: "bg-yellow-600",
          badge: "bg-yellow-50 text-yellow-800 border-yellow-200"
        },
        {
          id: "kaimono_jihi",
          name: "買い物支援・自費代行・生活支援",
          desc: "買い物代行・移動販売・院内付添・家事/庭木手入れ・自費サービス",
          page: "sonota.html?service=kaimono_jihi",
          icon: "fa-basket-shopping",
          bar: "bg-emerald-600",
          badge: "bg-emerald-50 text-emerald-800 border-emerald-200"
        },
        {
          id: "chiiki_shigen",
          name: "地域資源・サロン・通いの場",
          desc: "地域包括支援センター・ふれあいサロン・認知症カフェ・社会資源",
          page: "sonota.html?service=chiiki_shigen",
          icon: "fa-handshake-angle",
          bar: "bg-teal-700",
          badge: "bg-teal-50 text-teal-800 border-teal-200"
        }
      ]
    },
    {
      id: "jirei",
      title: "住宅改修・福祉用具 事例集",
      colorText: "text-slate-700",
      services: [
        {
          id: "jirei_kaishu",
          name: "改修・福祉用具 事例集",
          desc: "長崎市内の住宅改修・福祉用具導入のビフォーアフター事例集",
          page: "jirei.html",
          icon: "fa-photo-film",
          bar: "bg-slate-700",
          badge: "bg-slate-100 text-slate-800 border-slate-300"
        }
      ]
    }
  ];

  const SERVICE_ALIAS_MAP = {
    home_care: "home_care",
    houmon_kaigo: "home_care",
    home_bathing: "home_bathing",
    houmon_nyuyoku: "home_bathing",
    home_nursing: "home_nursing",
    houmon_kango: "home_nursing",
    home_rehab: "home_rehab",
    houmon_riha: "home_rehab",
    day_service: "day_service",
    tsusho_kaigo: "day_service",
    day_rehab: "day_rehab",
    tsusho_riha: "day_rehab",
    short_stay: "short_stay",
    yuuryou_home: "yuuryou_home",
    tokuyou: "tokuyou",
    rouken: "rouken",
    group_home: "group_home",
    sakouju: "sakouju",
    byouin_shinryojo: "byouin_shinryojo",
    iryo_byoin: "byouin_shinryojo",
    shika: "shika",
    yakkyoku: "yakkyoku",
    fukushi_yougu_taiyo: "fukushi_yougu_taiyo",
    fukushi_yougu_hanbai: "fukushi_yougu_taiyo",
    jutaku_kaishu: "jutaku_kaishu",
    haishoku: "haishoku",
    haishoku_service: "haishoku",
    isou_taxi: "isou_taxi",
    kaigo_taxi: "isou_taxi",
    fukushi_taxi: "isou_taxi",
    kaimono_jihi: "kaimono_jihi",
    seikatsu_shien: "kaimono_jihi",
    jihi: "kaimono_jihi",
    jihi_service: "kaimono_jihi",
    sonota_seikatsu: "kaimono_jihi",
    chiiki_shigen: "chiiki_shigen",
    chiiki_salon: "chiiki_shigen",
    jirei_kaishu: "jirei_kaishu",
    jirei: "jirei_kaishu"
  };

  function normalizeServiceId(rawId) {
    const s = String(rawId || "").trim();
    if (!s) return "";
    return SERVICE_ALIAS_MAP[s] || s;
  }

  function resolveService(rawId) {
    const canonical = normalizeServiceId(rawId);
    for (const major of MAJOR_CATEGORIES) {
      for (const sub of major.services) {
        if (normalizeServiceId(sub.id) === canonical) {
          return { major, sub };
        }
      }
    }
    const fallbackMajor = MAJOR_CATEGORIES[0];
    const fallbackSub = fallbackMajor.services[0];
    return { major: fallbackMajor, sub: fallbackSub };
  }

  function getBucketByServiceId(rawId) {
    const { major } = resolveService(rawId);
    return major ? major.id : "sonota";
  }

  function getBucketStorageKey(bucket) {
    return `carenavi_facilities_v3_${bucket || "sonota"}`;
  }

  function getMastersStorageKey(bucket) {
    return `carenavi_masters_v3_${bucket || "sonota"}`;
  }

  function normalizeAreaName(area) {
    return String(area || "").trim();
  }

  // Google Drive のファイルIDを抽出
  function extractDriveFileId(rawUrl) {
    const s = String(rawUrl || "").trim();
    if (!s) return "";
    const m1 = s.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
    if (m1 && m1[1]) return m1[1];
    const m2 = s.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
    if (m2 && m2[1]) return m2[1];
    const m3 = s.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    if (m3 && m3[1]) return m3[1];
    if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
    return "";
  }

  // 画像URLを表示用URLへ正規化（data: / http(s) / Drive ID 対応）
  function resolveImageUrl(rawUrl, size = "w1200") {
    const s = String(rawUrl || "").trim();
    if (!s) return "";
    if (s.startsWith("data:") || s.startsWith("blob:")) return s;
    const fileId = extractDriveFileId(s);
    if (fileId) {
      return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=${encodeURIComponent(size)}`;
    }
    return s;
  }

  // 段階的フォールバック：thumbnail → lh3 → uc?export=view → プレースホルダー
  function handleImageError(imgEl, rawUrl) {
    if (!imgEl) return;
    const step = parseInt(imgEl.dataset.fbStep || "0", 10);
    const srcRaw = rawUrl || imgEl.dataset.rawUrl || imgEl.src || "";
    const fileId = extractDriveFileId(srcRaw);

    if (fileId) {
      if (step === 0) {
        imgEl.dataset.fbStep = "1";
        imgEl.src = `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=w1200`;
        return;
      }
      if (step === 1) {
        imgEl.dataset.fbStep = "2";
        imgEl.src = `https://drive.google.com/uc?export=view&id=${encodeURIComponent(fileId)}`;
        return;
      }
    }

    imgEl.dataset.fbStep = "99";
    imgEl.onerror = null;
    imgEl.src =
      "data:image/svg+xml;charset=UTF-8," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360">
          <rect width="600" height="360" fill="#f1f5f9"/>
          <text x="300" y="175" text-anchor="middle" fill="#64748b" font-family="sans-serif" font-size="18" font-weight="bold">画像を読み込めませんでした</text>
          <text x="300" y="205" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="13">Google Driveの共有設定・URLをご確認ください</text>
        </svg>`
      );
  }

  window.CARENAVI_CONFIG = {
    GAS_API_URL,
    AREAS,
    MAJOR_CATEGORIES,
    normalizeServiceId,
    resolveService,
    getBucketByServiceId,
    getBucketStorageKey,
    getMastersStorageKey,
    normalizeAreaName,
    extractDriveFileId,
    resolveImageUrl,
    handleImageError
  };
})();
