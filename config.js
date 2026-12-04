// =========================================================================
// ケアナビ Pro 共通設定ファイル (config.js)
// ※ 医療・薬局・歯科 3分割（病院・診療所 / 薬局 / 歯科）対応
// =========================================================================
window.CARENAVI_CONFIG = window.CARENAVI_CONFIG || {};

(function (CFG) {
  // 既存の GAS_API_URL / STORAGE_KEY / AREAS 等が既に定義されている場合は保持します
  CFG.STORAGE_KEY = CFG.STORAGE_KEY || "carenavi_pro_facilities_v2";
  CFG.LEGACY_STORAGE_KEY = CFG.LEGACY_STORAGE_KEY || "carenavi_pro_facilities_v1";

  // 医療・薬局・歯科の3サービス定義（大分類メニュー・ヘッダータブ連動）
  const MEDICAL_SERVICES_3SPLIT = [
    {
      id: "byouin_shinryojo",
      name: "病院・診療所",
      page: "byouin_shinryojo.html",
      icon: "fa-hospital",
      desc: "訪問診療・往診・居宅療養管理指導（医師）・入院相談・病床情報",
      badge: "bg-sky-50 text-sky-800 border-sky-200",
      bar: "bg-sky-500"
    },
    {
      id: "yakkyoku",
      name: "薬局",
      page: "yakkyoku.html",
      icon: "fa-prescription-bottle-medical",
      desc: "居宅療養管理指導（薬剤師）・在宅訪問服薬指導・お薬配達・無菌調剤",
      badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
      bar: "bg-emerald-500"
    },
    {
      id: "shika",
      name: "歯科",
      page: "shika.html",
      icon: "fa-tooth",
      desc: "居宅療養管理指導（歯科医師・歯科衛生士）・訪問歯科診療・口腔ケア・嚥下評価",
      badge: "bg-indigo-50 text-indigo-800 border-indigo-200",
      bar: "bg-indigo-500"
    }
  ];

  // 大分類リスト内の「clinic_pharmacy」を3つに置き換え
  if (Array.isArray(CFG.MAJOR_CATEGORIES)) {
    CFG.MAJOR_CATEGORIES.forEach(cat => {
      if (!Array.isArray(cat.services)) return;
      const oldIdx = cat.services.findIndex(s => s.id === "clinic_pharmacy");
      if (oldIdx !== -1) {
        cat.services.splice(oldIdx, 1, ...MEDICAL_SERVICES_3SPLIT);
      } else {
        // 既に置換済みでなければ医療系カテゴリへ追加
        const hasSplit = cat.services.some(s => s.id === "byouin_shinryojo");
        if (!hasSplit && (cat.id === "iryo" || cat.id === "sonota" || cat.title.includes("医療") || cat.title.includes("他"))) {
          cat.services.unshift(...MEDICAL_SERVICES_3SPLIT);
        }
      }
    });
  }

  // 旧 clinic_pharmacy データの自動振り分けヘルパー
  CFG.mapLegacyClinicPharmacy = function (record) {
    if (!record || record.serviceType !== "clinic_pharmacy") return record ? record.serviceType : "";
    const cd = record.customData || {};
    const inst = Array.isArray(cd.institutionType) ? cd.institutionType.join(" ") : String(cd.institutionType || "");
    const name = String(record.name || "");
    if (inst.includes("薬局") || name.includes("薬局")) return "yakkyoku";
    if (inst.includes("歯科") || name.includes("歯科")) return "shika";
    return "byouin_shinryojo";
  };

  // resolveService のラッパー（clinic_pharmacy 指定時も正しく解決）
  const origResolve = CFG.resolveService;
  CFG.resolveService = function (serviceIdOrRecord) {
    let targetId = typeof serviceIdOrRecord === "object" && serviceIdOrRecord !== null
      ? (serviceIdOrRecord.serviceType === "clinic_pharmacy"
          ? CFG.mapLegacyClinicPharmacy(serviceIdOrRecord)
          : serviceIdOrRecord.serviceType)
      : serviceIdOrRecord;

    if (targetId === "clinic_pharmacy") {
      targetId = "byouin_shinryojo";
    }
    if (typeof origResolve === "function") {
      return origResolve.call(CFG, targetId);
    }
    return {
      major: { id: "iryo", title: "医療・薬局・歯科", badgeBg: "bg-sky-600", colorText: "text-sky-700", colorBg: "bg-sky-50", colorBorder: "border-sky-200", services: MEDICAL_SERVICES_3SPLIT },
      sub: MEDICAL_SERVICES_3SPLIT.find(s => s.id === targetId) || MEDICAL_SERVICES_3SPLIT[0]
    };
  };
})(window.CARENAVI_CONFIG);
