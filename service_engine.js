/* service_engine.js（完全版） */
(() => {
  "use strict";

  const DEFAULT_AREAS = [
    "中央", "東長崎", "浦上", "西浦上", "小島", "坂本",
    "淵・旭", "稲佐・大園", "土井首・小ヶ倉", "深堀・香焼",
    "三和・為石", "野母崎・脇岬", "外海", "琴海", "他"
  ];

  const CLINIC_SCHEDULE_SERVICES = [
    "byouin_shinryojo", "iryo_byoin", "shika",
    "hospital", "clinic", "dental"
  ];

  const MATRIX_DAYS = ["月", "火", "水", "木", "金", "土"];
  const MATRIX_CELL_STATES = ["○", "休診", "予約", "—"];

  const MONTHLY_FEE_MIN_KEY = "monthlyFeeMin";
  const MONTHLY_FEE_MAX_KEY = "monthlyFeeMax";

  const COST_BAND_OPTIONS = [
    "〜10万円",
    "10万〜15万円",
    "15万〜20万円",
    "20万円〜"
  ];

  const KAIMONO_SUPPORT_OPTIONS = [
    "買い物同行",
    "買い物代行",
    "生活支援",
    "自費サービス"
  ];

  const LEGACY_SUPPORT_KIND_MAP = {
    "買い物同行・代行": ["買い物同行", "買い物代行"],
    "買い物同行/代行": ["買い物同行", "買い物代行"],
    "外出・通院・買い物同行": ["買い物同行", "生活支援"],
    "家事・生活援助": ["生活支援"],
    "見守り・安否確認": ["生活支援"],
    "その他自費・家事": ["自費サービス"]
  };

  const MEDICAL_CARE_FIELD_KEY = "medicalCareItems";
  const MEDICAL_CARE_FREE_KEY = "medicalCareOtherText";
  const MEDICAL_CARE_LABEL = "対応可能な医療処置・管理";
  const MEDICAL_CARE_OTHER_LABEL = "その他（自由記入）";

  const MEDICAL_CARE_OPTIONS = [
    "点滴・中心静脈栄養（IVH）",
    "経管栄養（胃ろう・経鼻）",
    "在宅酸素療法（HOT）",
    "人工呼吸器管理",
    "気管切開管理",
    "喀痰吸引（吸引器・ネブライザー）",
    "導尿・膀胱留置カテーテル・ストーマ管理",
    "インスリン・血糖測定",
    "疼痛管理・麻薬使用",
    "ターミナルケア・看取り対応"
  ];

  const MEDICAL_CARE_ALIAS_MAP = {
    "点滴": "点滴・中心静脈栄養（IVH）",
    "中心静脈栄養": "点滴・中心静脈栄養（IVH）",
    "IVH": "点滴・中心静脈栄養（IVH）",
    "経管栄養": "経管栄養（胃ろう・経鼻）",
    "胃ろう": "経管栄養（胃ろう・経鼻）",
    "経鼻": "経管栄養（胃ろう・経鼻）",
    "在宅酸素": "在宅酸素療法（HOT）",
    "在宅酸素療法": "在宅酸素療法（HOT）",
    "HOT": "在宅酸素療法（HOT）",
    "人工呼吸器": "人工呼吸器管理",
    "気管切開": "気管切開管理",
    "喀痰吸引": "喀痰吸引（吸引器・ネブライザー）",
    "吸引": "喀痰吸引（吸引器・ネブライザー）",
    "ネブライザー": "喀痰吸引（吸引器・ネブライザー）",
    "導尿": "導尿・膀胱留置カテーテル・ストーマ管理",
    "膀胱留置カテーテル": "導尿・膀胱留置カテーテル・ストーマ管理",
    "カテーテル": "導尿・膀胱留置カテーテル・ストーマ管理",
    "ストーマ": "導尿・膀胱留置カテーテル・ストーマ管理",
    "インスリン": "インスリン・血糖測定",
    "血糖測定": "インスリン・血糖測定",
    "疼痛管理": "疼痛管理・麻薬使用",
    "麻薬": "疼痛管理・麻薬使用",
    "ターミナルケア": "ターミナルケア・看取り対応",
    "ターミナル": "ターミナルケア・看取り対応",
    "看取り": "ターミナルケア・看取り対応"
  };

  const NO_MEDICAL_CARE_SERVICE_IDS = [
    "haishoku", "haishoku_service",
    "isou_taxi", "kaigo_taxi", "fukushi_taxi",
    "kaimono_jihi", "seikatsu_shien", "jihi", "jihi_service", "sonota_seikatsu", "sonota",
    "chiiki_shigen", "chiiki_salon",
    "fukushi_yougu", "fukushi_yougu_taiyo", "fukushi_yougu_hanbai", "jutaku_kaishu"
  ];

  const NO_MEDICAL_CARE_BUCKETS = [
    "sonota", "fukushi_yougu", "jirei"
  ];

  const MEDICAL_DEPARTMENT_FILTER_GROUP = {
    key: "departments",
    label: "診療科目",
    mode: "OR",
    options: [
      "内科", "呼吸器内科", "循環器内科", "消化器内科", "血液内科",
      "腎臓内科", "内分泌・代謝内科", "脳神経内科", "糖尿病内科", "アレルギー科",
      "感染症内科", "心療内科", "精神科", "神経科", "小児科",
      "外科", "呼吸器外科", "心臓血管外科", "乳腺外科", "消化器外科",
      "整形外科", "形成外科", "美容外科", "脳神経外科", "皮膚科",
      "泌尿器科", "産婦人科", "眼科", "耳鼻咽喉科", "気管食道科",
      "リハビリテーション科", "放射線科", "麻酔科", "救急科",
      "歯科", "矯正歯科", "小児歯科", "歯科口腔外科",
      "訪問診療・往診", "在宅医療・訪問診療", "訪問歯科診療",
      "健康診断・人間ドック", "予防接種"
    ]
  };

  const DEPARTMENT_ALIAS_MAP = {
    "神経内科": "脳神経内科",
    "脳内科": "脳神経内科",
    "内分泌内科": "内分泌・代謝内科",
    "代謝内科": "内分泌・代謝内科",
    "糖尿病・内分泌内科": "糖尿病内科",
    "耳鼻科": "耳鼻咽喉科",
    "リハビリ": "リハビリテーション科",
    "口腔外科": "歯科口腔外科",
    "訪問診療": "訪問診療・往診",
    "往診": "訪問診療・往診",
    "在宅医療": "在宅医療・訪問診療",
    "訪問歯科": "訪問歯科診療",
    "健診": "健康診断・人間ドック",
    "人間ドック": "健康診断・人間ドック"
  };

  const HOUKATSU_ADDRESS_RULES = [
    { area: "中央", keywords: ["銅座町", "本石灰町", "船大工町", "鍛冶屋町", "油屋町", "浜町", "東古川町", "万屋町", "観光通", "築町", "出島町", "常盤町", "梅香崎町", "松が枝町", "大浦町", "南山手町", "東山手町", "浪の平町", "相生町", "上町", "桜馬場", "伊良林", "新大工町", "伊勢町", "寺町", "勝山町", "八幡町", "万才町", "興善町", "栄町", "銀屋町", "本紺屋町", "古川町", "魚の町", "樺島町", "五島町", "大黒町", "恵美須町", "玉園町", "中町", "西中町", "江戸町", "籠町", "麹屋町", "磨屋町", "西古川町", "出来大工町", "今博多町", "古町", "桶屋町", "本河内", "中川", "西山", "立山", "風頭町", "台場町", "館内町", "上西山町", "西坂町", "宝町", "茂里町", "幸町", "大宮町", "銭座町", "梁川町", "尾上町", "八千代町", "岩川町", "旭町", "岡町", "平野町", "浜口町", "住吉町", "川口町", "若草町", "本原町", "三原町", "緑町", "泉町", "城山町", "白鳥町", "坂本", "上野町", "水の浦町", "橋口町", "江平", "文教町", "油木町", "千歳町", "虹が丘町", "滑石", "高田", "大園町", "西北町", "青山町", "鳴見台", "鳴見町", "三芳町", "虹ヶ丘", "西町", "昭和"] },
    { area: "東長崎", keywords: ["矢上町", "田中町", "現川町", "かき道", "柿泊", "平間町", "貝津町", "つつじが丘", "中里町", "古賀町", "松原町", "牧島町", "戸石町", "鶴の尾", "あ交", "網場町", "川内町", "飯香浦町", "伊木力", "長与"] },
    { area: "浦上", keywords: ["茂里町", "幸町", "大宮町", "銭座町", "梁川町", "尾上町", "八千代町", "岩川町", "旭町", "岡町", "平野町", "浜口町", "住吉町", "川口町", "若草町", "本原町", "三原町", "緑町", "泉町", "城山町", "白鳥町", "上野町", "水の浦町", "橋口町", "江平", "昭和"] },
    { area: "西浦上", keywords: ["滑石", "高田", "大園町", "西北町", "青山町", "鳴見台", "鳴見町", "三芳町", "虹が丘", "西町", "葉山", "虹ヶ丘", "つつじが丘", "若葉町", "道ノ尾", "横尾", "打坂町"] },
    { area: "小島", keywords: ["小島", "小島元町", "小島中町", "小島町", "愛宕", "南本町", "西山台", "竹の久保町", "ダイヤランド", "八つ尾町", "弥生町", "上小島", "下小島"] },
    { area: "坂本", keywords: ["坂本", "上野町", "水の浦町", "橋口町", "江平", "文教町", "油木町", "千歳町", "虹が丘町", "中園町", "虹ヶ丘"] },
    { area: "淵・旭", keywords: ["旭町", "稲佐町", "丸尾町", "赤迫", "淵町", "竹の久保", "上銭座町", "下銭座町", "小瀬戸町", "神の島", "木鉢町", "飽の浦町", "立神", "戸町", "曙町", "横尾", "平山町", "福田本町", "小江原", "式見"] },
    { area: "稲佐・大園", keywords: ["稲佐町", "丸尾町", "赤迫", "淵町", "曙町", "飽の浦町", "立神", "大園町", "西北町", "旭町", "竹の久保", "稲佐", "小瀬戸", "神の島", "木鉢", "戸町", "福田", "式見", "小江原"] },
    { area: "土井首・小ヶ倉", keywords: ["土井首町", "小ヶ倉町", "三和町", "ダイヤランド", "潮見町", "鹿尾町", "平山町", "戸町", "竿浦町", "新戸町", "深堀町", "小江町", "見崎町", "磯道町"] },
    { area: "深堀・香焼", keywords: ["深堀町", "香焼", "小江町", "見崎町", "磯道町", "布巻町", "塩屋町", "牧島町", "安保町", "伊王島町", "高島町"] },
    { area: "三和・為石", keywords: ["三和町", "為石町", "蚊焼町", "布巻町", "塩屋町", "晴海台", "京泊", "川原町", "鹿尾町", "潮見町", "小ヶ倉"] },
    { area: "野母崎・脇岬", keywords: ["野母町", "脇岬町", "樺島町", "高浜町", "黒浜町", "脇之岬"] },
    { area: "外海", keywords: ["外海", "黒崎町", "池島町", "神浦", "出津町", "牧野町", "西出津町", "東出津町", "三重"] },
    { area: "琴海", keywords: ["琴海", "長浦町", "村松町", "形上町", "戸根町", "西海町", "大平町"] }
  ];

  function detectHoukatsuFromAddress(address) {
    const raw = String(address || "").trim();
    if (!raw) return "";
    const normalized = raw
      .replace(/^長崎県\s*長崎市\s*/, "")
      .replace(/^長崎市\s*/, "")
      .replace(/^長崎県\s*/, "");

    for (const rule of HOUKATSU_ADDRESS_RULES) {
      for (const kw of rule.keywords) {
        if (normalized.includes(kw) || raw.includes(kw)) {
          return rule.area;
        }
      }
    }
    return "";
  }

  function parseManYenNumber(raw) {
    if (raw === null || raw === undefined || raw === "") return null;
    if (typeof raw === "number") {
      return Number.isFinite(raw) ? raw : null;
    }
    const s = String(raw).trim().replace(/,/g, "").replace(/円/g, "").replace(/万/g, "");
    if (!s) return null;
    const num = Number(s);
    return Number.isFinite(num) ? num : null;
  }

  function getMonthlyFeeRangeForItem(item) {
    const cd = (item && item.customData && typeof item.customData === "object") ? item.customData : {};
    let minVal = parseManYenNumber(cd[MONTHLY_FEE_MIN_KEY] ?? cd.feeMin ?? cd.minFee);
    let maxVal = parseManYenNumber(cd[MONTHLY_FEE_MAX_KEY] ?? cd.feeMax ?? cd.maxFee);

    if (minVal === null && maxVal === null) {
      const textCandidate = String(
        cd.monthlyFeeRange ?? cd.monthlyFee ?? cd.costRange ?? cd.feeText ?? cd.priceRange ?? item?.monthlyFee ?? ""
      ).trim();
      if (textCandidate) {
        const nums = Array.from(textCandidate.matchAll(/(\d+(?:\.\d+)?)/g)).map(m => Number(m[1]));
        if (nums.length >= 2) {
          minVal = nums[0];
          maxVal = nums[1];
        } else if (nums.length === 1) {
          if (textCandidate.includes("以上") || textCandidate.includes("〜") || textCandidate.includes("~")) {
            minVal = nums[0];
          } else if (textCandidate.includes("以下") || textCandidate.includes("まで")) {
            maxVal = nums[0];
          } else {
            minVal = nums[0];
            maxVal = nums[0];
          }
        }
      }
    }

    if (minVal !== null && maxVal !== null && minVal > maxVal) {
      const tmp = minVal;
      minVal = maxVal;
      maxVal = tmp;
    }

    return { min: minVal, max: maxVal };
  }

  function formatManYenNum(n) {
    if (n === null || n === undefined || !Number.isFinite(Number(n))) return "";
    const rounded = Math.round(Number(n) * 100) / 100;
    return String(rounded);
  }

  function formatMonthlyFeeRangeText(range) {
    const minStr = formatManYenNum(range?.min);
    const maxStr = formatManYenNum(range?.max);
    if (minStr && maxStr) {
      return minStr === maxStr ? `${minStr}万円` : `${minStr}万円 〜 ${maxStr}万円`;
    }
    if (minStr) return `${minStr}万円 〜`;
    if (maxStr) return `〜 ${maxStr}万円`;
    return "";
  }

  function detectCostBandFromRange(range) {
    const minV = range?.min;
    const maxV = range?.max;
    const target = minV !== null && minV !== undefined ? minV : maxV;
    if (target === null || target === undefined || !Number.isFinite(Number(target))) return "";
    if (target < 10) return "〜10万円";
    if (target < 15) return "10万〜15万円";
    if (target < 20) return "15万〜20万円";
    return "20万円〜";
  }

  function isMinMaxManYenField(f) {
    if (!f || typeof f !== "object") return false;
    return f.type === "minMaxManYen" || f.key === "monthlyFeeRange";
  }

  function normalizeSupportKindValues(arr) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    arr.forEach(v => {
      const s = String(v || "").trim();
      if (!s) return;
      if (LEGACY_SUPPORT_KIND_MAP[s]) {
        LEGACY_SUPPORT_KIND_MAP[s].forEach(m => {
          if (!out.includes(m)) out.push(m);
        });
      } else if (!out.includes(s)) {
        out.push(s);
      }
    });
    return out;
  }

  function isMedicalCareField(item) {
    if (!item || typeof item !== "object") return false;
    const key = String(item.key || item.fieldKey || "").trim();
    const label = String(item.label || item.group || "").trim();
    return (
      key === MEDICAL_CARE_FIELD_KEY ||
      key === "medicalProcedures" ||
      key === "medicalCareItems" ||
      label.includes("対応可能な医療処置") ||
      label.includes("医療処置・管理")
    );
  }

  function normalizeMedicalCareToken(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (MEDICAL_CARE_OPTIONS.includes(s)) return s;
    if (MEDICAL_CARE_ALIAS_MAP[s]) return MEDICAL_CARE_ALIAS_MAP[s];
    for (const [alias, canonical] of Object.entries(MEDICAL_CARE_ALIAS_MAP)) {
      if (s.includes(alias)) return canonical;
    }
    return s;
  }

  function parseMedicalCareTokens(raw) {
    const out = [];
    if (Array.isArray(raw)) {
      raw.forEach(v => out.push(...parseMedicalCareTokens(v)));
      return Array.from(new Set(out));
    }
    if (typeof raw === "string" && raw.trim()) {
      raw.split(/[;；\n]+/).forEach(part => {
        const p = part.trim();
        if (!p) return;
        if (
          p === MEDICAL_CARE_OTHER_LABEL ||
          p === "その他" ||
          p.startsWith("その他：") ||
          p.startsWith("その他:") ||
          p.startsWith("その他（自由記入）：") ||
          p.startsWith("その他（自由記入）:")
        ) {
          return;
        }
        const mapped = normalizeMedicalCareToken(p);
        if (mapped) out.push(mapped);
      });
    }
    return Array.from(new Set(out));
  }

  function parseMedicalCareFreeText(raw) {
    const notes = [];
    const tokens = Array.isArray(raw)
      ? raw.map(v => String(v || "").trim()).filter(Boolean)
      : (typeof raw === "string" ? raw.split(/[;；\n]+/).map(v => v.trim()).filter(Boolean) : []);

    tokens.forEach(s => {
      if (
        s.startsWith("その他（自由記入）：") ||
        s.startsWith("その他（自由記入）:") ||
        s.startsWith("その他：") ||
        s.startsWith("その他:")
      ) {
        const detail = s.replace(/^その他(?:（自由記入）)?[：:]\s*/, "").trim();
        if (detail) notes.push(detail);
        return;
      }
      const mapped = normalizeMedicalCareToken(s);
      if (
        s !== MEDICAL_CARE_OTHER_LABEL &&
        s !== "その他" &&
        !MEDICAL_CARE_OPTIONS.includes(mapped)
      ) {
        notes.push(s);
      }
    });
    return Array.from(new Set(notes)).join("、");
  }

  function getCanonicalServiceId(rawId) {
    const s = String(rawId || "").trim();
    if (!s) return "";
    if (typeof CFG.normalizeServiceId === "function") {
      return CFG.normalizeServiceId(s);
    }
    return s;
  }

  function isMedicalCareExcludedService(serviceId) {
    const canonical = getCanonicalServiceId(serviceId || (window.PAGE_SCHEMA && window.PAGE_SCHEMA.serviceId));
    if (!canonical) return false;
    if (NO_MEDICAL_CARE_SERVICE_IDS.includes(canonical)) return true;
    const bucket = (typeof CFG.getBucketByServiceId === "function")
      ? CFG.getBucketByServiceId(canonical)
      : (CFG.resolveService(canonical)?.major?.id || "");
    return NO_MEDICAL_CARE_BUCKETS.includes(bucket);
  }

  function ensureMedicalCareSchema(schema) {
    if (!schema) return;
    if (!Array.isArray(schema.formFields)) schema.formFields = [];
    if (!Array.isArray(schema.filterGroups)) schema.filterGroups = [];

    if (isMedicalCareExcludedService(schema.serviceId)) {
      schema.formFields = schema.formFields.filter(f => !isMedicalCareField(f));
      schema.filterGroups = schema.filterGroups.filter(g => !isMedicalCareField(g));
      return;
    }

    const existingFieldIdx = schema.formFields.findIndex(isMedicalCareField);
    const medFieldDef = {
      key: MEDICAL_CARE_FIELD_KEY,
      freeTextKey: MEDICAL_CARE_FREE_KEY,
      label: MEDICAL_CARE_LABEL,
      type: "checkboxes",
      options: [...MEDICAL_CARE_OPTIONS]
    };

    if (existingFieldIdx !== -1) {
      const prev = schema.formFields[existingFieldIdx];
      schema.formFields[existingFieldIdx] = {
        ...prev,
        key: MEDICAL_CARE_FIELD_KEY,
        freeTextKey: MEDICAL_CARE_FREE_KEY,
        label: MEDICAL_CARE_LABEL,
        type: "checkboxes",
        options: [...MEDICAL_CARE_OPTIONS]
      };
    } else {
      schema.formFields.push(medFieldDef);
    }

    const existingFilterIdx = schema.filterGroups.findIndex(isMedicalCareField);
    const medFilterDef = {
      key: MEDICAL_CARE_FIELD_KEY,
      label: MEDICAL_CARE_LABEL,
      mode: "OR",
      options: [...MEDICAL_CARE_OPTIONS, "その他"]
    };

    if (existingFilterIdx !== -1) {
      const prev = schema.filterGroups[existingFilterIdx];
      schema.filterGroups[existingFilterIdx] = {
        ...prev,
        key: MEDICAL_CARE_FIELD_KEY,
        label: prev.label || MEDICAL_CARE_LABEL,
        mode: prev.mode || "OR",
        options: [...MEDICAL_CARE_OPTIONS, "その他"]
      };
    } else {
      schema.filterGroups.push(medFilterDef);
    }
  }

  function extractMedicalCareForItem(item) {
    const cd = (item && item.customData && typeof item.customData === "object") ? item.customData : {};
    const found = new Set();
    const candidateKeys = [
      MEDICAL_CARE_FIELD_KEY,
      MEDICAL_CARE_FREE_KEY,
      "medicalProcedures",
      "medicalCareItems",
      "対応可能な医療処置・管理",
      "対応可能な医療処置・専門外来・備考"
    ];

    candidateKeys.forEach(k => {
      const raw = cd[k] !== undefined ? cd[k] : item[k];
      parseMedicalCareTokens(raw).forEach(tok => {
        if (MEDICAL_CARE_OPTIONS.includes(tok)) {
          found.add(tok);
        } else if (tok !== MEDICAL_CARE_OTHER_LABEL && tok !== "その他") {
          found.add(tok);
        }
      });
    });

    return Array.from(found);
  }

  function hasOtherMedicalCare(item) {
    const cd = (item && item.customData && typeof item.customData === "object") ? item.customData : {};
    const freeVal = String(cd[MEDICAL_CARE_FREE_KEY] || "").trim();
    if (freeVal) return true;

    const rawList = [
      cd[MEDICAL_CARE_FIELD_KEY],
      cd["対応可能な医療処置・管理"],
      cd["対応可能な医療処置・専門外来・備考"],
      item?.[MEDICAL_CARE_FIELD_KEY],
      item?.["対応可能な医療処置・管理"]
    ];

    for (const raw of rawList) {
      const tokens = Array.isArray(raw)
        ? raw.map(v => String(v || "").trim())
        : (typeof raw === "string" ? raw.split(/[;；\n]+/).map(v => v.trim()) : []);
      for (const tok of tokens) {
        if (!tok) continue;
        if (
          tok === MEDICAL_CARE_OTHER_LABEL ||
          tok === "その他" ||
          tok.startsWith("その他：") ||
          tok.startsWith("その他:") ||
          tok.startsWith("その他（自由記入）：") ||
          tok.startsWith("その他（自由記入）:")
        ) {
          return true;
        }
        const mapped = normalizeMedicalCareToken(tok);
        if (!MEDICAL_CARE_OPTIONS.includes(mapped)) {
          return true;
        }
      }
    }
    return false;
  }

  function getMedicalCareFreeTextForItem(item) {
    const cd = (item && item.customData && typeof item.customData === "object") ? item.customData : {};
    if (typeof cd[MEDICAL_CARE_FREE_KEY] === "string" && cd[MEDICAL_CARE_FREE_KEY].trim()) {
      return cd[MEDICAL_CARE_FREE_KEY].trim();
    }
    const raw = cd[MEDICAL_CARE_FIELD_KEY] ?? cd["対応可能な医療処置・管理"] ?? item?.[MEDICAL_CARE_FIELD_KEY] ?? "";
    return parseMedicalCareFreeText(raw);
  }

  function isWeekdayOrOpenScheduleItem(item) {
    if (!item) return false;
    const key = String(item.key || item.fieldKey || "").trim().toLowerCase();
    const label = String(item.label || item.group || "").trim();
    if (
      key === "openschedule" ||
      key === "open_schedule" ||
      key === "weekdays" ||
      key === "businessdays" ||
      key === "営業曜日"
    ) {
      return true;
    }
    if (label.includes("営業曜日") || label.includes("診療曜日・時間帯")) {
      return true;
    }
    return false;
  }

  function getDepartmentCustomKey(deptFieldKey = "departments") {
    return `${deptFieldKey}_custom`;
  }

  function parseDepartmentTokens(raw) {
    const out = [];
    if (Array.isArray(raw)) {
      raw.forEach(v => out.push(...parseDepartmentTokens(v)));
      return out;
    }
    if (typeof raw === "string" && raw.trim()) {
      raw.split(/[;；、,／/・\n]+/).forEach(tok => {
        const t = tok.trim();
        if (!t) return;
        out.push(DEPARTMENT_ALIAS_MAP[t] || t);
      });
    }
    return out;
  }

  function sortDepartmentsInCanonicalOrder(baseOrderList, extraList = []) {
    const merged = Array.from(new Set([...baseOrderList, ...extraList]));
    const orderIndex = new Map(baseOrderList.map((name, idx) => [name, idx]));
    return merged.sort((a, b) => {
      const ia = orderIndex.has(a) ? orderIndex.get(a) : 9999;
      const ib = orderIndex.has(b) ? orderIndex.get(b) : 9999;
      if (ia !== ib) return ia - ib;
      return String(a).localeCompare(String(b), "ja");
    });
  }

  function syncDepartmentFormFieldOptions(schema, orderedOptions) {
    if (!schema || !Array.isArray(schema.formFields) || !Array.isArray(orderedOptions)) return;

    const deptFieldIdx = schema.formFields.findIndex(
      f => f && (
        f.key === "departments" ||
        f.key === "department" ||
        f.key === "subjects" ||
        f.key === "medicalDepartments" ||
        String(f.label || "").includes("診療科目")
      )
    );

    if (deptFieldIdx !== -1) {
      const targetField = schema.formFields[deptFieldIdx];
      const existingOpts = Array.isArray(targetField.options) ? targetField.options : [];
      const sortedOpts = sortDepartmentsInCanonicalOrder(orderedOptions, existingOpts);
      const fieldKey = targetField.key || "departments";
      schema.formFields[deptFieldIdx] = {
        ...targetField,
        key: fieldKey,
        freeTextKey: targetField.freeTextKey || getDepartmentCustomKey(fieldKey),
        label: targetField.label || "対応診療科目",
        type: "checkboxes",
        options: sortedOpts
      };
    } else {
      schema.formFields.unshift({
        key: "departments",
        freeTextKey: getDepartmentCustomKey("departments"),
        label: "対応診療科目",
        type: "checkboxes",
        options: [...orderedOptions]
      });
    }
  }

  const CFG = window.CARENAVI_CONFIG || {
    AREAS: DEFAULT_AREAS,
    MAJOR_CATEGORIES: [],
    normalizeServiceId: (id) => String(id || "").trim(),
    getBucketByServiceId: () => "sonota",
    getBucketStorageKey: (b) => `carenavi_facilities_v3_${b}`,
    resolveService: (id) => ({
      major: { id: "kyotaku", title: "在宅系サービス", colorText: "text-teal-700" },
      sub: { id: id, name: "サービス一覧", desc: "", page: "index.html", icon: "fa-building", bar: "bg-teal-600", badge: "bg-teal-50 text-teal-800 border-teal-200" }
    }),
    normalizeAreaName: (a) => String(a || "").trim(),
    detectHoukatsuByAddress: detectHoukatsuFromAddress
  };

  if (typeof CFG.detectHoukatsuByAddress !== "function") {
    CFG.detectHoukatsuByAddress = detectHoukatsuFromAddress;
  }
  window.detectHoukatsuFromAddress = detectHoukatsuFromAddress;
  window.MEDICAL_CARE_OPTIONS = [...MEDICAL_CARE_OPTIONS];
  window.MEDICAL_CARE_OTHER_LABEL = MEDICAL_CARE_OTHER_LABEL;

  const TRANSPARENT_PLACEHOLDER_GIF =
    "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

  function normalizeDisplayImageUrl(rawUrl) {
    const s = String(rawUrl || "").trim();
    if (!s) return "";
    if (s.startsWith("data:") || s.startsWith("blob:")) return s;

    const m1 = s.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (m1 && m1[1]) {
      return `https://lh3.googleusercontent.com/d/${m1[1]}`;
    }
    const m2 = s.match(/drive\.google\.com\/open\?.*?id=([a-zA-Z0-9_-]+)/);
    if (m2 && m2[1]) {
      return `https://lh3.googleusercontent.com/d/${m2[1]}`;
    }
    const m3 = s.match(/drive\.google\.com\/uc\?.*?id=([a-zA-Z0-9_-]+)/);
    if (m3 && m3[1]) {
      return `https://lh3.googleusercontent.com/d/${m3[1]}`;
    }
    return s;
  }

  window.__handleBrokenImage = (imgEl) => {
    if (!imgEl || imgEl.dataset.fallbackApplied === "1") return;
    const curSrc = String(imgEl.getAttribute("src") || "").trim();
    if (!curSrc || curSrc === TRANSPARENT_PLACEHOLDER_GIF) return;
    const m = curSrc.match(/(?:\/d\/|[?&]id=|googleusercontent\.com\/d\/)([a-zA-Z0-9_-]+)/);
    if (m && m[1] && !curSrc.includes("export=view")) {
      imgEl.dataset.fallbackApplied = "1";
      imgEl.classList.remove("opacity-30");
      imgEl.src = `https://drive.google.com/uc?export=view&id=${m[1]}`;
      return;
    }
    imgEl.dataset.fallbackApplied = "1";
    imgEl.src = TRANSPARENT_PLACEHOLDER_GIF;
    imgEl.classList.add("opacity-30");
  };

  function safeSetLocalStorage(key, valueObj) {
    try {
      localStorage.setItem(key, JSON.stringify(valueObj));
      return true;
    } catch (storageErr) {
      console.warn("localStorage容量上限のため軽量版キャッシュを保存します", storageErr);
      try {
        if (Array.isArray(valueObj)) {
          const slim = valueObj.map(f => ({
            ...f,
            photos: Array.isArray(f.photos)
              ? f.photos.filter(p => p && !String(p.url || p.dataUrl || "").startsWith("data:"))
              : [],
            customData: f.customData ? { ...f.customData, photos: undefined } : {}
          }));
          localStorage.setItem(key, JSON.stringify(slim));
          return true;
        }
      } catch (e2) {}
      return false;
    }
  }

  function getActiveAreas() {
    if (Array.isArray(CFG.AREAS) && CFG.AREAS.length > 0) {
      return CFG.AREAS;
    }
    return DEFAULT_AREAS;
  }

  let allFacilities = [];
  let bucketMasters = {};
  let draftDisplayItems = [];
  let modalDraftClinicSchedule = null;
  let parsedCsvRows = [];
  let draftPhotos = [];
  let draftAttachments = [];
  let isAreaManuallyOverridden = false;
  let cardSlideIndex = {};
  let lightboxState = { photos: [], index: 0, title: "" };
  let currentDetailId = null;

  const filterState = {
    keyword: "",
    favoriteOnly: false,
    mainAreas: [],
    customFilters: {}
  };

  function isClinicScheduleService(serviceId) {
    const canonical = getCanonicalServiceId(serviceId || (window.PAGE_SCHEMA && window.PAGE_SCHEMA.serviceId));
    return CLINIC_SCHEDULE_SERVICES.includes(canonical);
  }

  function ensureMedicalDepartmentFilterGroup(schema) {
    if (!schema || !isClinicScheduleService(schema.serviceId)) return;
    if (!Array.isArray(schema.filterGroups)) schema.filterGroups = [];

    const canonical = getCanonicalServiceId(schema.serviceId);
    const baseOptions = canonical === "shika"
      ? [
          "歯科", "矯正歯科", "小児歯科", "歯科口腔外科", "訪問歯科診療",
          "内科", "リハビリテーション科", "在宅医療・訪問診療", "麻酔科"
        ]
      : [...MEDICAL_DEPARTMENT_FILTER_GROUP.options];

    const existingIdx = schema.filterGroups.findIndex(
      g => g && (g.key === "departments" || g.key === "department" || g.key === "subjects" || String(g.label || "").includes("診療科目"))
    );

    let finalOptions = [...baseOptions];

    if (existingIdx !== -1) {
      const prev = schema.filterGroups[existingIdx];
      finalOptions = sortDepartmentsInCanonicalOrder(baseOptions, prev.options || []);
      schema.filterGroups[existingIdx] = {
        ...prev,
        key: "departments",
        label: prev.label || "診療科目",
        mode: prev.mode || "OR",
        options: finalOptions
      };
    } else {
      schema.filterGroups.unshift({
        ...MEDICAL_DEPARTMENT_FILTER_GROUP,
        options: finalOptions
      });
    }

    syncDepartmentFormFieldOptions(schema, finalOptions);
  }

  function ensureYuuryouFeeSchema(schema) {
    if (!schema || getCanonicalServiceId(schema.serviceId) !== "yuuryou_home") return;
    if (!Array.isArray(schema.filterGroups)) schema.filterGroups = [];
    if (!Array.isArray(schema.formFields)) schema.formFields = [];

    const hasRangeField = schema.formFields.some(f => f && (f.key === "monthlyFeeRange" || f.type === "minMaxManYen"));
    if (!hasRangeField) {
      schema.formFields.push({
        key: "monthlyFeeRange",
        label: "月額費用（最低〜最高・万円）",
        shortLabel: "月額費用",
        type: "minMaxManYen",
        minKey: MONTHLY_FEE_MIN_KEY,
        maxKey: MONTHLY_FEE_MAX_KEY,
        minPlaceholder: "最低（例：12.5）",
        maxPlaceholder: "最高（例：18.0）"
      });
    }

    const bandIdx = schema.filterGroups.findIndex(
      g => g && (g.key === "costBand" || String(g.label || "").includes("最低月額費用帯"))
    );
    if (bandIdx !== -1) {
      const prev = schema.filterGroups[bandIdx];
      schema.filterGroups[bandIdx] = {
        ...prev,
        key: "costBand",
        label: "最低月額費用帯",
        mode: "OR",
        options: Array.isArray(prev.options) && prev.options.length > 0 ? prev.options : [...COST_BAND_OPTIONS]
      };
    } else {
      schema.filterGroups.push({
        key: "costBand",
        label: "最低月額費用帯",
        mode: "OR",
        options: [...COST_BAND_OPTIONS]
      });
    }
  }

  function ensureKaimonoSupportSchema(schema) {
    if (!schema || getCanonicalServiceId(schema.serviceId) !== "kaimono_jihi") return;
    if (!Array.isArray(schema.filterGroups)) schema.filterGroups = [];
    if (!Array.isArray(schema.formFields)) schema.formFields = [];

    const fgIdx = schema.filterGroups.findIndex(g => g && g.key === "supportKind");
    if (fgIdx !== -1) {
      schema.filterGroups[fgIdx] = {
        ...schema.filterGroups[fgIdx],
        label: "支援メニュー",
        mode: "OR",
        options: [...KAIMONO_SUPPORT_OPTIONS]
      };
    } else {
      schema.filterGroups.unshift({
        key: "supportKind",
        label: "支援メニュー",
        mode: "OR",
        options: [...KAIMONO_SUPPORT_OPTIONS]
      });
    }

    const ffIdx = schema.formFields.findIndex(f => f && f.key === "supportKind");
    if (ffIdx !== -1) {
      schema.formFields[ffIdx] = {
        ...schema.formFields[ffIdx],
        label: "支援メニュー",
        type: "checkboxes",
        options: [...KAIMONO_SUPPORT_OPTIONS]
      };
    } else {
      schema.formFields.unshift({
        key: "supportKind",
        label: "支援メニュー",
        type: "checkboxes",
        options: [...KAIMONO_SUPPORT_OPTIONS]
      });
    }
  }

  function ensureClinicFilterGroup(schema) {
    if (!schema) return;
    if (Array.isArray(schema.filterGroups)) {
      schema.filterGroups = schema.filterGroups.filter(g => !isWeekdayOrOpenScheduleItem(g));
    }
    if (Array.isArray(schema.formFields)) {
      schema.formFields = schema.formFields.filter(f => !isWeekdayOrOpenScheduleItem(f));
    }
    if (isClinicScheduleService(schema.serviceId)) {
      ensureMedicalDepartmentFilterGroup(schema);
    }
    ensureMedicalCareSchema(schema);
    ensureYuuryouFeeSchema(schema);
    ensureKaimonoSupportSchema(schema);
  }

  function extractDepartmentsForItem(item, schema) {
    const cd = (item && item.customData && typeof item.customData === "object") ? item.customData : {};
    const found = new Set();
    const candidateKeys = [
      "departments", "department", "subjects", "medicalDepartments", "診療科目",
      "departments_custom", "department_custom", "subjects_custom", "medicalDepartments_custom", "departmentsCustom"
    ];

    candidateKeys.forEach(k => {
      const raw = cd[k] !== undefined ? cd[k] : item[k];
      parseDepartmentTokens(raw).forEach(dept => found.add(dept));
    });

    const textBlob = [
      item.name,
      item.areaText,
      item.clinicSchedule ? item.clinicSchedule.notes : "",
      ...Object.values(cd).filter(v => typeof v === "string")
    ].join(" ");

    const group = (schema && Array.isArray(schema.filterGroups))
      ? schema.filterGroups.find(g => g && g.key === "departments")
      : null;
    const allOpts = (group && Array.isArray(group.options))
      ? group.options
      : MEDICAL_DEPARTMENT_FILTER_GROUP.options;

    allOpts.forEach(opt => {
      if (textBlob.includes(opt)) {
        found.add(opt);
      }
    });

    Object.entries(DEPARTMENT_ALIAS_MAP).forEach(([alias, canonicalDept]) => {
      if (textBlob.includes(alias)) {
        found.add(canonicalDept);
      }
    });

    return Array.from(found);
  }

  function getDepartmentFilterOptions(schema, serviceItems = []) {
    const canonical = getCanonicalServiceId(schema && schema.serviceId);
    const baseOpts = canonical === "shika"
      ? [
          "歯科", "矯正歯科", "小児歯科", "歯科口腔外科", "訪問歯科診療",
          "内科", "リハビリテーション科", "在宅医療・訪問診療", "麻酔科"
        ]
      : [...MEDICAL_DEPARTMENT_FILTER_GROUP.options];

    const group = (schema && Array.isArray(schema.filterGroups))
      ? schema.filterGroups.find(g => g && g.key === "departments")
      : null;
    const schemaOpts = (group && Array.isArray(group.options)) ? group.options : [];

    const customEntered = [];
    (Array.isArray(serviceItems) ? serviceItems : []).forEach(item => {
      extractDepartmentsForItem(item, schema).forEach(dept => {
        if (!baseOpts.includes(dept) && !schemaOpts.includes(dept)) {
          customEntered.push(dept);
        }
      });
    });

    const sortedBase = sortDepartmentsInCanonicalOrder(baseOpts, schemaOpts);
    return Array.from(new Set([...sortedBase, ...customEntered]));
  }

  function getCurrentBucket() {
    const schema = window.PAGE_SCHEMA || {};
    const canonical = getCanonicalServiceId(schema.serviceId);
    if (typeof CFG.getBucketByServiceId === "function") {
      return CFG.getBucketByServiceId(canonical);
    }
    const resolved = CFG.resolveService(canonical);
    return resolved?.major?.id || "sonota";
  }

  function isFacilityMajorCategory(serviceId) {
    const canonical = getCanonicalServiceId(serviceId);
    if (typeof CFG.getBucketByServiceId === "function") {
      return CFG.getBucketByServiceId(canonical) === "shisetsu";
    }
    const resolved = CFG.resolveService(canonical);
    return resolved?.major?.id === "shisetsu";
  }

  function formatSchemaLabel(label) {
    return String(label || "")
      .replace(/（※情報更新日時点）/g, "")
      .replace(/\(※情報更新日時点\)/g, "")
      .trim();
  }

  function expandLegacyValues(arr) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    arr.forEach(v => {
      if (v === "土日祝対応") {
        ["土曜対応", "日曜対応", "祝日対応"].forEach(day => {
          if (!out.includes(day)) out.push(day);
        });
      } else if (LEGACY_SUPPORT_KIND_MAP[v]) {
        LEGACY_SUPPORT_KIND_MAP[v].forEach(mapped => {
          if (!out.includes(mapped)) out.push(mapped);
        });
      } else if (!out.includes(v)) {
        out.push(v);
      }
    });
    return out;
  }

  function getCurrentBucketStorageKey() {
    const bucket = getCurrentBucket();
    if (typeof CFG.getBucketStorageKey === "function") {
      return CFG.getBucketStorageKey(bucket);
    }
    return `carenavi_facilities_v3_${bucket}`;
  }

  function getCurrentMastersStorageKey() {
    const bucket = getCurrentBucket();
    if (typeof CFG.getMastersStorageKey === "function") {
      return CFG.getMastersStorageKey(bucket);
    }
    return `carenavi_masters_v3_${bucket}`;
  }

  function generateAutoId(seq = 0) {
    return "fac_" + Date.now() + "_" + seq + "_" + Math.random().toString(36).slice(2, 6);
  }

  function createDefaultClinicSchedule() {
    return {
      amHours: "9:00〜12:30\n【受付 12:00まで】",
      pmHours: "14:00〜18:00\n【受付 17:30まで】",
      amDays: ["○", "○", "○", "○", "○", "○"],
      pmDays: ["○", "○", "○", "休診", "○", "休診"],
      notes: "木曜（午後）・土曜（午後）・日曜・祝日休診"
    };
  }

  function normalizeClinicSchedule(sc) {
    const src = (sc && typeof sc === "object") ? sc : {};
    const amDays = Array.isArray(src.amDays) ? src.amDays.slice(0, 6) : ["○", "○", "○", "○", "○", "○"];
    const pmDays = Array.isArray(src.pmDays) ? src.pmDays.slice(0, 6) : ["○", "○", "○", "休診", "○", "休診"];
    while (amDays.length < 6) amDays.push("—");
    while (pmDays.length < 6) pmDays.push("—");
    return {
      amHours: String(src.amHours || "9:00〜12:30"),
      pmHours: String(src.pmHours || "14:00〜18:00"),
      amDays: amDays.map(v => String(v || "—")),
      pmDays: pmDays.map(v => String(v || "—")),
      notes: String(src.notes || "")
    };
  }

  function buildClinicScheduleFromCsvRow(rowObj, existingSchedule = null) {
    const amTime = (rowObj["午前診療時間"] || "").trim();
    const amRec = (rowObj["午前受付"] || "").trim();
    const pmTime = (rowObj["午後診療時間"] || "").trim();
    const pmRec = (rowObj["午後受付"] || "").trim();
    const notes = (rowObj["診療時間注釈・休診日"] || "").trim();

    const dayKeysAm = ["午前_月", "午前_火", "午前_水", "午前_木", "午前_金", "午前_土"];
    const dayKeysPm = ["午後_月", "午後_火", "午後_水", "午後_木", "午後_金", "午後_土"];

    const amDays = dayKeysAm.map(k => (rowObj[k] || "").trim() || "—");
    const pmDays = dayKeysPm.map(k => (rowObj[k] || "").trim() || "—");

    const hasAnyCsvSchedule =
      Boolean(amTime || amRec || pmTime || pmRec || notes) ||
      amDays.some(d => d !== "—") ||
      pmDays.some(d => d !== "—");

    if (!hasAnyCsvSchedule) {
      return existingSchedule ? normalizeClinicSchedule(existingSchedule) : null;
    }

    const formatBandText = (timeStr, recStr, fallback) => {
      const parts = [];
      if (timeStr) parts.push(timeStr);
      if (recStr) parts.push(`【受付 ${recStr}】`);
      return parts.length > 0 ? parts.join("\n") : fallback;
    };

    return normalizeClinicSchedule({
      amHours: formatBandText(amTime, amRec, "9:00〜12:30"),
      pmHours: formatBandText(pmTime, pmRec, "14:00〜18:00"),
      amDays,
      pmDays,
      notes
    });
  }

  function isScheduleCellOpen(val) {
    const s = String(val ?? "").trim();
    if (!s) return false;
    if (s === "休診" || s === "休" || s === "休み" || s === "×" || s === "-" || s === "ー" || s === "／" || s === "/") {
      return false;
    }
    if (s.startsWith("休")) return false;
    return true;
  }

  function syncOpenScheduleTagsForList(list, schema = window.PAGE_SCHEMA) {
    if (!Array.isArray(list)) return;
    list.forEach(item => {
      if (!item || typeof item !== "object") return;
      if (!item.customData || typeof item.customData !== "object") {
        item.customData = {};
      }
      delete item.customData.openSchedule;

      if (Array.isArray(item.customData.supportKind)) {
        item.customData.supportKind = normalizeSupportKindValues(item.customData.supportKind);
      }

      if (isClinicScheduleService(item.serviceType || item.serviceId)) {
        const extractedDepts = extractDepartmentsForItem(item, schema);
        if (extractedDepts.length > 0) {
          const existingDepts = Array.isArray(item.customData.departments) ? item.customData.departments : [];
          item.customData.departments = Array.from(new Set([...existingDepts, ...extractedDepts]));
        }
      }

      const medTokens = extractMedicalCareForItem(item);
      const freeText = getMedicalCareFreeTextForItem(item);
      if (medTokens.length > 0 || freeText) {
        const existingMed = Array.isArray(item.customData[MEDICAL_CARE_FIELD_KEY])
          ? item.customData[MEDICAL_CARE_FIELD_KEY].map(normalizeMedicalCareToken)
          : [];
        const merged = Array.from(new Set([...existingMed, ...medTokens]));
        if (merged.length > 0) {
          item.customData[MEDICAL_CARE_FIELD_KEY] = merged;
        }
        if (freeText && !item.customData[MEDICAL_CARE_FREE_KEY]) {
          item.customData[MEDICAL_CARE_FREE_KEY] = freeText;
        }
      }

      const feeRange = getMonthlyFeeRangeForItem(item);
      if (feeRange.min !== null) item.customData[MONTHLY_FEE_MIN_KEY] = feeRange.min;
      if (feeRange.max !== null) item.customData[MONTHLY_FEE_MAX_KEY] = feeRange.max;
      const autoBand = detectCostBandFromRange(feeRange);
      if (autoBand && !item.customData.costBand) {
        item.customData.costBand = autoBand;
      }
    });
  }

  function renderClinicScheduleTableHtml(sc, compact = false) {
    if (!sc || typeof sc !== "object") return "";
    const hasAnyData = (Array.isArray(sc.amDays) && sc.amDays.some(Boolean)) ||
                       (Array.isArray(sc.pmDays) && sc.pmDays.some(Boolean)) ||
                       Boolean(sc.amHours || sc.pmHours || sc.notes);
    if (!hasAnyData) return "";

    const norm = normalizeClinicSchedule(sc);
    const cellPad = compact ? "px-1.5 py-1 text-[11px]" : "px-2.5 py-2 text-xs sm:text-sm";
    const timePad = compact ? "px-2 py-1 text-[11px] w-32" : "px-3 py-2 text-xs sm:text-sm w-44";

    const renderCell = (val) => {
      const s = String(val || "—").trim();
      const isOff = !isScheduleCellOpen(s);
      const isNote = s.includes("予約") || s.includes("※");
      const cls = isOff
        ? "text-slate-400 bg-slate-50/70"
        : isNote
          ? "text-amber-800 bg-amber-50/60 font-bold"
          : "text-slate-900 font-bold";
      return `<td class="border border-slate-400 ${cellPad} ${cls} whitespace-pre-line leading-tight">${escapeHtml(s.replace(/\s+/g, "\n"))}</td>`;
    };

    return `
      <div class="space-y-1.5 pt-1">
        <div class="overflow-x-auto">
          <table class="w-full border-collapse border border-slate-500 text-center bg-white">
            <thead>
              <tr class="bg-pink-200/80 text-slate-900 font-bold">
                <th class="border border-slate-400 ${timePad}">診療時間</th>
                ${MATRIX_DAYS.map(d => `<th class="border border-slate-400 ${cellPad}">${d}</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="border border-slate-400 ${timePad} font-bold text-slate-800 whitespace-pre-line leading-tight">${escapeHtml(norm.amHours)}</td>
                ${norm.amDays.map(renderCell).join("")}
              </tr>
              <tr>
                <td class="border border-slate-400 ${timePad} font-bold text-slate-800 whitespace-pre-line leading-tight">${escapeHtml(norm.pmHours)}</td>
                ${norm.pmDays.map(renderCell).join("")}
              </tr>
            </tbody>
          </table>
        </div>
        ${norm.notes ? `<div class="${compact ? "text-[11px]" : "text-xs"} font-medium text-slate-700 whitespace-pre-line leading-snug">${escapeHtml(norm.notes)}</div>` : ""}
      </div>
    `;
  }

  function renderModalClinicScheduleBuilderUI() {
    const box = document.getElementById("modalClinicScheduleBuilder");
    if (!box || !modalDraftClinicSchedule) return;

    const amHoursEl = document.getElementById("modalCsAmHoursInput");
    const pmHoursEl = document.getElementById("modalCsPmHoursInput");
    const notesEl = document.getElementById("modalCsNotesInput");
    const amRowEl = document.getElementById("modalCsAmCellsRow");
    const pmRowEl = document.getElementById("modalCsPmCellsRow");
    const previewEl = document.getElementById("modalCsVisualPreviewBox");

    if (amHoursEl) amHoursEl.value = modalDraftClinicSchedule.amHours;
    if (pmHoursEl) pmHoursEl.value = modalDraftClinicSchedule.pmHours;
    if (notesEl) notesEl.value = modalDraftClinicSchedule.notes;

    const renderRowCells = (bandKey, arr) => arr.map((val, idx) => {
      const isOff = !isScheduleCellOpen(val);
      const isNote = val.includes("予約") || val.includes("※");
      const cls = isOff
        ? "bg-slate-100 text-slate-400"
        : isNote
          ? "bg-amber-50 text-amber-800 font-bold"
          : "bg-white text-slate-900 font-bold text-xs sm:text-sm";
      return `
        <td class="p-1 border border-slate-300 ${cls}">
          <button type="button" onclick="window.__cycleModalCsCell('${bandKey}', ${idx})"
            class="w-full py-1.5 px-1 rounded hover:ring-2 hover:ring-pink-400 transition whitespace-pre-line leading-tight">
            ${escapeHtml(String(val || "—").replace(/\s+/g, "\n"))}
          </button>
        </td>
      `;
    }).join("");

    if (amRowEl) amRowEl.innerHTML = renderRowCells("amDays", modalDraftClinicSchedule.amDays);
    if (pmRowEl) pmRowEl.innerHTML = renderRowCells("pmDays", modalDraftClinicSchedule.pmDays);
    if (previewEl) previewEl.innerHTML = renderClinicScheduleTableHtml(modalDraftClinicSchedule, true);
  }

  window.__cycleModalCsCell = (bandKey, idx) => {
    if (!modalDraftClinicSchedule || !Array.isArray(modalDraftClinicSchedule[bandKey])) return;
    const cur = modalDraftClinicSchedule[bandKey][idx] || "○";
    const nextIdx = (MATRIX_CELL_STATES.indexOf(cur) + 1) % MATRIX_CELL_STATES.length;
    modalDraftClinicSchedule[bandKey][idx] = MATRIX_CELL_STATES[nextIdx];
    renderModalClinicScheduleBuilderUI();
  };

  window.__applyModalCsPreset = (preset) => {
    if (!modalDraftClinicSchedule) modalDraftClinicSchedule = createDefaultClinicSchedule();
    if (preset === "standard") {
      modalDraftClinicSchedule.amDays = ["○", "○", "○", "○", "○", "○"];
      modalDraftClinicSchedule.pmDays = ["○", "○", "○", "休診", "○", "休診"];
      modalDraftClinicSchedule.notes = "木曜（午後）・土曜（午後）・日曜・祝日休診";
    } else if (preset === "weekday_all") {
      modalDraftClinicSchedule.amDays = ["○", "○", "○", "○", "○", "休診"];
      modalDraftClinicSchedule.pmDays = ["○", "○", "○", "○", "○", "休診"];
      modalDraftClinicSchedule.notes = "土曜・日曜・祝日休診";
    } else if (preset === "clear") {
      modalDraftClinicSchedule.amDays = ["休診", "休診", "休診", "休診", "休診", "休診"];
      modalDraftClinicSchedule.pmDays = ["休診", "休診", "休診", "休診", "休診", "休診"];
      modalDraftClinicSchedule.notes = "";
    }
    renderModalClinicScheduleBuilderUI();
  };

  function getDefaultDisplayCatalog(schema) {
    ensureClinicFilterGroup(schema);
    const hideHoursAndHolidays = isFacilityMajorCategory(schema.serviceId);
    const excludeMedCare = isMedicalCareExcludedService(schema.serviceId);
    const items = [
      { id: "base:corp_code", label: "運営法人名・事業所番号", group: "基本情報", defaultVisible: true },
      { id: "base:phone", label: "電話番号 1（代表）", group: "基本情報", defaultVisible: true },
      { id: "base:phone2", label: "電話番号 2（直通・携帯）", group: "基本情報", defaultVisible: true },
      { id: "base:fax", label: "FAX番号", group: "基本情報", defaultVisible: true },
      { id: "base:contact", label: "窓口担当者", group: "基本情報", defaultVisible: true },
      { id: "base:address", label: "所在地（住所・地図リンク）", group: "基本情報", defaultVisible: true },
      { id: "base:areaText", label: "対応エリア（詳細）", group: "基本情報", defaultVisible: true }
    ];

    if (isClinicScheduleService(schema.serviceId)) {
      items.push({ id: "base:clinicSchedule", label: "診療時間表（月〜土・午前/午後表）", group: "基本情報", defaultVisible: true });
    }

    if (!hideHoursAndHolidays) {
      items.push({ id: "base:hours", label: "営業時間", group: "基本情報", defaultVisible: true });
      items.push({ id: "base:holidays", label: "定休日", group: "基本情報", defaultVisible: true });
    }

    (schema.formFields || []).filter(f => !isWeekdayOrOpenScheduleItem(f) && !(excludeMedCare && isMedicalCareField(f))).forEach(f => {
      const cleanFieldLabel = formatSchemaLabel(f.label);
      if (f.type === "checkboxes" && Array.isArray(f.options)) {
        const opts = f.key === MEDICAL_CARE_FIELD_KEY
          ? [...MEDICAL_CARE_OPTIONS, MEDICAL_CARE_OTHER_LABEL]
          : f.options;
        opts.forEach(opt => {
          items.push({
            id: `option:${f.key}:${opt}`,
            fieldKey: f.key,
            optionValue: opt,
            label: opt,
            group: cleanFieldLabel,
            defaultVisible: true
          });
        });
      } else {
        items.push({
          id: `custom:${f.key}`,
          fieldKey: f.key,
          label: cleanFieldLabel,
          shortLabel: formatSchemaLabel(f.shortLabel || cleanFieldLabel.replace(/（.*?）/g, "").trim() || cleanFieldLabel),
          group: isMinMaxManYenField(f) ? "月額費用（最低〜最高）" : "詳細テキスト項目",
          defaultVisible: true
        });
      }
    });

    items.push({ id: "base:attachments", label: "パンフレット・添付資料", group: "基本情報", defaultVisible: true });
    items.push({ id: "base:memo", label: "ケアマネ共有メモ・特色", group: "基本情報", defaultVisible: true });

    return items.filter(item => !isWeekdayOrOpenScheduleItem(item) && !(excludeMedCare && isMedicalCareField(item)));
  }

  function getResolvedDisplayConfig(schema) {
    const catalog = getDefaultDisplayCatalog(schema);
    const canonicalId = getCanonicalServiceId(schema.serviceId);
    const excludeMedCare = isMedicalCareExcludedService(schema.serviceId);
    const rawSaved = bucketMasters ? bucketMasters[canonicalId] : null;
    const saved = Array.isArray(rawSaved)
      ? rawSaved.filter(s => !isWeekdayOrOpenScheduleItem(s) && !(excludeMedCare && isMedicalCareField(s)))
      : [];
    const map = new Map(catalog.map(c => [c.id, { ...c, visible: c.defaultVisible }]));
    const ordered = [];
    const seen = new Set();

    saved.forEach(s => {
      if (s && typeof s === "object" && map.has(s.id) && !seen.has(s.id)) {
        const item = map.get(s.id);
        item.visible = s.visible !== false;
        ordered.push(item);
        seen.add(s.id);
      }
    });

    catalog.forEach(c => {
      if (!seen.has(c.id)) {
        ordered.push(map.get(c.id));
        seen.add(c.id);
      }
    });

    if (ordered.length > 0 && !ordered.some(x => x.visible)) {
      return catalog.map(c => ({ ...c, visible: true }));
    }

    return ordered;
  }

  function openDisplayMasterModal() {
    const schema = window.PAGE_SCHEMA;
    draftDisplayItems = getResolvedDisplayConfig(schema).map(x => ({ ...x }));
    renderDisplayMasterList();
    document.getElementById("displayMasterModal").classList.remove("hidden");
  }

  function renderDisplayMasterList() {
    const container = document.getElementById("displayMasterList");
    if (!container) return;

    container.innerHTML = draftDisplayItems.map((item, idx) => `
      <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${item.visible ? "bg-white border-slate-200" : "bg-slate-50 border-slate-200/70 opacity-65"}">
        <label class="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
          <input type="checkbox" ${item.visible ? "checked" : ""} onchange="window.__toggleDisplayMasterItem(${idx}, this.checked)"
            class="w-4 h-4 rounded text-indigo-600 shrink-0" />
          <div class="min-w-0">
            <div class="text-xs sm:text-sm font-bold text-slate-800 truncate">${escapeHtml(item.label)}</div>
            <div class="text-[10px] text-slate-500 truncate">${escapeHtml(item.group)}</div>
          </div>
        </label>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" onclick="window.__moveDisplayMasterItem(${idx}, -1)" ${idx === 0 ? "disabled" : ""}
            title="上へ移動" class="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-30 text-slate-600 text-xs flex items-center justify-center">
            <i class="fa-solid fa-arrow-up"></i>
          </button>
          <button type="button" onclick="window.__moveDisplayMasterItem(${idx}, 1)" ${idx === draftDisplayItems.length - 1 ? "disabled" : ""}
            title="下へ移動" class="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-30 text-slate-600 text-xs flex items-center justify-center">
            <i class="fa-solid fa-arrow-down"></i>
          </button>
        </div>
      </div>
    `).join("");
  }

  window.__toggleDisplayMasterItem = (idx, checked) => {
    if (!draftDisplayItems[idx]) return;
    draftDisplayItems[idx].visible = Boolean(checked);
    renderDisplayMasterList();
  };

  window.__moveDisplayMasterItem = (idx, delta) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= draftDisplayItems.length) return;
    const temp = draftDisplayItems[idx];
    draftDisplayItems[idx] = draftDisplayItems[targetIdx];
    draftDisplayItems[targetIdx] = temp;
    renderDisplayMasterList();
  };

  window.__bulkToggleDisplayMaster = (mode) => {
    draftDisplayItems.forEach(item => {
      if (mode === "all_on") item.visible = true;
      else if (mode === "options_on" && item.id.startsWith("option:")) item.visible = true;
      else if (mode === "options_off" && item.id.startsWith("option:")) item.visible = false;
    });
    renderDisplayMasterList();
  };

  function resetDisplayMasterDraft() {
    const schema = window.PAGE_SCHEMA;
    draftDisplayItems = getDefaultDisplayCatalog(schema).map(c => ({ ...c, visible: c.defaultVisible }));
    renderDisplayMasterList();
  }

  async function saveDisplayMasterConfig() {
    const schema = window.PAGE_SCHEMA;
    const canonicalId = getCanonicalServiceId(schema.serviceId);
    bucketMasters[canonicalId] = draftDisplayItems
      .filter(item => !isWeekdayOrOpenScheduleItem(item))
      .map(item => ({
        id: item.id,
        visible: Boolean(item.visible)
      }));
    document.getElementById("displayMasterModal").classList.add("hidden");
    applyFilters();
    await saveMastersToCloud();
    showToast("一覧表示項目の設定を保存しました");
  }

  async function uploadDataUrlToDrive(dataUrl, fileName, mimeType) {
    if (!CFG.GAS_API_URL) return dataUrl;
    const schema = window.PAGE_SCHEMA || {};
    const bucket = (schema.photoUpload && schema.photoUpload.bucket) || getCurrentBucket();
    const res = await fetch(CFG.GAS_API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "upload_file",
        bucket: bucket,
        fileName: fileName,
        mimeType: mimeType,
        dataUrl: dataUrl
      })
    });
    const result = await res.json();
    if (result.status === "ok" && result.url) {
      return result.url;
    }
    throw new Error(result.message || "Google Driveへのアップロードに失敗しました");
  }

  function normalizeItemArea(item) {
    if (!item) return "";
    const activeAreas = getActiveAreas();

    if (item.area && activeAreas.includes(item.area)) {
      return item.area;
    }

    if (item.address) {
      const detected = detectHoukatsuFromAddress(item.address);
      if (detected && activeAreas.includes(detected)) {
        return detected;
      }
    }

    if (item.area && typeof CFG.normalizeAreaName === "function") {
      const n = CFG.normalizeAreaName(item.area);
      if (n && activeAreas.includes(n)) return n;
    }

    return item.area || "";
  }

  function extractRawServiceStrings(item) {
    if (!item || typeof item !== "object") return [];
    const cd = (item.customData && typeof item.customData === "object") ? item.customData : {};
    return [
      item.serviceType,
      item.serviceId,
      item.category,
      item.service,
      item.type,
      item.serviceName,
      cd.serviceType,
      cd.serviceId,
      cd["サービス種別"],
      cd["サービス種別ID"]
    ]
      .map(v => String(v || "").trim())
      .filter(Boolean);
  }

  function isMatchingCurrentService(item, targetCanonical) {
    if (!item || typeof item !== "object") return false;
    const rawList = extractRawServiceStrings(item);

    for (const rawType of rawList) {
      const itemCanonical = getCanonicalServiceId(rawType);
      if (itemCanonical === targetCanonical) return true;

      if (targetCanonical === "byouin_shinryojo") {
        if (rawType.includes("病院") || rawType.includes("診療所") || rawType.includes("クリニック") || rawType === "iryo_byoin") return true;
      }
      if (targetCanonical === "shika") {
        if (rawType.includes("歯科") || rawType === "shika") return true;
      }
      if (targetCanonical === "haishoku") {
        if (rawType.includes("配食") || rawType.includes("弁当") || rawType === "haishoku" || rawType === "haishoku_service") return true;
      }
      if (targetCanonical === "isou_taxi") {
        if (rawType.includes("タクシー") || rawType.includes("移送") || rawType.includes("福祉有償") || rawType === "isou_taxi" || rawType === "kaigo_taxi" || rawType === "fukushi_taxi") return true;
      }
      if (
        targetCanonical === "kaimono_jihi" ||
        targetCanonical === "seikatsu_shien" ||
        targetCanonical === "jihi_service" ||
        targetCanonical === "sonota_seikatsu"
      ) {
        if (
          rawType.includes("買い物") ||
          rawType.includes("生活支援") ||
          rawType.includes("自費") ||
          rawType.includes("家事代行") ||
          rawType.includes("便利屋") ||
          rawType.includes("理美容") ||
          rawType.includes("サロン") ||
          rawType.includes("地域資源") ||
          rawType === "kaimono_jihi" ||
          rawType === "seikatsu_shien" ||
          rawType === "jihi" ||
          rawType === "jihi_service" ||
          rawType === "sonota_seikatsu" ||
          rawType === "sonota"
        ) {
          return true;
        }
      }
      if (targetCanonical === "chiiki_shigen" || targetCanonical === "chiiki_salon") {
        if (
          rawType.includes("地域資源") ||
          rawType.includes("サロン") ||
          rawType.includes("通いの場") ||
          rawType.includes("ボランティア") ||
          rawType === "chiiki_shigen" ||
          rawType === "chiiki_salon"
        ) {
          return true;
        }
      }
    }
    return false;
  }

  function getServiceFacilities() {
    const schema = window.PAGE_SCHEMA;
    if (!schema || !schema.serviceId) return [];
    const targetCanonical = getCanonicalServiceId(schema.serviceId);
    const matched = allFacilities.filter(item => isMatchingCurrentService(item, targetCanonical));

    if (matched.length === 0 && allFacilities.length > 0) {
      const bucket = getCurrentBucket();
      if (bucket === "fukushi_yougu" || bucket === "jirei" || bucket === "sonota") {
        return allFacilities.filter(item => {
          if (!item || typeof item !== "object") return false;
          const rawList = extractRawServiceStrings(item);
          if (rawList.length === 0) return true;
          return rawList.some(r => r === "sonota") || isMatchingCurrentService(item, targetCanonical);
        });
      }
    }
    return matched;
  }

  function getFilteredTargetFacilities() {
    const schema = window.PAGE_SCHEMA;
    ensureClinicFilterGroup(schema);
    syncOpenScheduleTagsForList(allFacilities, schema);
    const baseList = getServiceFacilities();
    const kw = filterState.keyword.trim().toLowerCase();

    return baseList.filter(item => {
      if (filterState.favoriteOnly && !item.favorite) return false;
      const normArea = normalizeItemArea(item);
      if (filterState.mainAreas.length > 0 && !filterState.mainAreas.includes(normArea)) return false;

      const cd = item.customData || {};

      for (const group of (schema.filterGroups || [])) {
        if (isWeekdayOrOpenScheduleItem(group)) continue;
        const selected = filterState.customFilters[group.key] || [];
        if (selected.length === 0) continue;

        let rawArr = [];
        if (group.key === "departments") {
          rawArr = extractDepartmentsForItem(item, schema);
        } else if (group.key === MEDICAL_CARE_FIELD_KEY) {
          rawArr = extractMedicalCareForItem(item);
          if (hasOtherMedicalCare(item)) {
            rawArr.push("その他");
          }
        } else if (group.key === "costBand") {
          const explicitBand = cd.costBand ? [cd.costBand] : [];
          const derivedBand = detectCostBandFromRange(getMonthlyFeeRangeForItem(item));
          rawArr = Array.from(new Set([...explicitBand, ...(derivedBand ? [derivedBand] : [])]));
        } else {
          const val = cd[group.key];
          rawArr = Array.isArray(val) ? val : (val ? [val] : []);
        }

        const valArr = expandLegacyValues(rawArr);
        if (group.mode === "AND") {
          if (!selected.every(s => valArr.includes(s))) return false;
        } else {
          if (!selected.some(s => valArr.includes(s))) return false;
        }
      }

      if (kw) {
        const blob = [
          item.name, item.corp, item.code, item.phone, item.phone2,
          item.address, normArea, item.areaText, item.contact, item.memo,
          JSON.stringify(cd),
          item.clinicSchedule ? JSON.stringify(item.clinicSchedule) : ""
        ].join(" ").toLowerCase();
        if (!kw.split(/\s+/).every(t => blob.includes(t))) return false;
      }
      return true;
    });
  }

  window.getAllFacilities = () => allFacilities;
  window.getCategoryFacilities = getServiceFacilities;
  window.getFilteredTargetFacilities = getFilteredTargetFacilities;
  window.applyFilters = applyFilters;

  document.addEventListener("DOMContentLoaded", async () => {
    const schema = window.PAGE_SCHEMA;
    if (!schema || !schema.serviceId) return;

    ensureClinicFilterGroup(schema);
    renderPageShell(schema);
    initSidebarFilters(schema);
    initFormFields(schema);
    if (typeof window.initDriveTimeWidget === "function") {
      window.initDriveTimeWidget();
    }

    await loadData();

    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        const lb = document.getElementById("photoLightbox");
        if (lb && !lb.classList.contains("hidden")) {
          lb.classList.add("hidden");
          return;
        }
        const dm = document.getElementById("detailModal");
        if (dm && !dm.classList.contains("hidden")) {
          closeDetailModal(true);
          return;
        }
        const fd = document.getElementById("filterDrawer");
        if (fd && !fd.classList.contains("hidden") && window.innerWidth < 1024) {
          closeFilterDrawer();
          return;
        }
      }
    });

    window.addEventListener("hashchange", checkHashAndOpenDetail);
  });

  function checkHashAndOpenDetail() {
    const h = window.location.hash || "";
    if (h.startsWith("#detail=")) {
      const targetId = decodeURIComponent(h.slice("#detail=".length));
      if (targetId && allFacilities.some(f => f.id === targetId)) {
        renderDetailModal(targetId, false);
      }
    }
  }

  async function loadData() {
    const bucketKey = getCurrentBucketStorageKey();
    const masterKey = getCurrentMastersStorageKey();
    const schema = window.PAGE_SCHEMA;

    try {
      const cached = localStorage.getItem(bucketKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          allFacilities = parsed;
          syncOpenScheduleTagsForList(allFacilities, schema);
        }
      }
    } catch (e) {}

    try {
      const cachedMasters = localStorage.getItem(masterKey);
      if (cachedMasters) {
        const parsedM = JSON.parse(cachedMasters);
        if (parsedM && typeof parsedM === "object") bucketMasters = parsedM;
      }
    } catch (e) {}

    initSidebarFilters(schema);
    applyFilters();
    checkHashAndOpenDetail();

    if (CFG.GAS_API_URL) {
      await syncFromCloud(false);
    }
  }

  async function syncFromCloud(manual = false) {
    if (!CFG.GAS_API_URL) return;
    const bucket = getCurrentBucket();
    const bucketKey = getCurrentBucketStorageKey();
    const masterKey = getCurrentMastersStorageKey();

    setSyncBadge("loading", "同期中...");
    try {
      const res = await fetch(`${CFG.GAS_API_URL}?bucket=${encodeURIComponent(bucket)}&t=${Date.now()}`, { cache: "no-store" });
      const data = await res.json();
      if (data.status === "ok" && Array.isArray(data.facilities)) {
        let fetched = data.facilities;

        const schema = window.PAGE_SCHEMA;
        const targetCanonical = getCanonicalServiceId(schema.serviceId);
        const hasTarget = fetched.some(item => isMatchingCurrentService(item, targetCanonical));

        if (!hasTarget) {
          const allRes = await fetch(`${CFG.GAS_API_URL}?bucket=all&t=${Date.now()}`, { cache: "no-store" });
          const allData = await allRes.json();
          if (allData.status === "ok" && Array.isArray(allData.facilities)) {
            const rescued = allData.facilities.filter(item => isMatchingCurrentService(item, targetCanonical));
            if (rescued.length > 0) {
              fetched = [...fetched, ...rescued];
            }
          }
        }

        allFacilities = fetched;
        syncOpenScheduleTagsForList(allFacilities, schema);

        if (data.masters && typeof data.masters === "object") {
          bucketMasters = data.masters;
          safeSetLocalStorage(masterKey, bucketMasters);
        }
        safeSetLocalStorage(bucketKey, allFacilities);
        initSidebarFilters(schema);
        applyFilters();
        checkHashAndOpenDetail();
        setSyncBadge("ok", "クラウド同期済");
        if (manual) showToast("最新データに同期しました");
      } else {
        throw new Error(data.message || "取得失敗");
      }
    } catch (e) {
      setSyncBadge("error", "オフライン");
      if (manual) showToast("クラウド同期に失敗しました");
    }
  }

  async function saveToCloud() {
    const bucket = getCurrentBucket();
    const bucketKey = getCurrentBucketStorageKey();
    safeSetLocalStorage(bucketKey, allFacilities);
    if (!CFG.GAS_API_URL) return;
    setSyncBadge("loading", "保存中...");
    try {
      const res = await fetch(CFG.GAS_API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          bucket: bucket,
          facilities: allFacilities
        })
      });
      const result = await res.json();
      if (result.status === "ok") {
        setSyncBadge("ok", "クラウド保存済");
      } else {
        throw new Error(result.message || "保存失敗");
      }
    } catch (e) {
      setSyncBadge("error", "保存エラー");
      showToast("クラウド保存エラー: " + (e.message || e));
    }
  }

  async function saveMastersToCloud() {
    const bucket = getCurrentBucket();
    safeSetLocalStorage(getCurrentMastersStorageKey(), bucketMasters);
    if (!CFG.GAS_API_URL) return;
    setSyncBadge("loading", "設定保存中...");
    try {
      const res = await fetch(CFG.GAS_API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "save_masters",
          bucket: bucket,
          masters: bucketMasters
        })
      });
      const result = await res.json();
      if (result.status === "ok") {
        setSyncBadge("ok", "クラウド保存済");
      } else {
        throw new Error(result.message || "設定保存失敗");
      }
    } catch (e) {
      setSyncBadge("error", "設定保存エラー");
      showToast("表示項目設定のクラウド保存エラー: " + (e.message || e));
    }
  }

  function setSyncBadge(state, text) {
    const icon = document.getElementById("syncStatusIcon");
    const label = document.getElementById("syncStatusText");
    if (label) label.textContent = text;
    if (!icon) return;
    if (state === "loading") icon.className = "fa-solid fa-arrows-rotate fa-spin text-teal-600";
    else if (state === "ok") icon.className = "fa-solid fa-cloud-check text-emerald-600";
    else icon.className = "fa-solid fa-cloud-exclamation text-rose-500";
  }

  function openFilterDrawer() {
    const drawer = document.getElementById("filterDrawer");
    if (!drawer) return;
    drawer.classList.remove("hidden");
    document.body.classList.add("overflow-hidden", "lg:overflow-auto");
  }

  function closeFilterDrawer() {
    const drawer = document.getElementById("filterDrawer");
    if (!drawer) return;
    drawer.classList.add("hidden");
    document.body.classList.remove("overflow-hidden", "lg:overflow-auto");
  }

  function renderPageShell(schema) {
    const { major, sub } = CFG.resolveService(schema.serviceId);
    const hideHoursAndHolidays = isFacilityMajorCategory(schema.serviceId);
    const enableClinicSchedule = isClinicScheduleService(schema.serviceId);
    const showMonthlyFeeSort = getCanonicalServiceId(schema.serviceId) === "yuuryou_home";
    const activeAreas = getActiveAreas();
    document.title = `${sub.name} | ケアナビ Pro 長崎市`;

    if (!document.querySelector('link[rel="icon"]')) {
      const link = document.createElement("link");
      link.rel = "icon";
      link.href = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🏥</text></svg>";
      document.head.appendChild(link);
    }

    const currentCanonical = getCanonicalServiceId(schema.serviceId);
    const siblingServices = Array.isArray(major?.services) ? major.services : [];
    const crossServiceNavHtml = siblingServices.length > 1 ? `
      <nav aria-label="同系統サービス横断切替" class="bg-slate-50 border-b border-slate-200">
        <div class="max-w-[1600px] mx-auto px-3 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span class="text-[11px] font-bold text-slate-500 shrink-0 mr-1 hidden sm:inline">
            <i class="fa-solid fa-layer-group text-teal-600 mr-1"></i>${escapeHtml(major.title)}:
          </span>
          ${siblingServices.map(navItem => {
            const href = navItem.page || navItem.href || `${navItem.id}.html`;
            const isActive = getCanonicalServiceId(navItem.id) === currentCanonical;
            return `
              <a href="${escapeHtml(href)}"
                class="px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 shrink-0 ${
                  isActive
                    ? `${sub.bar} text-white shadow-2xs`
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-teal-50 hover:border-teal-300 hover:text-teal-800"
                }">
                <i class="fa-solid ${navItem.icon || "fa-building"} ${isActive ? "text-white" : "text-slate-400"}"></i>
                <span>${escapeHtml(navItem.name)}</span>
              </a>
            `;
          }).join("")}
        </div>
      </nav>
    ` : "";

    document.getElementById("appRoot").innerHTML = `
      <header class="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-xs">
        <div class="max-w-[1600px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <a href="index.html" class="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 shrink-0">
              <i class="fa-solid fa-arrow-left"></i><span>トップへ</span>
            </a>
            <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl ${sub.bar} text-white flex items-center justify-center shrink-0">
              <i class="fa-solid ${sub.icon} text-sm"></i>
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="hidden sm:inline text-xs font-bold ${major.colorText}">${escapeHtml(major.title)}</span>
                <span class="hidden sm:inline text-slate-300">/</span>
                <h1 class="font-bold text-slate-900 text-sm sm:text-lg truncate">${escapeHtml(sub.name)}</h1>
              </div>
              <p class="hidden md:block text-xs text-slate-500 truncate">${escapeHtml(sub.desc)}</p>
            </div>
          </div>

          <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button type="button" id="syncBtn" class="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-600 flex items-center gap-1.5">
              <i id="syncStatusIcon" class="fa-solid fa-cloud text-slate-400"></i>
              <span id="syncStatusText" class="hidden sm:inline">ローカル</span>
            </button>
            <button type="button" id="openDisplayMasterBtn" title="このサービスのカード一覧に表示する項目・順番を設定" class="px-2.5 py-2 rounded-lg border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-800 text-xs sm:text-sm font-bold flex items-center gap-1.5">
              <i class="fa-solid fa-sliders"></i><span class="hidden md:inline">表示項目</span>
            </button>
            <button type="button" id="openCsvBtn" class="px-2.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold flex items-center gap-1.5">
              <i class="fa-solid fa-file-csv text-emerald-600"></i><span class="hidden sm:inline">CSV入出力</span>
            </button>
            <button type="button" id="openBulkDeleteBtn" class="px-2.5 py-2 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 text-xs sm:text-sm font-bold flex items-center gap-1.5">
              <i class="fa-solid fa-trash-can"></i><span class="hidden md:inline">一括削除</span>
            </button>
            <button type="button" id="openNewBtn" class="px-3.5 py-2 rounded-lg ${sub.bar} hover:opacity-95 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-xs">
              <i class="fa-solid fa-plus"></i><span>新規登録</span>
            </button>
          </div>
        </div>
      </header>

      ${crossServiceNavHtml}

      <div class="max-w-[1600px] mx-auto flex flex-col lg:flex-row min-h-[calc(100vh-4rem)]">
        <aside id="filterDrawer" class="hidden lg:block fixed inset-0 z-50 lg:static lg:z-auto bg-slate-900/60 lg:bg-transparent">
          <div id="filterDrawerPanel" class="w-[88vw] max-w-[360px] lg:w-80 xl:w-[340px] h-full lg:h-auto bg-white lg:border-r border-slate-200 flex flex-col">
            <div class="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-white shrink-0">
              <div class="font-bold text-sm text-slate-800 flex items-center gap-1.5">
                <i class="fa-solid fa-filter text-teal-600"></i>
                <span>${escapeHtml(sub.name)} 絞り込み</span>
              </div>
              <div class="flex items-center gap-2">
                <button type="button" id="resetFilterBtn" class="text-xs text-slate-500 hover:text-rose-600 font-medium px-2 py-1 rounded hover:bg-slate-100">条件クリア</button>
                <button type="button" id="closeFilterDrawerBtn" aria-label="閉じる" class="lg:hidden w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center">
                  <i class="fa-solid fa-xmark text-base"></i>
                </button>
              </div>
            </div>

            <div class="p-4 overflow-y-auto flex-1 space-y-3.5">
              <div id="driveTimeMount"></div>

              <div class="bg-amber-50/70 border border-amber-200 rounded-xl p-3">
                <label class="flex items-center justify-between cursor-pointer">
                  <span class="text-xs font-bold text-slate-800"><i class="fa-solid fa-star text-amber-500 mr-1"></i>お気に入りのみ表示</span>
                  <input type="checkbox" id="favoriteOnlyToggle" class="rounded text-amber-500 w-4 h-4">
                </label>
              </div>

              <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                <label class="block text-xs font-bold text-slate-800">主担当エリア（地域包括）</label>
                <div id="mainAreaFilters" class="flex flex-wrap gap-1.5"></div>
              </div>

              <div id="dynamicFilterGroups" class="space-y-3"></div>
            </div>

            <div class="lg:hidden p-3 border-t border-slate-200 bg-white shrink-0">
              <button type="button" id="applyFilterMobileBtn"
                class="w-full py-3 rounded-xl ${sub.bar} text-white text-sm font-bold shadow-sm flex items-center justify-center gap-2">
                <i class="fa-solid fa-check"></i>
                <span>この条件で結果を見る（<span id="drawerResultCount">0</span>件）</span>
              </button>
            </div>
          </div>
        </aside>

        <main class="flex-1 p-3 sm:p-6 min-w-0">
          <div class="bg-white rounded-xl border border-slate-200 p-3 sm:p-3.5 mb-3 shadow-2xs">
            <div class="flex items-center gap-2">
              <div class="relative flex-1">
                <i class="fa-solid fa-magnifying-glass text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 text-xs sm:text-sm"></i>
                <input type="text" id="searchInput"
                  placeholder="フリーワード検索（事業所名・法人名・電話番号・住所・メモ...）"
                  class="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs sm:text-sm focus:bg-white focus:border-teal-500 outline-none" />
                <button type="button" id="clearSearchInputBtn" title="検索ワードをクリア"
                  class="hidden absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200 flex items-center justify-center">
                  <i class="fa-solid fa-xmark text-xs"></i>
                </button>
              </div>
            </div>
          </div>

          <div class="bg-white rounded-xl border border-slate-200 p-3 sm:p-3.5 mb-4 flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <button type="button" id="openFilterDrawerBtn" class="lg:hidden px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs">
                <i class="fa-solid fa-sliders"></i><span>絞り込み・移動時間</span>
              </button>
              <div class="flex items-baseline gap-1.5">
                <span id="resultCount" class="text-xl sm:text-2xl font-bold text-teal-600 font-mono">0</span>
                <span class="text-xs text-slate-600 font-medium">件を表示中</span>
                <span class="text-xs text-slate-400">/ 登録全 <span id="totalCount">0</span> 件</span>
              </div>
            </div>

            <div class="flex items-center gap-2">
              <select id="sortSelect" class="bg-slate-50 border border-slate-300 text-xs sm:text-sm rounded-lg px-2.5 py-1.5 font-medium">
                <option value="updated">更新日が新しい順</option>
                <option value="favorite">お気に入り優先</option>
                ${showMonthlyFeeSort ? `<option value="fee_asc">月額料金が安い順</option>` : ""}
                ${showMonthlyFeeSort ? `<option value="fee_desc">月額料金が高い順</option>` : ""}
                <option value="drive">移動時間が短い順</option>
                <option value="name">事業所名（五十音順）</option>
              </select>
            </div>
          </div>

          <div id="facilityContainer" class="grid grid-cols-1 xl:grid-cols-2 gap-4"></div>

          <div id="emptyState" class="hidden bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <p class="font-bold text-slate-800 mb-1">該当する「${escapeHtml(sub.name)}」のデータがありません</p>
            <p class="text-xs text-slate-500 mb-4">右上の「新規登録」または「CSV入出力」から登録できます。</p>
          </div>
        </main>
      </div>

      <div id="detailModal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-slate-900/65 flex items-center justify-center p-2 sm:p-5">
        <div id="detailModalContent" class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"></div>
      </div>

      <div id="displayMasterModal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 flex items-center justify-center p-2 sm:p-5">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-indigo-50/70">
            <div class="min-w-0">
              <h2 class="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                <i class="fa-solid fa-sliders text-indigo-600"></i>
                <span>一覧表示項目設定（${escapeHtml(sub.name)}）</span>
              </h2>
              <p class="text-[11px] text-slate-600 mt-0.5">カード一覧に表示する項目（選択肢単位）と表示順を、このサービス専用で設定・クラウド保存します。</p>
            </div>
            <button type="button" id="closeDisplayMasterBtn" class="p-1.5 text-slate-400 hover:text-slate-700 shrink-0"><i class="fa-solid fa-xmark text-lg"></i></button>
          </div>

          <div class="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" onclick="window.__bulkToggleDisplayMaster('all_on')" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-bold text-slate-700">すべて表示</button>
              <button type="button" onclick="window.__bulkToggleDisplayMaster('options_on')" class="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 hover:bg-amber-100 font-bold text-amber-800">選択肢をすべてON</button>
              <button type="button" onclick="window.__bulkToggleDisplayMaster('options_off')" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-medium text-slate-600">選択肢をすべてOFF</button>
            </div>
            <button type="button" id="resetDisplayMasterBtn" class="text-xs text-rose-600 hover:underline font-medium">初期設定に戻す</button>
          </div>

          <div id="displayMasterList" class="p-4 sm:p-5 overflow-y-auto flex-1 space-y-1.5"></div>

          <div class="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            <span class="text-[11px] text-slate-500">※ ここで非表示にした項目も「詳細を見る」画面ではすべて確認できます</span>
            <div class="flex items-center gap-2 shrink-0">
              <button type="button" id="cancelDisplayMasterBtn" class="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-medium text-slate-700">キャンセル</button>
              <button type="button" id="saveDisplayMasterBtn" class="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-xs">保存する</button>
            </div>
          </div>
        </div>
      </div>

      <div id="facilityModal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 flex items-center justify-center p-2 sm:p-5">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <h2 id="modalTitle" class="text-base sm:text-lg font-bold text-slate-900">${escapeHtml(sub.name)} 新規登録</h2>
            <button type="button" id="closeModalBtn" class="p-1.5 text-slate-400 hover:text-slate-700"><i class="fa-solid fa-xmark text-lg"></i></button>
          </div>
          <form id="facilityForm" class="p-5 overflow-y-auto flex-1 space-y-5">
            <input type="hidden" id="formId" />
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div class="sm:col-span-2">
                <label class="block text-xs font-bold text-slate-700 mb-1">事業所・施設名 <span class="text-rose-500">*</span></label>
                <input type="text" id="formName" required class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">運営法人名</label>
                <input type="text" id="formCorp" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">介護保険事業所番号</label>
                <input type="text" id="formCode" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">電話番号 1（代表）</label>
                <input type="tel" id="formPhone" placeholder="例：095-800-0000" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">電話番号 2（直通・携帯）</label>
                <input type="tel" id="formPhone2" placeholder="例：090-0000-0000" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">FAX番号</label>
                <input type="tel" id="formFax" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  主担当エリア（地域包括）
                  <span id="areaAutoDetectedBadge" class="hidden ml-1 px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 text-[10px] font-bold">住所から自動判定</span>
                </label>
                <select id="formArea" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                  ${activeAreas.map(a => `<option value="${a}">${a}</option>`).join("")}
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">窓口担当者</label>
                <input type="text" id="formContact" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div class="sm:col-span-2 lg:col-span-3">
                <label class="block text-xs font-bold text-slate-700 mb-1">所在地（住所） <span class="text-[11px] font-normal text-slate-400">※入力すると主担当エリア（地域包括）を自動判定します</span></label>
                <input type="text" id="formAddress" placeholder="例：長崎市茂里町1-1" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">対応エリア（詳細）</label>
                <input type="text" id="formAreaText" placeholder="例：長崎市全域（旧外海・琴海除く）" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div class="${hideHoursAndHolidays ? "hidden" : ""}">
                <label class="block text-xs font-bold text-slate-700 mb-1">営業時間</label>
                <input type="text" id="formHours" placeholder="例：8:30〜17:30" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div class="${hideHoursAndHolidays ? "hidden" : ""}">
                <label class="block text-xs font-bold text-slate-700 mb-1">定休日</label>
                <input type="text" id="formHolidays" placeholder="例：日曜・12/30〜1/3" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div class="sm:col-span-2 lg:col-span-3">
                <label class="block text-xs font-bold text-slate-700 mb-1">ホームページURL</label>
                <input type="url" id="formHomepage" placeholder="https://..." class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
            </div>

            <div class="border-t border-slate-200 pt-4">
              <h3 class="text-xs font-bold text-teal-800 uppercase tracking-wider mb-3">
                <i class="fa-solid ${sub.icon} mr-1"></i>${escapeHtml(sub.name)} 専用詳細項目
              </h3>
              <div id="dynamicFormFields" class="space-y-4"></div>
            </div>

            ${enableClinicSchedule ? `
              <div id="modalClinicScheduleBuilder" class="border-t border-pink-200 pt-4 space-y-3 bg-pink-50/40 rounded-xl p-3.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 class="text-xs font-bold text-pink-900 uppercase tracking-wider">
                      <i class="fa-solid fa-table-cells text-pink-600 mr-1"></i>診療時間・営業曜日表ビルダー
                    </h3>
                    <p class="text-[11px] text-slate-600">曜日セルをクリックして「○」「休診」「予約」などを切り替えられます（このまま保存されます）</p>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    <button type="button" onclick="window.__applyModalCsPreset('standard')" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-pink-50 text-xs font-bold text-slate-700">標準(木土PM休)</button>
                    <button type="button" onclick="window.__applyModalCsPreset('weekday_all')" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-pink-50 text-xs font-bold text-slate-700">平日のみ</button>
                    <button type="button" onclick="window.__applyModalCsPreset('clear')" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-rose-50 text-xs text-rose-600">全休診</button>
                  </div>
                </div>

                <div class="border border-slate-300 rounded-xl overflow-x-auto bg-white">
                  <table class="w-full text-xs text-center border-collapse min-w-[560px]">
                    <thead>
                      <tr class="bg-pink-200/80 text-slate-900 font-bold border-b border-slate-300">
                        <th class="px-2.5 py-2 border-r border-slate-300 w-44">診療時間</th>
                        ${MATRIX_DAYS.map(d => `<th class="px-2 py-2 border-r border-slate-300 w-14">${d}</th>`).join("")}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td class="p-1.5 border border-slate-300 bg-slate-50/70">
                          <textarea id="modalCsAmHoursInput" rows="2" placeholder="9:00〜12:30&#10;【受付 12:00まで】"
                            class="w-full px-2 py-1 border border-slate-300 rounded text-xs font-bold text-center bg-white"></textarea>
                        </td>
                        <td colspan="6" class="p-0"><table class="w-full border-collapse"><tr id="modalCsAmCellsRow"></tr></table></td>
                      </tr>
                      <tr>
                        <td class="p-1.5 border border-slate-300 bg-slate-50/70">
                          <textarea id="modalCsPmHoursInput" rows="2" placeholder="14:30〜18:00&#10;【受付 17:30まで】"
                            class="w-full px-2 py-1 border border-slate-300 rounded text-xs font-bold text-center bg-white"></textarea>
                        </td>
                        <td colspan="6" class="p-0"><table class="w-full border-collapse"><tr id="modalCsPmCellsRow"></tr></table></td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label for="modalCsNotesInput" class="block text-xs font-bold text-slate-700 mb-1">注釈・休診日備考</label>
                    <textarea id="modalCsNotesInput" rows="2" placeholder="例：木曜（午後）・土曜（午後）・日曜・祝日休診"
                      class="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"></textarea>
                  </div>
                  <div>
                    <div class="text-xs font-bold text-slate-700 mb-1">プレビュー</div>
                    <div id="modalCsVisualPreviewBox" class="bg-white border border-slate-200 rounded-xl p-2.5"></div>
                  </div>
                </div>
              </div>
            ` : ""}

            <div class="bg-emerald-50/50 border border-emerald-200 rounded-xl p-3.5 space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div class="text-xs font-bold text-emerald-900"><i class="fa-solid fa-images text-emerald-600 mr-1"></i>事業所・設備写真（Google Driveに自動保存・複数枚スライド表示）</div>
                  <div class="text-[11px] text-slate-500">選択すると自動でGoogle Driveへアップロードされ、高速表示されます</div>
                </div>
                <label class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                  <i class="fa-solid fa-camera mr-1"></i>写真を追加（複数可）
                  <input type="file" id="formPhotosInput" accept="image/*" multiple class="hidden" />
                </label>
              </div>
              <div id="formPhotosPreview" class="grid grid-cols-2 sm:grid-cols-4 gap-2"></div>
            </div>

            <div class="bg-blue-50/50 border border-blue-200 rounded-xl p-3.5 space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div class="text-xs font-bold text-blue-900"><i class="fa-solid fa-paperclip text-blue-600 mr-1"></i>パンフレット・料金表・添付資料（Google Driveに自動保存・最大25MB）</div>
                  <div class="text-[11px] text-slate-500">PDF・画像・Excel・Word等を複数添付して共有できます</div>
                </div>
                <label class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer">
                  <i class="fa-solid fa-file-arrow-up mr-1"></i>ファイルを追加
                  <input type="file" id="formAttachmentsInput" multiple class="hidden" />
                </label>
              </div>
              <div id="formAttachmentsPreview" class="space-y-1.5"></div>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">ケアマネ共有メモ・特色</label>
              <textarea id="formMemo" rows="3" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"></textarea>
            </div>

            <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" id="cancelModalBtn" class="px-4 py-2 rounded-lg border border-slate-300 text-sm">キャンセル</button>
              <button type="submit" id="submitFacilityBtn" class="px-5 py-2 rounded-lg ${sub.bar} text-white text-sm font-bold">保存する</button>
            </div>
          </form>
        </div>
      </div>

      <div id="photoLightbox" class="hidden fixed inset-0 z-[70] bg-black/95 flex flex-col justify-between select-none">
        <div class="px-4 py-3 flex items-center justify-between text-white bg-black/50">
          <div class="flex items-center gap-2 min-w-0">
            <span id="lightboxCounter" class="px-2.5 py-0.5 rounded bg-emerald-600 text-xs font-bold shrink-0">1 / 1</span>
            <h3 id="lightboxTitle" class="text-sm font-bold truncate"></h3>
          </div>
          <button type="button" id="closeLightboxBtn" class="w-9 h-9 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center">
            <i class="fa-solid fa-xmark text-lg"></i>
          </button>
        </div>
        <div class="relative flex-1 flex items-center justify-center p-4 overflow-hidden">
          <button type="button" id="lightboxPrevBtn" class="absolute left-4 z-10 w-11 h-11 rounded-full bg-white/20 hover:bg-white/40 text-white flex items-center justify-center">
            <i class="fa-solid fa-chevron-left text-lg"></i>
          </button>
          <img id="lightboxImg" alt="拡大写真" onerror="window.__handleBrokenImage(this)" class="max-w-full max-h-[82vh] object-contain rounded-lg shadow-2xl opacity-100" />
          <button type="button" id="lightboxNextBtn" class="absolute right-4 z-10 w-11 h-11 rounded-full bg-white/20 hover:bg-white/40 text-white flex items-center justify-center">
            <i class="fa-solid fa-chevron-right text-lg"></i>
          </button>
        </div>
        <div id="lightboxCaption" class="px-4 py-2.5 text-center text-xs text-white/80 bg-black/50 truncate"></div>
      </div>

      <div id="csvModal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 flex items-center justify-center p-2 sm:p-5">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <h2 class="text-base sm:text-lg font-bold text-slate-900">
              <i class="fa-solid fa-file-csv text-emerald-600 mr-1.5"></i>${escapeHtml(sub.name)} CSV入出力
            </h2>
            <button type="button" id="closeCsvBtn" class="p-1.5 text-slate-400 hover:text-slate-700"><i class="fa-solid fa-xmark text-lg"></i></button>
          </div>
          <div class="p-5 overflow-y-auto space-y-5 text-sm">
            <div class="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-3">
              <div class="font-bold text-emerald-900">1. CSVエクスポート（書き出し・ひな形ダウンロード）</div>
              <p class="text-xs text-slate-600">
                「${escapeHtml(sub.name)}」のCSV出力、または全サービス統合の一括CSVバックアップを出力します。
              </p>
              <div class="flex flex-wrap gap-2">
                <button type="button" id="exportServiceCsvBtn" class="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5">
                  <i class="fa-solid fa-download"></i><span>${escapeHtml(sub.name)}の登録データをCSV出力</span>
                </button>
                <button type="button" id="exportTemplateCsvBtn" class="px-4 py-2 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-50 text-emerald-800 text-xs sm:text-sm font-bold flex items-center gap-1.5">
                  <i class="fa-solid fa-file-lines"></i><span>新規登録用テンプレート（空CSV）出力</span>
                </button>
                <button type="button" id="exportAllBucketsCsvBtn" class="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5">
                  <i class="fa-solid fa-database"></i><span>全事業所一括CSVダウンロード（全サービス）</span>
                </button>
              </div>
            </div>

            <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div class="font-bold text-slate-900">2. CSVインポート（一括取り込み・更新）</div>
              <ul class="text-xs text-slate-600 space-y-1 list-disc list-inside">
                <li><strong>新規追加：</strong>IDが空欄、または未登録のIDの行は新規登録されます（<strong class="text-teal-700">主担当エリアが空欄の場合は住所から自動判定</strong>）。</li>
                <li><strong>上書き更新：</strong>エクスポートしたCSVのIDをそのまま残して編集すると既存データが更新されます。</li>
                <li><strong>複数選択項目：</strong>「<code class="bg-white px-1 border rounded">;</code>（セミコロン）」または「<code class="bg-white px-1 border rounded">、</code>」区切りで複数指定できます。</li>
              </ul>

              <div class="flex flex-wrap items-center gap-3 pt-1">
                <label class="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-bold cursor-pointer flex items-center gap-1.5">
                  <i class="fa-solid fa-folder-open"></i><span>CSVファイルを選択</span>
                  <input type="file" id="csvFileInput" accept=".csv,text/csv" class="hidden" />
                </label>
                <span id="csvFileName" class="text-xs text-slate-500">選択されていません</span>
              </div>

              <div id="csvPreviewBox" class="hidden space-y-2 pt-2">
                <div id="csvPreviewSummary" class="text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2"></div>
                <div class="max-h-48 overflow-auto border border-slate-200 rounded-lg bg-white">
                  <table class="w-full text-xs text-left border-collapse">
                    <thead id="csvPreviewHead" class="bg-slate-100 text-slate-700 sticky top-0"></thead>
                    <tbody id="csvPreviewBody" class="divide-y divide-slate-100"></tbody>
                  </table>
                </div>
                <div class="flex justify-end pt-2">
                  <button type="button" id="executeCsvImportBtn" class="px-5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-bold">
                    この内容で一括取り込みを実行する
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div id="bulkDeleteModal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 flex items-center justify-center p-2 sm:p-5">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-rose-50">
            <h2 class="text-base sm:text-lg font-bold text-rose-900">
              <i class="fa-solid fa-trash-can text-rose-600 mr-1.5"></i>${escapeHtml(sub.name)} 一括削除
            </h2>
            <button type="button" id="closeBulkDeleteBtn" class="p-1.5 text-slate-400 hover:text-slate-700"><i class="fa-solid fa-xmark text-lg"></i></button>
          </div>
          <div class="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <button type="button" id="bulkSelectAllBtn" class="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100">すべて選択</button>
              <button type="button" id="bulkSelectFilteredBtn" class="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100">現在の絞り込み結果を選択</button>
              <button type="button" id="bulkUnselectAllBtn" class="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-500 hover:bg-slate-100">選択解除</button>
            </div>
            <span class="text-xs font-bold text-rose-700">選択中: <span id="bulkSelectedCount" class="text-base font-mono">0</span> 件</span>
          </div>
          <div id="bulkDeleteList" class="p-4 overflow-y-auto flex-1 divide-y divide-slate-100"></div>
          <div class="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            <span class="text-xs text-slate-500">※削除するとクラウドデータからも完全に削除されます</span>
            <div class="flex items-center gap-2">
              <button type="button" id="cancelBulkDeleteBtn" class="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm">キャンセル</button>
              <button type="button" id="executeBulkDeleteBtn" class="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold disabled:opacity-40" disabled>
                選択した事業所を一括削除する
              </button>
            </div>
          </div>
        </div>
      </div>

      <div id="toastContainer" class="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none"></div>
    `;

    document.getElementById("syncBtn").onclick = () => syncFromCloud(true);

    if (enableClinicSchedule) {
      const mAmEl = document.getElementById("modalCsAmHoursInput");
      const mPmEl = document.getElementById("modalCsPmHoursInput");
      const mNotesEl = document.getElementById("modalCsNotesInput");
      if (mAmEl) {
        mAmEl.oninput = e => {
          if (!modalDraftClinicSchedule) return;
          modalDraftClinicSchedule.amHours = e.target.value;
          renderModalClinicScheduleBuilderUI();
        };
      }
      if (mPmEl) {
        mPmEl.oninput = e => {
          if (!modalDraftClinicSchedule) return;
          modalDraftClinicSchedule.pmHours = e.target.value;
          renderModalClinicScheduleBuilderUI();
        };
      }
      if (mNotesEl) {
        mNotesEl.oninput = e => {
          if (!modalDraftClinicSchedule) return;
          modalDraftClinicSchedule.notes = e.target.value;
          renderModalClinicScheduleBuilderUI();
        };
      }
    }

    document.getElementById("openDisplayMasterBtn").onclick = openDisplayMasterModal;
    document.getElementById("closeDisplayMasterBtn").onclick = () => document.getElementById("displayMasterModal").classList.add("hidden");
    document.getElementById("cancelDisplayMasterBtn").onclick = () => document.getElementById("displayMasterModal").classList.add("hidden");
    document.getElementById("resetDisplayMasterBtn").onclick = resetDisplayMasterDraft;
    document.getElementById("saveDisplayMasterBtn").onclick = saveDisplayMasterConfig;

    document.getElementById("openNewBtn").onclick = () => openFormModal();
    document.getElementById("closeModalBtn").onclick = () => document.getElementById("facilityModal").classList.add("hidden");
    document.getElementById("cancelModalBtn").onclick = () => document.getElementById("facilityModal").classList.add("hidden");
    document.getElementById("facilityForm").onsubmit = handleSave;

    document.getElementById("openFilterDrawerBtn").onclick = openFilterDrawer;
    document.getElementById("closeFilterDrawerBtn").onclick = closeFilterDrawer;
    document.getElementById("applyFilterMobileBtn").onclick = closeFilterDrawer;
    document.getElementById("filterDrawer").onclick = e => {
      if (e.target.id === "filterDrawer") closeFilterDrawer();
    };

    const addrInput = document.getElementById("formAddress");
    const areaSelect = document.getElementById("formArea");
    const autoBadge = document.getElementById("areaAutoDetectedBadge");
    areaSelect.addEventListener("change", () => {
      isAreaManuallyOverridden = true;
      autoBadge.classList.add("hidden");
    });
    const runAutoAreaDetect = () => {
      if (isAreaManuallyOverridden) return;
      const detected = detectHoukatsuFromAddress(addrInput.value);
      if (detected && activeAreas.includes(detected)) {
        areaSelect.value = detected;
        autoBadge.classList.remove("hidden");
      }
    };
    addrInput.addEventListener("input", runAutoAreaDetect);
    addrInput.addEventListener("change", runAutoAreaDetect);
    addrInput.addEventListener("blur", runAutoAreaDetect);

    const photoUploadCfg = schema.photoUpload || {};
    const maxDim = Number(photoUploadCfg.maxDim) || 1600;
    const quality = Number(photoUploadCfg.quality) || 0.82;

    document.getElementById("formPhotosInput").onchange = async e => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      const submitBtn = document.getElementById("submitFacilityBtn");
      if (submitBtn) submitBtn.disabled = true;
      showToast(`Google Driveへ写真をアップロード中... (${files.length}枚)`);
      try {
        for (const f of files) {
          try {
            const compressed = await compressImageToDataUrl(f, maxDim, quality);
            const driveUrl = await uploadDataUrlToDrive(compressed, f.name, "image/jpeg");
            const displayUrl = normalizeDisplayImageUrl(driveUrl);
            draftPhotos.push({ name: f.name, url: displayUrl, dataUrl: displayUrl });
            renderDraftMediaPreviews();
          } catch (err) {
            console.error(err);
            showToast(`「${f.name}」のアップロードに失敗しました`);
          }
        }
      } finally {
        e.target.value = "";
        if (submitBtn) submitBtn.disabled = false;
      }
    };

    document.getElementById("formAttachmentsInput").onchange = async e => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      const submitBtn = document.getElementById("submitFacilityBtn");
      if (submitBtn) submitBtn.disabled = true;
      showToast(`Google Driveへ資料をアップロード中... (${files.length}件)`);
      try {
        for (const f of files) {
          if (f.size > 25 * 1024 * 1024) {
            showToast(`「${f.name}」は25MBを超えているためスキップしました`);
            continue;
          }
          try {
            const rawDataUrl = await readFileAsDataUrl(f);
            const driveUrl = await uploadDataUrlToDrive(rawDataUrl, f.name, f.type || "application/octet-stream");
            draftAttachments.push({ name: f.name, type: f.type, size: f.size, url: driveUrl, dataUrl: driveUrl });
            renderDraftMediaPreviews();
          } catch (err) {
            console.error(err);
            showToast(`「${f.name}」のアップロードに失敗しました`);
          }
        }
      } finally {
        e.target.value = "";
        if (submitBtn) submitBtn.disabled = false;
      }
    };

    document.getElementById("closeLightboxBtn").onclick = () => document.getElementById("photoLightbox").classList.add("hidden");
    document.getElementById("lightboxPrevBtn").onclick = () => stepLightbox(-1);
    document.getElementById("lightboxNextBtn").onclick = () => stepLightbox(1);
    document.getElementById("photoLightbox").onclick = e => {
      if (e.target.id === "photoLightbox") document.getElementById("photoLightbox").classList.add("hidden");
    };

    document.getElementById("detailModal").onclick = e => {
      if (e.target.id === "detailModal") closeDetailModal(true);
    };

    document.getElementById("openCsvBtn").onclick = openCsvModal;
    document.getElementById("closeCsvBtn").onclick = () => document.getElementById("csvModal").classList.add("hidden");
    document.getElementById("exportServiceCsvBtn").onclick = () => exportCsv(false);
    document.getElementById("exportTemplateCsvBtn").onclick = () => exportCsv(true);
    document.getElementById("exportAllBucketsCsvBtn").onclick = exportAllFacilitiesCsvFromEngine;
    document.getElementById("csvFileInput").onchange = handleCsvFileSelect;
    document.getElementById("executeCsvImportBtn").onclick = executeCsvImport;

    document.getElementById("openBulkDeleteBtn").onclick = openBulkDeleteModal;
    document.getElementById("closeBulkDeleteBtn").onclick = () => document.getElementById("bulkDeleteModal").classList.add("hidden");
    document.getElementById("cancelBulkDeleteBtn").onclick = () => document.getElementById("bulkDeleteModal").classList.add("hidden");
    document.getElementById("bulkSelectAllBtn").onclick = () => toggleBulkCheckboxes("all");
    document.getElementById("bulkSelectFilteredBtn").onclick = () => toggleBulkCheckboxes("filtered");
    document.getElementById("bulkUnselectAllBtn").onclick = () => toggleBulkCheckboxes("none");
    document.getElementById("executeBulkDeleteBtn").onclick = executeBulkDelete;
  }

  function compressImageToDataUrl(file, maxDim = 1600, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = reject;
        img.src = ev.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = ev => resolve(ev.target.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function renderDraftMediaPreviews() {
    const pBox = document.getElementById("formPhotosPreview");
    const aBox = document.getElementById("formAttachmentsPreview");

    pBox.innerHTML = draftPhotos.length
      ? draftPhotos.map((p, i) => {
          const src = normalizeDisplayImageUrl(p.url || p.dataUrl || p.src || "");
          return `
            <div class="relative aspect-video rounded-lg overflow-hidden border border-slate-300 bg-slate-100">
              <img src="${src}" onerror="window.__handleBrokenImage(this)" class="w-full h-full object-cover" />
              <span class="absolute bottom-0.5 left-1 px-1.5 rounded bg-black/65 text-white text-[10px]">${i + 1}枚目</span>
              <button type="button" onclick="window.__rmFacPhoto(${i})" class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] flex items-center justify-center"><i class="fa-solid fa-xmark"></i></button>
            </div>
          `;
        }).join("")
      : `<div class="col-span-full text-[11px] text-slate-400 py-1">まだ写真が添付されていません</div>`;

    aBox.innerHTML = draftAttachments.length
      ? draftAttachments.map((a, i) => `
          <div class="flex items-center justify-between bg-white border border-blue-200 rounded-lg px-2.5 py-1.5 text-xs">
            <span class="truncate font-medium text-slate-700"><i class="fa-solid fa-file text-blue-500 mr-1.5"></i>${escapeHtml(a.name)}</span>
            <button type="button" onclick="window.__rmFacAttach(${i})" class="text-rose-500 hover:text-rose-700 px-1.5"><i class="fa-solid fa-trash-can"></i></button>
          </div>
        `).join("")
      : `<div class="text-[11px] text-slate-400 py-1">添付資料なし</div>`;
  }

  window.__rmFacPhoto = i => { draftPhotos.splice(i, 1); renderDraftMediaPreviews(); };
  window.__rmFacAttach = i => { draftAttachments.splice(i, 1); renderDraftMediaPreviews(); };

  function getItemPhotos(item) {
    if (!item) return [];
    const cd = item.customData || {};
    const list = Array.isArray(item.photos) ? item.photos : (Array.isArray(cd.photos) ? cd.photos : []);
    return list
      .map((p, i) => {
        if (typeof p === "string") {
          const norm = normalizeDisplayImageUrl(p);
          return norm ? { name: `写真${i + 1}`, url: norm, dataUrl: norm } : null;
        }
        const rawSrc = p && (p.url || p.dataUrl || p.src);
        const norm = normalizeDisplayImageUrl(rawSrc);
        if (norm) return { name: p.name || `写真${i + 1}`, url: norm, dataUrl: norm };
        return null;
      })
      .filter(Boolean);
  }

  function getItemAttachments(item) {
    if (!item) return [];
    const cd = item.customData || {};
    const list = Array.isArray(item.attachments) ? item.attachments : (Array.isArray(cd.attachments) ? cd.attachments : []);
    return list
      .map((a, i) => {
        if (!a) return null;
        const src = a.url || a.dataUrl || "";
        if (!src) return null;
        return {
          name: a.name || `添付資料${i + 1}`,
          type: a.type || a.mimeType || "",
          size: a.size || 0,
          url: src,
          dataUrl: src
        };
      })
      .filter(Boolean);
  }

  window.__slideFacPhoto = (id, delta) => {
    const item = allFacilities.find(f => f.id === id);
    if (!item) return;
    const photos = getItemPhotos(item);
    if (photos.length <= 1) return;
    const cur = cardSlideIndex[id] || 0;
    cardSlideIndex[id] = (cur + delta + photos.length) % photos.length;
    applyFilters();
  };

  window.__openFacLightbox = (id, startIndex = 0) => {
    const item = allFacilities.find(f => f.id === id);
    if (!item) return;
    const photos = getItemPhotos(item);
    if (!photos.length) return;
    lightboxState = {
      photos,
      index: Math.max(0, Math.min(startIndex, photos.length - 1)),
      title: item.name || "写真"
    };
    renderLightbox();
    document.getElementById("photoLightbox").classList.remove("hidden");
  };

  function stepLightbox(delta) {
    if (lightboxState.photos.length <= 1) return;
    lightboxState.index = (lightboxState.index + delta + lightboxState.photos.length) % lightboxState.photos.length;
    renderLightbox();
  }

  function renderLightbox() {
    const cur = lightboxState.photos[lightboxState.index];
    if (!cur) return;
    const imgEl = document.getElementById("lightboxImg");
    imgEl.dataset.fallbackApplied = "0";
    imgEl.classList.remove("opacity-30");
    document.getElementById("lightboxCounter").textContent = `${lightboxState.index + 1} / ${lightboxState.photos.length}`;
    document.getElementById("lightboxTitle").textContent = lightboxState.title;
    imgEl.src = normalizeDisplayImageUrl(cur.url || cur.dataUrl || "");
    document.getElementById("lightboxCaption").textContent = cur.name || "";
  }

  window.__openDetailModal = (id) => {
    renderDetailModal(id, true);
  };

  function closeDetailModal(updateHash = true) {
    currentDetailId = null;
    const modal = document.getElementById("detailModal");
    if (modal) modal.classList.add("hidden");
    if (updateHash && (window.location.hash || "").startsWith("#detail=")) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }
  window.__closeDetailModal = () => closeDetailModal(true);

  window.__copyDetailShareUrl = async (id) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#detail=${encodeURIComponent(id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast("この事業所のダイレクトURLをコピーしました");
    } catch (e) {
      prompt("以下のURLをコピーして共有してください：", shareUrl);
    }
  };

  function renderDetailModal(id, updateHash = true) {
    const item = allFacilities.find(f => f.id === id);
    if (!item) return;
    currentDetailId = id;

    if (updateHash) {
      const targetHash = `#detail=${encodeURIComponent(id)}`;
      if (window.location.hash !== targetHash) {
        history.replaceState(null, "", targetHash);
      }
    }

    const schema = window.PAGE_SCHEMA;
    ensureClinicFilterGroup(schema);
    const { sub } = CFG.resolveService(schema.serviceId);
    const hideHoursAndHolidays = isFacilityMajorCategory(schema.serviceId);
    const enableClinicSchedule = isClinicScheduleService(schema.serviceId);
    const excludeMedCare = isMedicalCareExcludedService(schema.serviceId);
    const cd = item.customData || {};
    const normArea = normalizeItemArea(item);
    const photos = getItemPhotos(item);
    const attachments = getItemAttachments(item);
    const scheduleTableHtml = enableClinicSchedule ? renderClinicScheduleTableHtml(item.clinicSchedule, false) : "";

    const detailRowsHtml = (schema.formFields || []).filter(f => !isWeekdayOrOpenScheduleItem(f) && !(excludeMedCare && isMedicalCareField(f))).map(f => {
      const isMed = isMedicalCareField(f);
      const displayLabel = formatSchemaLabel(f.label);
      let contentHtml = `<span class="text-slate-400">未登録</span>`;

      if (isMinMaxManYenField(f)) {
        const rangeText = formatMonthlyFeeRangeText(getMonthlyFeeRangeForItem(item));
        if (rangeText) {
          contentHtml = `<span class="text-slate-900 font-bold">${escapeHtml(rangeText)}</span>`;
        }
      } else {
        const val = isMed ? extractMedicalCareForItem(item) : cd[f.key];
        const freeKey = isMed ? MEDICAL_CARE_FREE_KEY : (f.freeTextKey || getDepartmentCustomKey(f.key));
        const freeVal = isMed ? getMedicalCareFreeTextForItem(item) : cd[freeKey];

        if (Array.isArray(val) && val.length > 0) {
          const expanded = expandLegacyValues(val);
          contentHtml = `<div class="flex flex-wrap gap-1.5">${expanded.map(v => `<span class="px-2.5 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold">${escapeHtml(v)}</span>`).join("")}</div>`;
        } else if (typeof val === "string" && val.trim()) {
          contentHtml = `<span class="text-slate-800 font-medium whitespace-pre-line">${escapeHtml(val)}</span>`;
        }

        if (typeof freeVal === "string" && freeVal.trim()) {
          contentHtml += `<div class="mt-1.5 text-xs text-teal-900 bg-teal-50/70 border border-teal-200 rounded-md px-2.5 py-1"><span class="font-bold">その他（自由記入）:</span> ${escapeHtml(freeVal)}</div>`;
        } else if (isMed && hasOtherMedicalCare(item)) {
          contentHtml += `<div class="mt-1.5 text-xs text-teal-900 bg-teal-50/70 border border-teal-200 rounded-md px-2.5 py-1"><span class="font-bold">その他（自由記入）:</span> あり</div>`;
        }
      }

      return `
        <div class="py-2.5 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-3 text-xs sm:text-sm">
          <div class="font-bold text-slate-600">${escapeHtml(displayLabel)}</div>
          <div class="sm:col-span-2">${contentHtml}</div>
        </div>
      `;
    }).join("");

    const content = document.getElementById("detailModalContent");
    content.innerHTML = `
      <div class="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <span class="px-2.5 py-0.5 rounded-md text-xs font-bold border ${sub.badge} shrink-0">${escapeHtml(sub.name)}</span>
          ${normArea ? `<span class="px-2.5 py-0.5 rounded-md text-xs font-bold bg-slate-200/80 text-slate-700 shrink-0">${escapeHtml(normArea)}</span>` : ""}
          <h2 class="text-base sm:text-lg font-bold text-slate-900 truncate">${escapeHtml(item.name)}</h2>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="window.__copyDetailShareUrl('${item.id}')" title="この事業所ページのURLをコピー"
            class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:border-teal-500 text-xs font-bold text-slate-700 flex items-center gap-1">
            <i class="fa-solid fa-link text-teal-600"></i><span class="hidden sm:inline">URLコピー</span>
          </button>
          <button type="button" onclick="window.__closeDetailModal()" class="p-1.5 text-slate-400 hover:text-slate-700">
            <i class="fa-solid fa-xmark text-lg"></i>
          </button>
        </div>
      </div>

      <div class="p-5 overflow-y-auto flex-1 space-y-5">
        ${photos.length > 0 ? `
          <div class="space-y-2">
            <div class="text-xs font-bold text-slate-600"><i class="fa-solid fa-images text-emerald-600 mr-1"></i>事業所・設備写真（${photos.length}枚・クリックで拡大）</div>
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              ${photos.map((p, idx) => `
                <button type="button" onclick="window.__openFacLightbox('${item.id}', ${idx})"
                  class="group relative aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-100 text-left">
                  <img src="${p.url || p.dataUrl}" onerror="window.__handleBrokenImage(this)" class="w-full h-full object-cover group-hover:scale-105 transition" />
                  <span class="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-bold">${idx + 1}枚目</span>
                </button>
              `).join("")}
            </div>
          </div>
        ` : ""}

        <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5 text-xs sm:text-sm">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
            <div>
              <div class="text-xs text-slate-500">${escapeHtml(item.corp || "運営法人未登録")}</div>
              <div class="text-lg sm:text-xl font-bold text-slate-900">${escapeHtml(item.name)}</div>
            </div>
            <div class="flex items-center gap-2">
              ${item.homepage ? `
                <a href="${escapeHtml(item.homepage)}" target="_blank" rel="noopener noreferrer"
                  class="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5">
                  <i class="fa-solid fa-globe"></i><span>公式ホームページを開く</span>
                </a>
              ` : ""}
              <button type="button" onclick="window.__toggleFav('${item.id}')" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-sm">
                <i class="${item.favorite ? "fa-solid fa-star text-amber-400" : "fa-regular fa-star text-slate-400"}"></i>
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <div><span class="text-slate-500 font-bold">事業所番号:</span> <span class="font-mono">${escapeHtml(item.code || "-")}</span></div>
            <div><span class="text-slate-500 font-bold">主担当エリア:</span> <span>${escapeHtml(normArea || "-")}</span></div>
            <div>
              <span class="text-slate-500 font-bold">電話番号 1:</span>
              ${item.phone ? `<a href="tel:${escapeHtml(item.phone)}" class="text-teal-700 font-bold font-mono hover:underline">${escapeHtml(item.phone)}</a>` : "<span>-</span>"}
            </div>
            <div>
              <span class="text-slate-500 font-bold">電話番号 2:</span>
              ${item.phone2 ? `<a href="tel:${escapeHtml(item.phone2)}" class="text-teal-700 font-bold font-mono hover:underline">${escapeHtml(item.phone2)}</a>` : "<span>-</span>"}
            </div>
            <div><span class="text-slate-500 font-bold">FAX番号:</span> <span class="font-mono">${escapeHtml(item.fax || "-")}</span></div>
            <div><span class="text-slate-500 font-bold">窓口担当者:</span> <span>${escapeHtml(item.contact || "-")}</span></div>
            <div class="sm:col-span-2">
              <span class="text-slate-500 font-bold">所在地:</span>
              <span>${escapeHtml(item.address || "-")}</span>
              ${item.address ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.address)}" target="_blank" rel="noopener noreferrer" class="ml-2 text-xs text-teal-700 font-bold hover:underline"><i class="fa-solid fa-map-location-dot mr-0.5"></i>Googleマップ</a>` : ""}
            </div>
            <div class="sm:col-span-2"><span class="text-slate-500 font-bold">対応エリア詳細:</span> <span>${escapeHtml(item.areaText || "-")}</span></div>
            ${hideHoursAndHolidays ? "" : `
              <div><span class="text-slate-500 font-bold">営業時間:</span> <span>${escapeHtml(item.hours || "-")}</span></div>
              <div><span class="text-slate-500 font-bold">定休日:</span> <span>${escapeHtml(item.holidays || "-")}</span></div>
            `}
          </div>
        </div>

        ${enableClinicSchedule ? `
          <div class="bg-white border border-pink-200 rounded-2xl p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-xs font-bold text-pink-900 uppercase tracking-wider">
                <i class="fa-solid fa-table-cells text-pink-600 mr-1"></i>診療時間・営業曜日表
              </h3>
              <button type="button" onclick="window.__closeDetailModal(); window.__editItem('${item.id}')"
                class="px-2.5 py-1 rounded-lg bg-pink-50 hover:bg-pink-100 border border-pink-300 text-pink-900 text-xs font-bold">
                <i class="fa-solid fa-pen-to-square mr-1"></i>編集画面で診療時間表を変更
              </button>
            </div>
            ${scheduleTableHtml || `<div class="text-xs text-slate-400">診療時間表が未登録です</div>`}
          </div>
        ` : ""}

        <div class="bg-white border border-slate-200 rounded-2xl p-4">
          <h3 class="text-xs font-bold text-teal-800 uppercase tracking-wider mb-2">
            <i class="fa-solid ${sub.icon} mr-1"></i>${escapeHtml(sub.name)} 詳細スペック
          </h3>
          <div>${detailRowsHtml}</div>
        </div>

        ${attachments.length > 0 ? `
          <div class="bg-blue-50/50 border border-blue-200 rounded-2xl p-4 space-y-2">
            <div class="text-xs font-bold text-blue-900"><i class="fa-solid fa-paperclip text-blue-600 mr-1"></i>パンフレット・料金表・添付資料（${attachments.length}件）</div>
            <div class="flex flex-wrap gap-2">
              ${attachments.map(att => {
                const src = att.url || att.dataUrl;
                const isExternalUrl = !String(src).startsWith("data:");
                return `
                  <a href="${src}" ${isExternalUrl ? 'target="_blank" rel="noopener noreferrer"' : `download="${escapeHtml(att.name)}" target="_blank"`}
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-bold shadow-2xs">
                    <i class="fa-solid fa-file-arrow-down text-blue-600"></i>
                    <span>${escapeHtml(att.name)}</span>
                  </a>
                `;
              }).join("")}
            </div>
          </div>
        ` : ""}

        ${item.memo ? `
          <div class="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 space-y-1">
            <div class="text-xs font-bold text-amber-900"><i class="fa-solid fa-comment-dots mr-1"></i>ケアマネ共有メモ・特色</div>
            <div class="text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-relaxed">${escapeHtml(item.memo)}</div>
          </div>
        ` : ""}
      </div>

      <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
        <span class="text-xs text-slate-400">最終更新日: ${escapeHtml(item.updatedAt || "-")}</span>
        <div class="flex items-center gap-2">
          <button type="button" onclick="window.__closeDetailModal()" class="px-4 py-1.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-medium text-slate-700">閉じる</button>
          <button type="button" onclick="window.__closeDetailModal(); window.__editItem('${item.id}')" class="px-4 py-1.5 rounded-lg ${sub.bar} text-white text-xs sm:text-sm font-bold">この内容を編集する</button>
        </div>
      </div>
    `;

    document.getElementById("detailModal").classList.remove("hidden");
  }

  function initSidebarFilters(schema) {
    ensureClinicFilterGroup(schema);
    const activeAreas = getActiveAreas();
    const serviceItems = getServiceFacilities();
    const excludeMedCare = isMedicalCareExcludedService(schema.serviceId);

    const prevMainAreas = [...filterState.mainAreas];
    const prevCustomFilters = {};
    Object.keys(filterState.customFilters || {}).forEach(k => {
      prevCustomFilters[k] = [...filterState.customFilters[k]];
    });

    document.getElementById("mainAreaFilters").innerHTML = activeAreas.map(a => {
      const isActive = prevMainAreas.includes(a);
      return `
        <button type="button" data-area="${a}" class="area-chip px-2 py-1 rounded-md border text-xs font-medium transition ${
          isActive
            ? "bg-teal-600 text-white border-teal-600"
            : "border-slate-200 bg-white text-slate-700 hover:bg-teal-50"
        }">
          ${a}
        </button>
      `;
    }).join("");

    document.querySelectorAll(".area-chip").forEach(btn => {
      btn.onclick = () => {
        const a = btn.dataset.area;
        const idx = filterState.mainAreas.indexOf(a);
        const active = idx === -1;
        if (active) filterState.mainAreas.push(a); else filterState.mainAreas.splice(idx, 1);
        btn.classList.toggle("bg-teal-600", active);
        btn.classList.toggle("text-white", active);
        btn.classList.toggle("border-teal-600", active);
        btn.classList.toggle("bg-white", !active);
        btn.classList.toggle("text-slate-700", !active);
        applyFilters();
      };
    });

    const dynBox = document.getElementById("dynamicFilterGroups");
    const activeGroups = (schema.filterGroups || []).filter(
      g => !isWeekdayOrOpenScheduleItem(g) && !(excludeMedCare && isMedicalCareField(g))
    );

    dynBox.innerHTML = activeGroups.map(group => {
      const selectedArr = prevCustomFilters[group.key] || [];
      filterState.customFilters[group.key] = [...selectedArr];
      const isDeptGroup = group.key === "departments";
      const isMedGroup = isMedicalCareField(group);
      const groupOptions = isDeptGroup
        ? getDepartmentFilterOptions(schema, serviceItems)
        : isMedGroup
          ? [...MEDICAL_CARE_OPTIONS, "その他"]
          : (group.options || []);

      return `
        <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
          <div class="flex items-center justify-between">
            <label class="text-xs font-bold text-slate-800">${escapeHtml(group.label)}</label>
            <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 font-bold">${group.mode === "AND" ? "すべて一致" : "いずれか一致"}</span>
          </div>
          <div class="flex flex-wrap gap-1.5 ${(isDeptGroup || isMedGroup) ? "max-h-48 overflow-y-auto pr-1" : ""}">
            ${groupOptions.map(opt => {
              const isSelected = selectedArr.includes(opt);
              return `
                <button type="button" data-fkey="${group.key}" data-fval="${escapeHtml(opt)}"
                  class="custom-chip px-2 py-1 rounded-lg border text-[11px] font-medium transition ${
                    isSelected
                      ? "bg-teal-600 text-white border-teal-600"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-teal-50"
                  }">
                  ${escapeHtml(opt)}
                </button>
              `;
            }).join("")}
          </div>
        </div>
      `;
    }).join("");

    document.querySelectorAll(".custom-chip").forEach(btn => {
      btn.onclick = () => {
        const key = btn.dataset.fkey;
        const val = btn.dataset.fval;
        if (!filterState.customFilters[key]) filterState.customFilters[key] = [];
        const arr = filterState.customFilters[key];
        const idx = arr.indexOf(val);
        const active = idx === -1;
        if (active) arr.push(val); else arr.splice(idx, 1);
        btn.classList.toggle("bg-teal-600", active);
        btn.classList.toggle("text-white", active);
        btn.classList.toggle("border-teal-600", active);
        btn.classList.toggle("bg-white", !active);
        btn.classList.toggle("text-slate-700", !active);
        applyFilters();
      };
    });

    const searchEl = document.getElementById("searchInput");
    const clearSearchEl = document.getElementById("clearSearchInputBtn");
    searchEl.oninput = e => {
      filterState.keyword = e.target.value;
      clearSearchEl.classList.toggle("hidden", !filterState.keyword);
      applyFilters();
    };
    clearSearchEl.onclick = () => {
      searchEl.value = "";
      filterState.keyword = "";
      clearSearchEl.classList.add("hidden");
      applyFilters();
    };

    document.getElementById("favoriteOnlyToggle").onchange = e => { filterState.favoriteOnly = e.target.checked; applyFilters(); };
    document.getElementById("sortSelect").onchange = applyFilters;

    document.getElementById("resetFilterBtn").onclick = () => {
      filterState.keyword = "";
      filterState.favoriteOnly = false;
      filterState.mainAreas = [];
      Object.keys(filterState.customFilters).forEach(k => filterState.customFilters[k] = []);
      searchEl.value = "";
      clearSearchEl.classList.add("hidden");
      document.getElementById("favoriteOnlyToggle").checked = false;
      document.querySelectorAll(".area-chip, .custom-chip").forEach(btn => {
        btn.classList.remove("bg-teal-600", "text-white", "border-teal-600");
        btn.classList.add("bg-white", "text-slate-700");
      });
      if (typeof window.__resetDriveFilterState === "function") {
        window.__resetDriveFilterState();
      }
      applyFilters();
    };
  }

  function initFormFields(schema) {
    ensureClinicFilterGroup(schema);
    const container = document.getElementById("dynamicFormFields");
    const excludeMedCare = isMedicalCareExcludedService(schema.serviceId);
    const visibleFields = (schema.formFields || []).filter(
      f => !isWeekdayOrOpenScheduleItem(f) && !(excludeMedCare && isMedicalCareField(f))
    );

    container.innerHTML = visibleFields.map(f => {
      const displayLabel = formatSchemaLabel(f.label);

      if (isMinMaxManYenField(f)) {
        const minKey = f.minKey || MONTHLY_FEE_MIN_KEY;
        const maxKey = f.maxKey || MONTHLY_FEE_MAX_KEY;
        return `
          <div class="bg-teal-50/40 border border-teal-200 rounded-xl p-3.5 space-y-2">
            <label class="block text-xs font-bold text-slate-800">${escapeHtml(displayLabel)}</label>
            <div class="flex flex-wrap items-center gap-2">
              <div class="flex items-center gap-1.5">
                <input type="number" step="0.1" min="0" id="custom_${escapeHtml(minKey)}"
                  placeholder="${escapeHtml(f.minPlaceholder || "最低（万円）")}"
                  class="w-36 px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono focus:border-teal-500 outline-none" />
                <span class="text-xs font-bold text-slate-700">万円</span>
              </div>
              <span class="text-sm font-bold text-slate-500">〜</span>
              <div class="flex items-center gap-1.5">
                <input type="number" step="0.1" min="0" id="custom_${escapeHtml(maxKey)}"
                  placeholder="${escapeHtml(f.maxPlaceholder || "最高（万円）")}"
                  class="w-36 px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono focus:border-teal-500 outline-none" />
                <span class="text-xs font-bold text-slate-700">万円</span>
              </div>
            </div>
            <p class="text-[11px] text-slate-500">※ 片方のみの入力でも保存・絞り込み・並び替えが可能です（例：12.5 〜 18.0）</p>
          </div>
        `;
      }

      if (f.type === "checkboxes") {
        const isMed = isMedicalCareField(f);
        const fieldKey = isMed ? MEDICAL_CARE_FIELD_KEY : f.key;
        const freeKey = isMed ? MEDICAL_CARE_FREE_KEY : (f.freeTextKey || getDepartmentCustomKey(f.key));
        const isDept = f.key === "departments" || f.key === "department" || String(f.label || "").includes("診療科目");
        const opts = isMed ? [...MEDICAL_CARE_OPTIONS] : (f.options || []);

        return `
          <div class="space-y-2">
            <label class="block text-xs font-bold text-slate-700">${escapeHtml(displayLabel)}</label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              ${opts.map(opt => `
                <label class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs cursor-pointer hover:bg-teal-50/50">
                  <input type="checkbox" name="custom_${escapeHtml(fieldKey)}" value="${escapeHtml(opt)}" />
                  <span>${escapeHtml(opt)}</span>
                </label>
              `).join("")}
              ${isMed ? `
                <label class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-teal-300 bg-teal-50/40 text-xs font-bold text-teal-900 cursor-pointer hover:bg-teal-50">
                  <input type="checkbox" id="custom_${escapeHtml(fieldKey)}_other_cb" name="custom_${escapeHtml(fieldKey)}_other" value="${escapeHtml(MEDICAL_CARE_OTHER_LABEL)}" />
                  <span>${escapeHtml(MEDICAL_CARE_OTHER_LABEL)}</span>
                </label>
              ` : ""}
            </div>
            ${isMed ? `
              <div id="custom_${escapeHtml(fieldKey)}_other_wrap" class="hidden pt-1">
                <label for="custom_${escapeHtml(freeKey)}" class="block text-[11px] font-bold text-teal-800 mb-1">
                  ${escapeHtml(MEDICAL_CARE_OTHER_LABEL)}の内容
                </label>
                <input type="text" id="custom_${escapeHtml(freeKey)}"
                  placeholder="その他の対応可能な医療処置・管理を入力（例：腹膜透析排液交換、在宅自己注射、褥瘡処置など）"
                  class="w-full px-3 py-2 border border-teal-300 bg-teal-50/30 rounded-lg text-xs sm:text-sm focus:bg-white focus:border-teal-500 outline-none" />
              </div>
            ` : ""}
            ${isDept ? `
              <div class="pt-1">
                <label for="custom_${escapeHtml(freeKey)}" class="block text-[11px] font-bold text-teal-800 mb-1">
                  ${escapeHtml(displayLabel)}（自由記入・複数可）
                </label>
                <input type="text" id="custom_${escapeHtml(freeKey)}"
                  placeholder="一覧にない診療科目を入力（例：漢方内科、ペインクリニック、乳腺外来 ※複数時は、や、で区切り）"
                  class="w-full px-3 py-2 border border-teal-300 bg-teal-50/30 rounded-lg text-xs sm:text-sm focus:bg-white focus:border-teal-500 outline-none" />
              </div>
            ` : ""}
          </div>
        `;
      }

      if (f.type === "select") {
        const opts = Array.isArray(f.options) ? f.options : [];
        return `
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(displayLabel)}</label>
            <select id="custom_${escapeHtml(f.key)}" class="w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-sm">
              <option value="">選択してください</option>
              ${opts.map(opt => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`).join("")}
            </select>
          </div>
        `;
      }

      if (f.type === "textarea") {
        return `
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(displayLabel)}</label>
            <textarea id="custom_${f.key}" rows="2" placeholder="${escapeHtml(f.placeholder || "")}" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"></textarea>
          </div>
        `;
      }

      return `
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(displayLabel)}</label>
          <input type="text" id="custom_${f.key}" placeholder="${escapeHtml(f.placeholder || "")}" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
        </div>
      `;
    }).join("");

    const medOtherCb = document.getElementById(`custom_${MEDICAL_CARE_FIELD_KEY}_other_cb`);
    const medOtherWrap = document.getElementById(`custom_${MEDICAL_CARE_FIELD_KEY}_other_wrap`);
    const medOtherInput = document.getElementById(`custom_${MEDICAL_CARE_FREE_KEY}`);
    if (medOtherCb && medOtherWrap) {
      medOtherCb.onchange = () => {
        medOtherWrap.classList.toggle("hidden", !medOtherCb.checked);
        if (!medOtherCb.checked && medOtherInput) {
          medOtherInput.value = "";
        }
      };
    }
  }

  function applyFilters() {
    const schema = window.PAGE_SCHEMA;
    ensureClinicFilterGroup(schema);
    const { sub } = CFG.resolveService(schema.serviceId);
    const baseList = getServiceFacilities();
    const filtered = getFilteredTargetFacilities();

    const sortBy = document.getElementById("sortSelect").value;
    filtered.sort((a, b) => {
      if (sortBy === "favorite" && a.favorite !== b.favorite) return b.favorite ? 1 : -1;
      if (sortBy === "fee_asc") {
        const ra = getMonthlyFeeRangeForItem(a);
        const rb = getMonthlyFeeRangeForItem(b);
        const va = ra.min !== null ? ra.min : (ra.max !== null ? ra.max : Number.POSITIVE_INFINITY);
        const vb = rb.min !== null ? rb.min : (rb.max !== null ? rb.max : Number.POSITIVE_INFINITY);
        if (va !== vb) return va - vb;
      }
      if (sortBy === "fee_desc") {
        const ra = getMonthlyFeeRangeForItem(a);
        const rb = getMonthlyFeeRangeForItem(b);
        const va = ra.max !== null ? ra.max : (ra.min !== null ? ra.min : Number.NEGATIVE_INFINITY);
        const vb = rb.max !== null ? rb.max : (rb.min !== null ? rb.min : Number.NEGATIVE_INFINITY);
        if (va !== vb) return vb - va;
      }
      if (sortBy === "drive") {
        const da = window.__driveCache?.[a.id]?.durationSec ?? 999999;
        const db = window.__driveCache?.[b.id]?.durationSec ?? 999999;
        if (da !== db) return da - db;
      }
      if (sortBy === "name") return (a.name || "").localeCompare(b.name || "", "ja");
      return (b.updatedAt || "").localeCompare(a.updatedAt || "");
    });

    document.getElementById("resultCount").textContent = filtered.length;
    const drawerCountEl = document.getElementById("drawerResultCount");
    if (drawerCountEl) drawerCountEl.textContent = filtered.length;
    document.getElementById("totalCount").textContent = baseList.length;

    const container = document.getElementById("facilityContainer");
    const empty = document.getElementById("emptyState");
    if (filtered.length === 0) {
      container.innerHTML = "";
      empty.classList.remove("hidden");
      return;
    }
    empty.classList.add("hidden");

    const resolvedDisplayItems = getResolvedDisplayConfig(schema);
    const visibleDisplayItems = resolvedDisplayItems.filter(d => d.visible);
    const visibleOptionLookup = {};
    resolvedDisplayItems.forEach(d => {
      if (d.id.startsWith("option:")) {
        if (!visibleOptionLookup[d.fieldKey]) visibleOptionLookup[d.fieldKey] = new Set();
        if (d.visible) visibleOptionLookup[d.fieldKey].add(d.optionValue);
      }
    });

    const hideHoursAndHolidays = isFacilityMajorCategory(schema.serviceId);
    const enableClinicSchedule = isClinicScheduleService(schema.serviceId);
    const excludeMedCare = isMedicalCareExcludedService(schema.serviceId);

    container.innerHTML = filtered.map(item => {
      const cd = item.customData || {};
      const normArea = normalizeItemArea(item);
      const driveInfo = window.__driveCache?.[item.id];
      const photos = getItemPhotos(item);
      const attachments = getItemAttachments(item);
      const curIdx = Math.min(cardSlideIndex[item.id] || 0, Math.max(0, photos.length - 1));
      const curPhoto = photos[curIdx];

      const orderedBlocks = [];
      const renderedOptionGroups = new Set();

      visibleDisplayItems.forEach(cfgItem => {
        if (isWeekdayOrOpenScheduleItem(cfgItem)) return;
        if (excludeMedCare && isMedicalCareField(cfgItem)) return;

        if (cfgItem.id === "base:corp_code") {
          const text = [item.corp, item.code ? `事業所番号: ${item.code}` : ""].filter(Boolean).join(" / ");
          if (text) {
            orderedBlocks.push(`<div class="text-xs text-slate-500">${escapeHtml(text)}</div>`);
          }
          return;
        }

        if (cfgItem.id === "base:phone") {
          if (item.phone) {
            orderedBlocks.push(`
              <div class="text-xs text-slate-700">
                <i class="fa-solid fa-phone text-teal-600 mr-1.5"></i><span class="text-slate-500 mr-1">TEL1:</span>
                <a href="tel:${escapeHtml(item.phone)}" class="font-bold font-mono hover:underline">${escapeHtml(item.phone)}</a>
              </div>
            `);
          }
          return;
        }

        if (cfgItem.id === "base:phone2") {
          if (item.phone2) {
            orderedBlocks.push(`
              <div class="text-xs text-slate-700">
                <i class="fa-solid fa-mobile-screen-button text-teal-600 mr-1.5"></i><span class="text-slate-500 mr-1">TEL2:</span>
                <a href="tel:${escapeHtml(item.phone2)}" class="font-bold font-mono hover:underline">${escapeHtml(item.phone2)}</a>
              </div>
            `);
          }
          return;
        }

        if (cfgItem.id === "base:fax") {
          if (item.fax) {
            orderedBlocks.push(`
              <div class="text-xs text-slate-700">
                <i class="fa-solid fa-fax text-slate-400 mr-1.5"></i>FAX: <span class="font-mono">${escapeHtml(item.fax)}</span>
              </div>
            `);
          }
          return;
        }

        if (cfgItem.id === "base:contact") {
          if (item.contact) {
            orderedBlocks.push(`
              <div class="text-xs text-slate-700">
                <i class="fa-solid fa-user-tie text-slate-400 mr-1.5"></i>窓口: ${escapeHtml(item.contact)}
              </div>
            `);
          }
          return;
        }

        if (cfgItem.id === "base:address") {
          if (item.address) {
            orderedBlocks.push(`
              <div class="text-xs text-slate-700">
                <i class="fa-solid fa-location-dot text-rose-500 mr-1.5"></i>${escapeHtml(item.address)}
                <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.address)}" target="_blank" rel="noopener noreferrer" class="ml-1.5 text-teal-700 font-bold hover:underline">[地図]</a>
              </div>
            `);
          }
          return;
        }

        if (cfgItem.id === "base:areaText") {
          if (item.areaText) {
            orderedBlocks.push(`
              <div class="text-xs text-slate-600">
                <i class="fa-solid fa-map text-slate-400 mr-1.5"></i>対応: ${escapeHtml(item.areaText)}
              </div>
            `);
          }
          return;
        }

        if (cfgItem.id === "base:clinicSchedule") {
          if (enableClinicSchedule && item.clinicSchedule) {
            const tbl = renderClinicScheduleTableHtml(item.clinicSchedule, true);
            if (tbl) orderedBlocks.push(tbl);
          }
          return;
        }

        if (cfgItem.id === "base:hours") {
          if (!hideHoursAndHolidays && item.hours) {
            orderedBlocks.push(`
              <div class="text-xs text-slate-600">
                <i class="fa-regular fa-clock text-slate-400 mr-1.5"></i>営業: ${escapeHtml(item.hours)}
              </div>
            `);
          }
          return;
        }

        if (cfgItem.id === "base:holidays") {
          if (!hideHoursAndHolidays && item.holidays) {
            orderedBlocks.push(`
              <div class="text-xs text-slate-600">
                <i class="fa-regular fa-calendar-xmark text-slate-400 mr-1.5"></i>定休: ${escapeHtml(item.holidays)}
              </div>
            `);
          }
          return;
        }

        if (cfgItem.id === "base:attachments") {
          if (attachments.length > 0) {
            orderedBlocks.push(`
              <div class="pt-0.5 flex flex-wrap gap-1.5">
                ${attachments.map(att => {
                  const src = att.url || att.dataUrl;
                  const isExternalUrl = !String(src).startsWith("data:");
                  return `
                    <a href="${src}" ${isExternalUrl ? 'target="_blank" rel="noopener noreferrer"' : `download="${escapeHtml(att.name)}" target="_blank"`}
                      class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-[11px] font-medium">
                      <i class="fa-solid fa-file-arrow-down text-blue-600"></i>
                      <span class="max-w-[150px] truncate">${escapeHtml(att.name)}</span>
                    </a>
                  `;
                }).join("")}
              </div>
            `);
          }
          return;
        }

        if (cfgItem.id === "base:memo") {
          if (item.memo) {
            orderedBlocks.push(`
              <div class="bg-amber-50/70 border border-amber-200/80 rounded-lg px-3 py-2 text-xs text-slate-700 whitespace-pre-line">${escapeHtml(item.memo)}</div>
            `);
          }
          return;
        }

        if (cfgItem.id.startsWith("option:")) {
          const fKey = cfgItem.fieldKey;
          if (renderedOptionGroups.has(fKey)) return;
          renderedOptionGroups.add(fKey);

          const isMed = fKey === MEDICAL_CARE_FIELD_KEY;
          const rawVal = isMed ? extractMedicalCareForItem(item) : cd[fKey];
          const fieldDef = (schema.formFields || []).find(ff => ff && ff.key === fKey);
          const groupLabel = formatSchemaLabel((fieldDef && fieldDef.label) || cfgItem.group || "");
          const freeKey = isMed ? MEDICAL_CARE_FREE_KEY : ((fieldDef && fieldDef.freeTextKey) || getDepartmentCustomKey(fKey));
          const freeTokens = isMed
            ? (getMedicalCareFreeTextForItem(item) ? getMedicalCareFreeTextForItem(item).split(/[、,;；]+/).map(s => s.trim()).filter(Boolean) : [])
            : parseDepartmentTokens(cd[freeKey]);

          const allowedSet = visibleOptionLookup[fKey] || new Set();
          const expanded = expandLegacyValues(Array.isArray(rawVal) ? rawVal : []).filter(v => allowedSet.has(v));

          const orderedSelected = resolvedDisplayItems
            .filter(d => d.id.startsWith(`option:${fKey}:`) && d.visible && expanded.includes(d.optionValue))
            .map(d => d.optionValue);

          const otherAllowed = !isMed || allowedSet.has(MEDICAL_CARE_OTHER_LABEL);
          const customOnlyTags = otherAllowed
            ? freeTokens.filter(t => !orderedSelected.includes(t))
            : [];
          const finalTags = Array.from(new Set([...(orderedSelected.length > 0 ? orderedSelected : expanded), ...customOnlyTags]));
          if (finalTags.length === 0) return;

          orderedBlocks.push(`
            <div class="text-xs text-slate-700 flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
              ${groupLabel ? `<span class="font-bold text-slate-600 shrink-0">${escapeHtml(groupLabel)}：</span>` : ""}
              <span class="inline-flex flex-wrap items-center gap-1">
                ${finalTags.map(v => `<span class="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-xs font-medium">${escapeHtml(v)}</span>`).join("")}
              </span>
            </div>
          `);
          return;
        }

        if (cfgItem.id.startsWith("custom:")) {
          const fieldDef = (schema.formFields || []).find(ff => ff && ff.key === cfgItem.fieldKey);
          const lbl = formatSchemaLabel(cfgItem.shortLabel || cfgItem.label);

          if (isMinMaxManYenField(fieldDef)) {
            const rangeText = formatMonthlyFeeRangeText(getMonthlyFeeRangeForItem(item));
            if (rangeText) {
              orderedBlocks.push(`
                <div class="text-xs bg-teal-50/60 border border-teal-200 rounded-lg px-2.5 py-1.5">
                  <span class="font-bold text-slate-700">${escapeHtml(lbl || "月額費用")}：</span>
                  <span class="font-bold text-teal-900 font-mono">${escapeHtml(rangeText)}</span>
                </div>
              `);
            }
            return;
          }

          const val = cd[cfgItem.fieldKey];
          if (Array.isArray(val) && val.length > 0) {
            const expanded = expandLegacyValues(val);
            orderedBlocks.push(`
              <div class="text-xs text-slate-700 flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                ${lbl ? `<span class="font-bold text-slate-600 shrink-0">${escapeHtml(lbl)}：</span>` : ""}
                <span class="inline-flex flex-wrap items-center gap-1">
                  ${expanded.map(v => `<span class="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-xs font-medium">${escapeHtml(v)}</span>`).join("")}
                </span>
              </div>
            `);
          } else if (typeof val === "string" && val.trim()) {
            orderedBlocks.push(`
              <div class="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                <span class="font-bold text-slate-600">${escapeHtml(lbl)}：</span>
                <span class="text-slate-800">${escapeHtml(val)}</span>
              </div>
            `);
          }
        }
      });

      return `
        <article class="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col justify-between">
          <div>
            <div class="h-1.5 w-full ${sub.bar}"></div>

            ${photos.length > 0 ? `
              <div class="relative h-48 sm:h-56 bg-slate-100 overflow-hidden group">
                <img src="${curPhoto.url || curPhoto.dataUrl}" onerror="window.__handleBrokenImage(this)" onclick="window.__openFacLightbox('${item.id}', ${curIdx})"
                  class="w-full h-full object-cover cursor-zoom-in transition" />
                <span class="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded bg-black/75 text-white text-[11px] font-bold">
                  <i class="fa-solid fa-camera mr-1"></i>${curIdx + 1} / ${photos.length}枚
                </span>
                <button type="button" onclick="window.__openFacLightbox('${item.id}', ${curIdx})"
                  class="absolute top-2.5 right-2.5 px-2 py-1 rounded bg-black/65 hover:bg-black/85 text-white text-xs">
                  <i class="fa-solid fa-expand"></i>
                </button>
                ${photos.length > 1 ? `
                  <button type="button" onclick="window.__slideFacPhoto('${item.id}', -1)"
                    class="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center">
                    <i class="fa-solid fa-chevron-left text-xs"></i>
                  </button>
                  <button type="button" onclick="window.__slideFacPhoto('${item.id}', 1)"
                    class="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center">
                    <i class="fa-solid fa-chevron-right text-xs"></i>
                  </button>
                ` : ""}
              </div>
            ` : ""}

            <div class="p-4 sm:p-5 space-y-2.5">
              <div class="flex items-start justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="px-2 py-0.5 rounded text-xs font-bold border ${sub.badge}">${escapeHtml(sub.name)}</span>
                  ${normArea ? `<span class="px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700">${escapeHtml(normArea)}</span>` : ""}
                  ${driveInfo ? `<span class="px-2 py-0.5 rounded text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200"><i class="fa-solid fa-car mr-1"></i>車 約${driveInfo.durationMin}分 (${driveInfo.distanceKm}km)</span>` : ""}
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  ${item.homepage ? `
                    <a href="${escapeHtml(item.homepage)}" target="_blank" rel="noopener noreferrer"
                      class="px-2 py-0.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold flex items-center gap-1">
                      <i class="fa-solid fa-globe"></i><span>HP</span>
                    </a>
                  ` : ""}
                  <button type="button" onclick="window.__toggleFav('${item.id}')" class="text-lg">
                    <i class="${item.favorite ? 'fa-solid fa-star text-amber-400' : 'fa-regular fa-star text-slate-300 hover:text-amber-400'}"></i>
                  </button>
                </div>
              </div>

              <div>
                <h3 class="text-base sm:text-lg font-bold text-slate-900">
                  <button type="button" onclick="window.__openDetailModal('${item.id}')" class="text-left hover:text-teal-700 hover:underline transition">
                    ${escapeHtml(item.name)}
                  </button>
                </h3>
              </div>

              ${orderedBlocks.join("")}
            </div>
          </div>

          <div class="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
            <span class="text-[11px] text-slate-400">更新: ${escapeHtml(item.updatedAt || "-")}</span>
            <div class="flex items-center gap-1.5 sm:gap-2">
              <button type="button" onclick="window.__deleteItem('${item.id}')" class="px-2 py-1 rounded text-xs text-rose-600 hover:bg-rose-50">削除</button>
              <button type="button" onclick="window.__openDetailModal('${item.id}')" class="px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200 text-xs font-bold text-teal-800 flex items-center gap-1">
                <i class="fa-solid fa-up-right-from-square text-[11px]"></i><span>詳細を見る</span>
              </button>
              <button type="button" onclick="window.__editItem('${item.id}')" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:border-teal-500">編集する</button>
            </div>
          </div>
        </article>
      `;
    }).join("");
  }

  function openFormModal(editId = null) {
    const schema = window.PAGE_SCHEMA;
    ensureClinicFilterGroup(schema);
    initFormFields(schema);

    const { sub } = CFG.resolveService(schema.serviceId);
    const activeAreas = getActiveAreas();
    const excludeMedCare = isMedicalCareExcludedService(schema.serviceId);
    document.getElementById("facilityForm").reset();
    document.getElementById("formId").value = editId || "";
    draftPhotos = [];
    draftAttachments = [];
    isAreaManuallyOverridden = Boolean(editId);
    document.getElementById("areaAutoDetectedBadge").classList.add("hidden");

    if (editId) {
      const item = allFacilities.find(f => f.id === editId);
      if (!item) return;
      document.getElementById("modalTitle").textContent = `${sub.name} 編集`;
      document.getElementById("formName").value = item.name || "";
      document.getElementById("formCorp").value = item.corp || "";
      document.getElementById("formCode").value = item.code || "";
      document.getElementById("formPhone").value = item.phone || "";
      document.getElementById("formPhone2").value = item.phone2 || "";
      document.getElementById("formFax").value = item.fax || "";
      document.getElementById("formArea").value = normalizeItemArea(item) || activeAreas[0];
      document.getElementById("formContact").value = item.contact || "";
      document.getElementById("formAddress").value = item.address || "";
      document.getElementById("formAreaText").value = item.areaText || "";
      document.getElementById("formHours").value = item.hours || "";
      document.getElementById("formHolidays").value = item.holidays || "";
      document.getElementById("formHomepage").value = item.homepage || "";
      document.getElementById("formMemo").value = item.memo || "";

      draftPhotos = getItemPhotos(item).map(p => ({ ...p }));
      draftAttachments = getItemAttachments(item).map(a => ({ ...a }));

      if (item.clinicSchedule && typeof item.clinicSchedule === "object") {
        modalDraftClinicSchedule = normalizeClinicSchedule(item.clinicSchedule);
      } else {
        modalDraftClinicSchedule = createDefaultClinicSchedule();
        if (item.holidays) modalDraftClinicSchedule.notes = item.holidays;
      }

      const cd = item.customData || {};
      const feeRange = getMonthlyFeeRangeForItem(item);

      (schema.formFields || []).filter(f => !isWeekdayOrOpenScheduleItem(f) && !(excludeMedCare && isMedicalCareField(f))).forEach(f => {
        if (isMinMaxManYenField(f)) {
          const minKey = f.minKey || MONTHLY_FEE_MIN_KEY;
          const maxKey = f.maxKey || MONTHLY_FEE_MAX_KEY;
          const minEl = document.getElementById(`custom_${minKey}`);
          const maxEl = document.getElementById(`custom_${maxKey}`);
          if (minEl) minEl.value = feeRange.min !== null ? String(feeRange.min) : "";
          if (maxEl) maxEl.value = feeRange.max !== null ? String(feeRange.max) : "";
          return;
        }

        if (f.type === "checkboxes") {
          const isMed = isMedicalCareField(f);
          const fieldKey = isMed ? MEDICAL_CARE_FIELD_KEY : f.key;
          const vals = isMed
            ? extractMedicalCareForItem(item)
            : expandLegacyValues(Array.isArray(cd[fieldKey]) ? cd[fieldKey] : []);
          const knownSet = new Set(isMed ? MEDICAL_CARE_OPTIONS : (Array.isArray(f.options) ? f.options : []));
          document.querySelectorAll(`input[name="custom_${fieldKey}"]`).forEach(cb => {
            cb.checked = vals.includes(cb.value);
          });
          const freeKey = isMed ? MEDICAL_CARE_FREE_KEY : (f.freeTextKey || getDepartmentCustomKey(fieldKey));
          const freeEl = document.getElementById(`custom_${freeKey}`);
          const rawFree = isMed
            ? getMedicalCareFreeTextForItem(item)
            : (typeof cd[freeKey] === "string" ? cd[freeKey].trim() : "");
          const extraFromArr = vals.filter(v => !knownSet.has(v));
          const mergedFree = rawFree || extraFromArr.join("、");

          if (freeEl) {
            freeEl.value = mergedFree;
          }

          if (isMed) {
            const otherCb = document.getElementById(`custom_${MEDICAL_CARE_FIELD_KEY}_other_cb`);
            const otherWrap = document.getElementById(`custom_${MEDICAL_CARE_FIELD_KEY}_other_wrap`);
            const hasOther = hasOtherMedicalCare(item) || Boolean(mergedFree);
            if (otherCb) otherCb.checked = hasOther;
            if (otherWrap) otherWrap.classList.toggle("hidden", !hasOther);
          }
        } else {
          const el = document.getElementById(`custom_${f.key}`);
          if (el) el.value = cd[f.key] || "";
        }
      });
    } else {
      document.getElementById("modalTitle").textContent = `${sub.name} 新規登録`;
      modalDraftClinicSchedule = createDefaultClinicSchedule();
    }

    renderDraftMediaPreviews();
    renderModalClinicScheduleBuilderUI();
    document.getElementById("facilityModal").classList.remove("hidden");
  }

  async function handleSave(e) {
    e.preventDefault();
    const submitBtn = document.getElementById("submitFacilityBtn");
    if (submitBtn) submitBtn.disabled = true;

    try {
      for (let i = 0; i < draftPhotos.length; i++) {
        const src = draftPhotos[i].url || draftPhotos[i].dataUrl || draftPhotos[i].src || "";
        if (src.startsWith("data:")) {
          const url = await uploadDataUrlToDrive(src, draftPhotos[i].name || `photo_${i + 1}.jpg`, "image/jpeg");
          const displayUrl = normalizeDisplayImageUrl(url);
          draftPhotos[i] = { ...draftPhotos[i], url: displayUrl, dataUrl: displayUrl };
        }
      }
      for (let i = 0; i < draftAttachments.length; i++) {
        const src = draftAttachments[i].url || draftAttachments[i].dataUrl || "";
        if (src.startsWith("data:")) {
          const url = await uploadDataUrlToDrive(src, draftAttachments[i].name || `file_${i + 1}`, draftAttachments[i].type || "application/octet-stream");
          draftAttachments[i] = { ...draftAttachments[i], url, dataUrl: url };
        }
      }

      const schema = window.PAGE_SCHEMA;
      ensureClinicFilterGroup(schema);
      const canonicalServiceId = getCanonicalServiceId(schema.serviceId);
      const excludeMedCare = isMedicalCareExcludedService(schema.serviceId);
      const editId = document.getElementById("formId").value;
      const existing = editId ? allFacilities.find(f => f.id === editId) : null;
      const customData = {
        ...(existing?.customData || {})
      };
      delete customData.openSchedule;

      let savedFeeMin = null;
      let savedFeeMax = null;

      (schema.formFields || []).filter(f => !isWeekdayOrOpenScheduleItem(f) && !(excludeMedCare && isMedicalCareField(f))).forEach(f => {
        if (isMinMaxManYenField(f)) {
          const minKey = f.minKey || MONTHLY_FEE_MIN_KEY;
          const maxKey = f.maxKey || MONTHLY_FEE_MAX_KEY;
          const minEl = document.getElementById(`custom_${minKey}`);
          const maxEl = document.getElementById(`custom_${maxKey}`);
          let minVal = parseManYenNumber(minEl ? minEl.value : "");
          let maxVal = parseManYenNumber(maxEl ? maxEl.value : "");
          if (minVal !== null && maxVal !== null && minVal > maxVal) {
            const tmp = minVal;
            minVal = maxVal;
            maxVal = tmp;
          }
          customData[minKey] = minVal;
          customData[maxKey] = maxVal;
          savedFeeMin = minVal;
          savedFeeMax = maxVal;
          return;
        }

        if (f.type === "checkboxes") {
          const isMed = isMedicalCareField(f);
          const fieldKey = isMed ? MEDICAL_CARE_FIELD_KEY : f.key;
          const checkedVals = Array.from(document.querySelectorAll(`input[name="custom_${fieldKey}"]:checked`)).map(cb => cb.value);
          const freeKey = isMed ? MEDICAL_CARE_FREE_KEY : (f.freeTextKey || getDepartmentCustomKey(fieldKey));
          const freeEl = document.getElementById(`custom_${freeKey}`);
          const freeRaw = freeEl ? freeEl.value.trim() : "";

          if (isMed) {
            const otherCb = document.getElementById(`custom_${MEDICAL_CARE_FIELD_KEY}_other_cb`);
            const otherChecked = Boolean(otherCb && otherCb.checked);
            const freeTokens = freeRaw
              ? freeRaw.split(/[、,;；\n]+/).map(s => s.trim()).filter(Boolean)
              : [];
            customData[MEDICAL_CARE_FREE_KEY] = otherChecked ? freeRaw : "";
            const mergedMed = Array.from(new Set([
              ...checkedVals.map(normalizeMedicalCareToken),
              ...(otherChecked ? freeTokens : [])
            ]));
            customData[MEDICAL_CARE_FIELD_KEY] = mergedMed;
          } else {
            const freeTokens = parseDepartmentTokens(freeRaw);
            customData[freeKey] = freeRaw;
            customData[fieldKey] = Array.from(new Set([...checkedVals, ...freeTokens]));
          }
        } else {
          const el = document.getElementById(`custom_${f.key}`);
          customData[f.key] = el ? el.value.trim() : "";
        }
      });

      const autoBand = detectCostBandFromRange({ min: savedFeeMin, max: savedFeeMax });
      if (autoBand) {
        customData.costBand = autoBand;
      }

      customData.photos = draftPhotos;
      customData.attachments = draftAttachments;

      const today = new Date().toISOString().split("T")[0];
      const record = {
        ...(existing || {}),
        id: editId || generateAutoId(0),
        serviceType: canonicalServiceId,
        name: document.getElementById("formName").value.trim(),
        corp: document.getElementById("formCorp").value.trim(),
        code: document.getElementById("formCode").value.trim(),
        phone: document.getElementById("formPhone").value.trim(),
        phone2: document.getElementById("formPhone2").value.trim(),
        fax: document.getElementById("formFax").value.trim(),
        area: document.getElementById("formArea").value,
        contact: document.getElementById("formContact").value.trim(),
        address: document.getElementById("formAddress").value.trim(),
        areaText: document.getElementById("formAreaText").value.trim(),
        hours: document.getElementById("formHours").value.trim(),
        holidays: document.getElementById("formHolidays").value.trim(),
        homepage: document.getElementById("formHomepage").value.trim(),
        memo: document.getElementById("formMemo").value.trim(),
        photos: draftPhotos,
        attachments: draftAttachments,
        favorite: existing ? Boolean(existing.favorite) : false,
        updatedAt: today,
        customData
      };

      if (isClinicScheduleService(canonicalServiceId)) {
        const scSource = modalDraftClinicSchedule || existing?.clinicSchedule || createDefaultClinicSchedule();
        record.clinicSchedule = normalizeClinicSchedule(scSource);

        const extractedDepts = extractDepartmentsForItem(record, schema);
        if (extractedDepts.length > 0) {
          const prevDepts = Array.isArray(record.customData.departments) ? record.customData.departments : [];
          record.customData.departments = Array.from(new Set([...prevDepts, ...extractedDepts]));
        }
      }

      if (editId) {
        const idx = allFacilities.findIndex(f => f.id === editId);
        if (idx !== -1) allFacilities[idx] = record;
      } else {
        allFacilities.unshift(record);
      }

      document.getElementById("facilityModal").classList.add("hidden");
      initSidebarFilters(schema);
      applyFilters();
      await saveToCloud();
      showToast("保存しました");
    } catch (err) {
      console.error(err);
      showToast("保存中にエラーが発生しました: " + (err.message || err));
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  function getCsvColumnDefs() {
    const schema = window.PAGE_SCHEMA;
    ensureClinicFilterGroup(schema);
    const hideHoursAndHolidays = isFacilityMajorCategory(schema.serviceId);
    const excludeMedCare = isMedicalCareExcludedService(schema.serviceId);
    const baseCols = [
      { key: "id", label: "id", type: "base" },
      { key: "name", label: "事業所名", type: "base" },
      { key: "corp", label: "法人名", type: "base" },
      { key: "code", label: "事業所番号", type: "base" },
      { key: "phone", label: "電話番号1", type: "base" },
      { key: "phone2", label: "電話番号2", type: "base" },
      { key: "fax", label: "FAX", type: "base" },
      { key: "area", label: "主担当エリア（地域包括）", type: "base" },
      { key: "contact", label: "窓口担当者", type: "base" },
      { key: "address", label: "所在地", type: "base" },
      { key: "areaText", label: "対応エリア詳細", type: "base" },
      ...(hideHoursAndHolidays ? [] : [
        { key: "hours", label: "営業時間", type: "base" },
        { key: "holidays", label: "定休日", type: "base" }
      ]),
      { key: "homepage", label: "ホームページ", type: "base" },
      { key: "memo", label: "メモ", type: "base" }
    ];
    const customCols = [];
    (schema.formFields || []).filter(f => !isWeekdayOrOpenScheduleItem(f) && !(excludeMedCare && isMedicalCareField(f))).forEach(f => {
      if (isMinMaxManYenField(f)) {
        customCols.push({ key: f.minKey || MONTHLY_FEE_MIN_KEY, label: "最低月額（万円）", type: "custom", fieldType: "number" });
        customCols.push({ key: f.maxKey || MONTHLY_FEE_MAX_KEY, label: "最高月額（万円）", type: "custom", fieldType: "number" });
      } else {
        customCols.push({
          key: f.key,
          label: formatSchemaLabel(f.label),
          type: "custom",
          fieldType: f.type
        });
      }
    });
    return [...baseCols, ...customCols];
  }

  function escapeCsvCell(val) {
    const s = val == null ? "" : String(val).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    if (/[",\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function exportCsv(templateOnly = false) {
    const schema = window.PAGE_SCHEMA;
    const { sub } = CFG.resolveService(schema.serviceId);
    const cols = getCsvColumnDefs();
    const rows = [cols.map(c => escapeCsvCell(c.label)).join(",")];

    if (!templateOnly) {
      const list = getServiceFacilities();
      list.forEach(item => {
        const cd = item.customData || {};
        const row = cols.map(c => {
          if (c.type === "base") {
            if (c.key === "area") return escapeCsvCell(normalizeItemArea(item));
            return escapeCsvCell(item[c.key] || "");
          } else {
            if (c.key === MEDICAL_CARE_FIELD_KEY) {
              const medList = extractMedicalCareForItem(item);
              const freeStr = getMedicalCareFreeTextForItem(item);
              const joined = [
                ...medList,
                ...(freeStr ? [`${MEDICAL_CARE_OTHER_LABEL}：${freeStr}`] : [])
              ];
              return escapeCsvCell(joined.join("; "));
            }
            const val = cd[c.key];
            if (Array.isArray(val)) return escapeCsvCell(expandLegacyValues(val).join("; "));
            return escapeCsvCell(val ?? "");
          }
        });
        rows.push(row.join(","));
      });
    } else {
      const sampleRow = cols.map(c => {
        if (c.key === "name") return escapeCsvCell(`サンプル${sub.name}`);
        if (c.key === "address") return escapeCsvCell("長崎市茂里町1-1");
        if (c.key === MONTHLY_FEE_MIN_KEY) return "12.5";
        if (c.key === MONTHLY_FEE_MAX_KEY) return "18.0";
        return "";
      });
      rows.push(sampleRow.join(","));
    }

    const bom = "\uFEFF";
    const blob = new Blob([bom + rows.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const today = new Date().toISOString().split("T")[0];
    a.href = url;
    a.download = templateOnly
      ? `${sub.name}_新規登録テンプレート.csv`
      : `${sub.name}_一覧_${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function exportAllFacilitiesCsvFromEngine() {
    const btn = document.getElementById("exportAllBucketsCsvBtn");
    const origHtml = btn ? btn.innerHTML : "";
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i><span>全データ取得中...</span>`;
    }

    try {
      let source = [];
      if (CFG.GAS_API_URL) {
        try {
          const res = await fetch(`${CFG.GAS_API_URL}?bucket=all&t=${Date.now()}`, { cache: "no-store" });
          const data = await res.json();
          if (data.status === "ok" && Array.isArray(data.facilities)) {
            source = data.facilities;
          }
        } catch (e) {
          console.warn("クラウド全取得失敗、ローカルキャッシュにフォールバックします", e);
        }
      }

      if (!Array.isArray(source) || source.length === 0) {
        const buckets = CFG.BUCKETS || ["kyotaku", "shisetsu", "iryo_byoin", "sonota", "fukushi_yougu", "jirei"];
        buckets.forEach(b => {
          const k = typeof CFG.getBucketStorageKey === "function"
            ? CFG.getBucketStorageKey(b)
            : `carenavi_facilities_v3_${b}`;
          try {
            const raw = localStorage.getItem(k);
            if (raw) {
              const parsed = JSON.parse(raw);
              if (Array.isArray(parsed)) source.push(...parsed);
            }
          } catch (e) {}
        });
        if (source.length === 0) source = [...allFacilities];
      }

      if (source.length === 0) {
        showToast("出力対象の事業所データが見つかりませんでした");
        return;
      }

      const seen = new Set();
      const uniqueItems = [];
      source.forEach(item => {
        if (!item || typeof item !== "object") return;
        const id = String(item.id || generateAutoId(uniqueItems.length));
        if (!seen.has(id)) {
          seen.add(id);
          uniqueItems.push(item);
        }
      });

      const baseHeaders = [
        "ID", "サービス種別ID", "サービス種別名", "事業所名", "運営法人名", "事業所番号",
        "電話番号1", "電話番号2", "FAX番号", "窓口担当者", "所在地", "主担当エリア",
        "対応エリア", "ホームページ"
      ];
      const tailHeaders = ["お気に入り", "メモ", "更新日"];
      const customHeadersSet = new Set();

      const rows = uniqueItems.map(item => {
        const sid = getCanonicalServiceId(item.serviceType);
        const resolved = CFG.resolveService(sid);
        const sName = resolved?.sub?.name || sid;

        const rowObj = {
          "ID": item.id || "",
          "サービス種別ID": sid,
          "サービス種別名": sName,
          "事業所名": item.name || "",
          "運営法人名": item.corp || "",
          "事業所番号": item.code || "",
          "電話番号1": item.phone || "",
          "電話番号2": item.phone2 || "",
          "FAX番号": item.fax || "",
          "窓口担当者": item.contact || "",
          "所在地": item.address || "",
          "主担当エリア": normalizeItemArea(item),
          "対応エリア": item.areaText || "",
          "ホームページ": item.homepage || "",
          "お気に入り": item.favorite ? "1" : "",
          "メモ": item.memo || "",
          "更新日": item.updatedAt || ""
        };

        const cd = item.customData || {};
        Object.entries(cd).forEach(([k, v]) => {
          if (k === "photos" || k === "attachments" || k === "openSchedule") return;
          if (!baseHeaders.includes(k) && !tailHeaders.includes(k)) {
            customHeadersSet.add(k);
            rowObj[k] = Array.isArray(v) ? v.join("；") : (v == null ? "" : String(v));
          }
        });

        return rowObj;
      });

      const headers = [...baseHeaders, ...Array.from(customHeadersSet), ...tailHeaders];
      const csvText = [
        headers.map(escapeCsvCell).join(","),
        ...rows.map(r => headers.map(h => escapeCsvCell(r[h])).join(","))
      ].join("\r\n");

      const blob = new Blob(["\uFEFF" + csvText], { type: "text/csv;charset=utf-8;" });
      const now = new Date();
      const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;

      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `ケアナビPro_全事業所一括_${ymd}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
      showToast(`全事業所一括CSV（${uniqueItems.length}件）をダウンロードしました`);
    } catch (err) {
      console.error(err);
      showToast("全事業所一括CSVの作成に失敗しました");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
    }
  }
  window.exportAllFacilitiesCSV = exportAllFacilitiesCsvFromEngine;

  function openCsvModal() {
    parsedCsvRows = [];
    document.getElementById("csvFileInput").value = "";
    document.getElementById("csvFileName").textContent = "選択されていません";
    document.getElementById("csvPreviewBox").classList.add("hidden");
    document.getElementById("csvModal").classList.remove("hidden");
  }

  function parseCsvText(text) {
    const clean = text.replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let cell = "";
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(cell);
          cell = "";
        } else if (ch === "\r" && next === "\n") {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = "";
          i++;
        } else if (ch === "\n" || ch === "\r") {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = "";
        } else {
          cell += ch;
        }
      }
    }
    if (cell.length > 0 || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }
    return rows.filter(r => r.some(v => v.trim() !== ""));
  }

  function handleCsvFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    document.getElementById("csvFileName").textContent = file.name;
    const activeAreas = getActiveAreas();

    const reader = new FileReader();
    reader.onload = ev => {
      const matrix = parseCsvText(ev.target.result || "");
      if (matrix.length < 2) {
        showToast("CSVにデータ行がありません");
        return;
      }

      const headers = matrix[0].map(h => h.trim());
      const cols = getCsvColumnDefs();
      const colMap = headers.map(h => {
        const cleanH = h.replace(/（※情報更新日時点）/g, "").replace(/\(※情報更新日時点\)/g, "").trim();
        return cols.find(c => c.label === cleanH || c.key === cleanH) || null;
      });

      const schema = window.PAGE_SCHEMA;
      const canonicalServiceId = getCanonicalServiceId(schema.serviceId);
      const today = new Date().toISOString().split("T")[0];
      const results = [];

      for (let r = 1; r < matrix.length; r++) {
        const row = matrix[r];
        const baseObj = {};
        const customObj = {};
        const rowObj = {};

        headers.forEach((h, idx) => {
          rowObj[h] = (row[idx] || "").trim();
        });

        colMap.forEach((col, idx) => {
          if (!col) return;
          const val = (row[idx] || "").trim();
          if (col.type === "base") {
            baseObj[col.key] = val;
          } else if (col.key === MEDICAL_CARE_FIELD_KEY) {
            const medTokens = parseMedicalCareTokens(val);
            const freeStr = parseMedicalCareFreeText(val);
            customObj[MEDICAL_CARE_FIELD_KEY] = medTokens;
            customObj[MEDICAL_CARE_FREE_KEY] = freeStr;
          } else if (col.fieldType === "number") {
            customObj[col.key] = parseManYenNumber(val);
          } else {
            if (col.fieldType === "checkboxes") {
              const items = val ? val.split(/[;；、]/).map(s => s.trim()).filter(Boolean) : [];
              customObj[col.key] = expandLegacyValues(items);
            } else {
              customObj[col.key] = val;
            }
          }
        });

        if (!baseObj.name) continue;

        let resolvedArea = baseObj.area || "";
        if (resolvedArea && !activeAreas.includes(resolvedArea) && typeof CFG.normalizeAreaName === "function") {
          resolvedArea = CFG.normalizeAreaName(resolvedArea);
        }
        if ((!resolvedArea || !activeAreas.includes(resolvedArea) || resolvedArea === "他") && baseObj.address) {
          const detected = detectHoukatsuFromAddress(baseObj.address);
          if (detected && activeAreas.includes(detected)) {
            resolvedArea = detected;
          }
        }
        if (!activeAreas.includes(resolvedArea)) {
          resolvedArea = activeAreas[0];
        }

        const existing = baseObj.id ? allFacilities.find(f => f.id === baseObj.id) : null;
        const parsedSchedule = isClinicScheduleService(canonicalServiceId)
          ? buildClinicScheduleFromCsvRow(rowObj, existing?.clinicSchedule || null)
          : null;

        const mergedCustom = {
          ...(existing?.customData || {}),
          ...customObj
        };
        const autoBand = detectCostBandFromRange(getMonthlyFeeRangeForItem({ customData: mergedCustom }));
        if (autoBand && !mergedCustom.costBand) {
          mergedCustom.costBand = autoBand;
        }

        const record = {
          ...(existing || {}),
          id: existing ? existing.id : (baseObj.id || generateAutoId(r)),
          serviceType: canonicalServiceId,
          name: baseObj.name,
          corp: baseObj.corp ?? (existing?.corp || ""),
          code: baseObj.code ?? (existing?.code || ""),
          phone: baseObj.phone ?? (existing?.phone || ""),
          phone2: baseObj.phone2 ?? (existing?.phone2 || ""),
          fax: baseObj.fax ?? (existing?.fax || ""),
          area: resolvedArea,
          contact: baseObj.contact ?? (existing?.contact || ""),
          address: baseObj.address ?? (existing?.address || ""),
          areaText: baseObj.areaText ?? (existing?.areaText || ""),
          hours: baseObj.hours ?? (existing?.hours || ""),
          holidays: baseObj.holidays ?? (existing?.holidays || ""),
          homepage: baseObj.homepage ?? (existing?.homepage || ""),
          memo: baseObj.memo ?? (existing?.memo || ""),
          ...(parsedSchedule ? { clinicSchedule: parsedSchedule } : {}),
          favorite: existing ? Boolean(existing.favorite) : false,
          updatedAt: today,
          customData: mergedCustom
        };
        delete record.customData.openSchedule;
        results.push({ record, isUpdate: Boolean(existing) });
      }

      parsedCsvRows = results;
      if (results.length === 0) {
        showToast("取り込める有効な行が見つかりませんでした（「事業所名」列が必要です）");
        return;
      }

      const newCount = results.filter(x => !x.isUpdate).length;
      const updCount = results.filter(x => x.isUpdate).length;
      document.getElementById("csvPreviewSummary").textContent =
        `読み込み結果: 全 ${results.length} 件（新規追加: ${newCount} 件 / 既存更新: ${updCount} 件）`;

      document.getElementById("csvPreviewHead").innerHTML = `
        <tr>
          <th class="px-2.5 py-1.5 border-b">区分</th>
          <th class="px-2.5 py-1.5 border-b">事業所名</th>
          <th class="px-2.5 py-1.5 border-b">主担当エリア</th>
          <th class="px-2.5 py-1.5 border-b">所在地</th>
        </tr>
      `;
      document.getElementById("csvPreviewBody").innerHTML = results.slice(0, 30).map(x => `
        <tr>
          <td class="px-2.5 py-1.5">${x.isUpdate ? '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">更新</span>' : '<span class="px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 font-bold">新規</span>'}</td>
          <td class="px-2.5 py-1.5 font-bold">${escapeHtml(x.record.name)}</td>
          <td class="px-2.5 py-1.5">${escapeHtml(x.record.area)}</td>
          <td class="px-2.5 py-1.5 text-slate-600">${escapeHtml(x.record.address)}</td>
        </tr>
      `).join("");

      document.getElementById("csvPreviewBox").classList.remove("hidden");
    };
    reader.readAsText(file, "UTF-8");
  }

  async function executeCsvImport() {
    if (parsedCsvRows.length === 0) return;

    parsedCsvRows.forEach(({ record }) => {
      const idx = allFacilities.findIndex(f => f.id === record.id);
      if (idx !== -1) {
        allFacilities[idx] = record;
      } else {
        allFacilities.unshift(record);
      }
    });

    const count = parsedCsvRows.length;
    parsedCsvRows = [];
    document.getElementById("csvModal").classList.add("hidden");
    initSidebarFilters(window.PAGE_SCHEMA);
    applyFilters();
    await saveToCloud();
    showToast(`${count} 件のCSVデータを一括取り込みしました`);
  }

  function openBulkDeleteModal() {
    const list = getServiceFacilities();
    const container = document.getElementById("bulkDeleteList");
    if (list.length === 0) {
      container.innerHTML = `<div class="py-8 text-center text-xs text-slate-400">登録されているデータがありません</div>`;
    } else {
      container.innerHTML = list.map(item => `
        <label class="flex items-center justify-between gap-2 py-2.5 px-2 hover:bg-rose-50/50 rounded-lg cursor-pointer">
          <div class="flex items-center gap-2.5 min-w-0">
            <input type="checkbox" class="bulk-del-cb w-4 h-4 rounded text-rose-600 shrink-0" value="${escapeHtml(item.id)}" />
            <div class="min-w-0">
              <div class="text-xs sm:text-sm font-bold text-slate-900 truncate">${escapeHtml(item.name)}</div>
              <div class="text-[11px] text-slate-500 truncate">${escapeHtml(normalizeItemArea(item) || "-")} / ${escapeHtml(item.address || "住所未登録")}</div>
            </div>
          </div>
          <span class="text-[11px] text-slate-400 shrink-0">${escapeHtml(item.updatedAt || "")}</span>
        </label>
      `).join("");
    }

    container.querySelectorAll(".bulk-del-cb").forEach(cb => {
      cb.onchange = updateBulkSelectedCount;
    });
    updateBulkSelectedCount();
    document.getElementById("bulkDeleteModal").classList.remove("hidden");
  }

  function toggleBulkCheckboxes(mode) {
    const filteredIds = new Set(getFilteredTargetFacilities().map(x => x.id));
    document.querySelectorAll(".bulk-del-cb").forEach(cb => {
      if (mode === "all") cb.checked = true;
      else if (mode === "none") cb.checked = false;
      else if (mode === "filtered") cb.checked = filteredIds.has(cb.value);
    });
    updateBulkSelectedCount();
  }

  function updateBulkSelectedCount() {
    const count = document.querySelectorAll(".bulk-del-cb:checked").length;
    document.getElementById("bulkSelectedCount").textContent = count;
    document.getElementById("executeBulkDeleteBtn").disabled = count === 0;
  }

  async function executeBulkDelete() {
    const ids = Array.from(document.querySelectorAll(".bulk-del-cb:checked")).map(cb => cb.value);
    if (ids.length === 0) return;
    if (!confirm(`選択した ${ids.length} 件の事業所データを完全に削除しますか？\n（この操作は元に戻せません）`)) return;

    const idSet = new Set(ids);
    allFacilities = allFacilities.filter(f => !idSet.has(f.id));
    document.getElementById("bulkDeleteModal").classList.add("hidden");
    initSidebarFilters(window.PAGE_SCHEMA);
    applyFilters();
    await saveToCloud();
    showToast(`${ids.length} 件のデータを一括削除しました`);
  }

  window.__toggleFav = async id => {
    const item = allFacilities.find(f => f.id === id);
    if (!item) return;
    item.favorite = !item.favorite;
    applyFilters();
    if (currentDetailId === id) {
      renderDetailModal(id, false);
    }
    await saveToCloud();
  };

  window.__editItem = id => openFormModal(id);

  window.__deleteItem = async id => {
    if (!confirm("この事業所データを削除しますか？")) return;
    allFacilities = allFacilities.filter(f => f.id !== id);
    if (currentDetailId === id) {
      closeDetailModal(true);
    }
    initSidebarFilters(window.PAGE_SCHEMA);
    applyFilters();
    await saveToCloud();
    showToast("削除しました");
  };

  function showToast(msg) {
    const el = document.createElement("div");
    el.className = "bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg text-xs sm:text-sm font-medium";
    el.textContent = msg;
    document.getElementById("toastContainer").appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function escapeHtml(s) {
    return s == null ? "" : String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
})();
