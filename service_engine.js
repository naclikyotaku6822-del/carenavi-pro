// =========================================================================
// ケアナビ Pro サービス種別専用ページ共通エンジン (service_engine.js)
// ※ 大分類バケット別クラウド保存 ＋ サービス別一覧表示項目マスタ ＋ 診療時間表対応・完全版
// =========================================================================
(function () {
  const CFG = window.CARENAVI_CONFIG;
  let allFacilities = [];
  let bucketMasters = {};
  let filterState = {
    keyword: "",
    favoriteOnly: false,
    mainAreas: [],
    customFilters: {}
  };

  let draftPhotos = [];
  let draftAttachments = [];
  let draftDisplayItems = [];
  let isAreaManuallyOverridden = false;
  let parsedCsvRows = [];
  let currentDetailId = null;

  const cardSlideIndex = {};
  let lightboxState = {
    photos: [],
    index: 0,
    title: ""
  };

  const WEEKDAYS = ["月", "火", "水", "木", "金", "土"];

  function getCurrentBucket() {
    const schema = window.PAGE_SCHEMA || {};
    if (typeof CFG.getBucketByServiceId === "function") {
      return CFG.getBucketByServiceId(schema.serviceId);
    }
    const resolved = CFG.resolveService(schema.serviceId);
    return (resolved && resolved.major && resolved.major.id) ? resolved.major.id : "sonota";
  }

  function getCurrentBucketStorageKey() {
    const bucket = getCurrentBucket();
    if (typeof CFG.getBucketStorageKey === "function") {
      return CFG.getBucketStorageKey(bucket);
    }
    return `carenavi_facilities_v3_${bucket}`;
  }

  function getCurrentMastersStorageKey() {
    return `carenavi_masters_v1_${getCurrentBucket()}`;
  }

  function resolveBucketForItem(item) {
    if (!item) return "sonota";
    if (typeof CFG.getBucketByServiceId === "function") {
      return CFG.getBucketByServiceId(item.serviceType);
    }
    const resolved = CFG.resolveService(item.serviceType);
    return (resolved && resolved.major && resolved.major.id) ? resolved.major.id : "sonota";
  }

  // 旧「居宅療養管理指導」や表記ゆれを正規化する処理
  function migrateFacilitiesList(list) {
    if (!Array.isArray(list)) return { list: [], changed: false };
    let changed = false;
    const out = list.map(item => {
      if (!item || typeof item !== "object") return item;
      const rawType = String(item.serviceType || "").trim();
      if (rawType === "kyotaku_ryoyo" || rawType === "medical_guidance" || rawType === "居宅療養管理指導") {
        changed = true;
        return { ...item, serviceType: "yakkyoku" };
      }
      if (rawType === "byoin_shinryojo" || rawType === "訪問診療" || rawType === "往診") {
        changed = true;
        return { ...item, serviceType: "byouin_shinryojo" };
      }
      if (rawType === "訪問歯科" || rawType === "訪問歯科診療") {
        changed = true;
        return { ...item, serviceType: "shika" };
      }
      return item;
    });
    return { list: out, changed };
  }

  // 旧「土日祝営業」等の単一チェック値を「土曜」「日祝」へ自動展開する互換ヘルパー
  function expandLegacyWeekendValues(arr) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    arr.forEach(v => {
      const s = String(v || "").trim();
      if (!s) return;
      if (s === "土日祝営業" || s === "土日祝営業あり") {
        if (!out.includes("土曜営業")) out.push("土曜営業");
        if (!out.includes("日祝営業")) out.push("日祝営業");
      } else if (s === "土日祝・夜間対応可" || s === "土日祝対応可") {
        if (!out.includes("土曜対応可")) out.push("土曜対応可");
        if (!out.includes("日祝対応可")) out.push("日祝対応可");
        if (s.includes("夜間") && !out.includes("夜間・早朝対応可")) out.push("夜間・早朝対応可");
      } else {
        if (!out.includes(s)) out.push(s);
      }
    });
    return out;
  }

  function generateAutoId(idx = 0) {
    const rand = Math.random().toString(36).slice(2, 6);
    return `fac_${Date.now()}_${idx}_${rand}`;
  }

  function isFacilityMajorCategory(serviceId) {
    const resolved = CFG.resolveService(serviceId);
    return resolved && resolved.major && resolved.major.id === "shisetsu";
  }

  // 診療時間マトリクス表を使用するサービス種別判定（病院・診療所、歯科診療所）
  function usesClinicScheduleTable(serviceId) {
    const id = String(serviceId || "").trim();
    return id === "byouin_shinryojo" || id === "shika";
  }

  function formatSchemaLabel(label) {
    const s = String(label || "");
    if (!s.includes("空室状況") || s.includes("情報更新日時点")) return s;
    return s.replace("空室状況", "空室状況（※情報更新日時点）");
  }

  // =========================================================================
  // 診療時間・休診日マトリクス表 ヘルパー＆HTML描画
  // =========================================================================
  function getEmptyClinicSchedule() {
    return {
      amTime: "",
      amReception: "",
      amDays: ["", "", "", "", "", ""],
      pmTime: "",
      pmReception: "",
      pmDays: ["", "", "", "", "", ""],
      notes: ""
    };
  }

  function normalizeClinicSchedule(raw) {
    const base = getEmptyClinicSchedule();
    if (!raw || typeof raw !== "object") return base;
    return {
      amTime: String(raw.amTime || "").trim(),
      amReception: String(raw.amReception || "").trim(),
      amDays: Array.isArray(raw.amDays)
        ? WEEKDAYS.map((_, i) => String(raw.amDays[i] || "").trim())
        : base.amDays,
      pmTime: String(raw.pmTime || "").trim(),
      pmReception: String(raw.pmReception || "").trim(),
      pmDays: Array.isArray(raw.pmDays)
        ? WEEKDAYS.map((_, i) => String(raw.pmDays[i] || "").trim())
        : base.pmDays,
      notes: String(raw.notes || "").trim()
    };
  }

  function hasClinicScheduleData(raw) {
    const sc = normalizeClinicSchedule(raw);
    if (sc.amTime || sc.amReception || sc.pmTime || sc.pmReception || sc.notes) return true;
    if (sc.amDays.some(d => d !== "") || sc.pmDays.some(d => d !== "")) return true;
    return false;
  }

  function formatScheduleCellHtml(val) {
    const v = String(val || "").trim();
    if (!v) return `<span class="text-slate-300">-</span>`;
    if (v === "休診" || v === "休" || v === "×" || v === "／" || v === "/") {
      return `<span class="text-slate-600 font-medium">${escapeHtml(v)}</span>`;
    }
    // 「◯ ※1」や「予約 ※2」のように注釈番号が付いている場合は2段表示にする
    const m = v.match(/^([^\s※]+)\s*(※.+)$/);
    if (m) {
      return `
        <div class="leading-tight">
          <div class="font-bold text-slate-900">${escapeHtml(m[1])}</div>
          <div class="text-[11px] font-bold text-rose-700 mt-0.5">${escapeHtml(m[2])}</div>
        </div>
      `;
    }
    return `<span class="font-bold text-slate-900">${escapeHtml(v)}</span>`;
  }

  function renderClinicScheduleTableHtml(raw, compact = false) {
    const sc = normalizeClinicSchedule(raw);
    if (!hasClinicScheduleData(sc)) return "";

    const cellPad = compact ? "px-1.5 py-1.5" : "px-2 sm:px-3 py-2.5";
    const timeColWidth = compact ? "w-[115px] sm:w-[135px]" : "w-[130px] sm:w-[175px]";
    const fontSize = compact ? "text-[11px] sm:text-xs" : "text-xs sm:text-sm";

    // 終日休診（午前・午後ともに「休診」かつ時間欄が空）の曜日は縦結合（rowspan=2）して添付画像と同じ見た目に整える
    const isFullDayClosed = WEEKDAYS.map((_, i) => {
      const a = sc.amDays[i];
      const p = sc.pmDays[i];
      return (a === "休診" && p === "休診") || (a === "休診" && !p && !sc.pmTime);
    });

    const amCellsHtml = WEEKDAYS.map((_, i) => {
      if (isFullDayClosed[i]) {
        return `<td rowspan="2" class="border border-slate-700 ${cellPad} text-center align-middle bg-slate-50/70 font-medium text-slate-700">休診</td>`;
      }
      return `<td class="border border-slate-700 ${cellPad} text-center align-middle bg-white">${formatScheduleCellHtml(sc.amDays[i])}</td>`;
    }).join("");

    const pmCellsHtml = WEEKDAYS.map((_, i) => {
      if (isFullDayClosed[i]) return "";
      return `<td class="border border-slate-700 ${cellPad} text-center align-middle bg-white">${formatScheduleCellHtml(sc.pmDays[i])}</td>`;
    }).join("");

    return `
      <div class="space-y-1.5">
        <div class="overflow-x-auto">
          <table class="w-full border-collapse border border-slate-700 ${fontSize} text-slate-900">
            <thead>
              <tr class="bg-fuchsia-100/90 text-slate-900">
                <th class="border border-slate-700 ${cellPad} ${timeColWidth} text-center font-bold">診療時間</th>
                ${WEEKDAYS.map(d => `<th class="border border-slate-700 ${cellPad} text-center font-bold w-10 sm:w-12">${d}</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="border border-slate-700 ${cellPad} text-center align-middle bg-white">
                  <div class="font-bold font-mono tracking-tight text-slate-900">${escapeHtml(sc.amTime || "午前")}</div>
                  ${sc.amReception ? `<div class="text-[10px] sm:text-[11px] text-slate-700 font-medium mt-0.5">${escapeHtml(sc.amReception)}</div>` : ""}
                </td>
                ${amCellsHtml}
              </tr>
              <tr>
                <td class="border border-slate-700 ${cellPad} text-center align-middle bg-white">
                  <div class="font-bold font-mono tracking-tight text-slate-900">${escapeHtml(sc.pmTime || "午後")}</div>
                  ${sc.pmReception ? `<div class="text-[10px] sm:text-[11px] text-slate-700 font-medium mt-0.5">${escapeHtml(sc.pmReception)}</div>` : ""}
                </td>
                ${pmCellsHtml}
              </tr>
            </tbody>
          </table>
        </div>
        ${sc.notes ? `
          <div class="${compact ? 'text-[11px]' : 'text-xs sm:text-sm'} text-slate-800 whitespace-pre-line leading-relaxed px-0.5 font-medium">
            ${escapeHtml(sc.notes)}
          </div>
        ` : ""}
      </div>
    `;
  }

  // =========================================================================
  // サービス別「一覧表示項目マスタ」定義・取得・編集ロジック
  // =========================================================================
  function getAvailableDisplayCatalog(schema) {
    const hideHoursAndHolidays = isFacilityMajorCategory(schema.serviceId);
    const useScheduleTable = usesClinicScheduleTable(schema.serviceId);

    const baseItems = [
      { id: "base:corp_code", label: "運営法人名・事業所番号", group: "基本情報", defaultVisible: true },
      { id: "base:phone", label: "電話番号 1（代表）", group: "基本情報", defaultVisible: true },
      { id: "base:phone2", label: "電話番号 2（直通・携帯）", group: "基本情報", defaultVisible: true },
      { id: "base:fax", label: "FAX番号", group: "基本情報", defaultVisible: true },
      { id: "base:contact", label: "窓口担当者", group: "基本情報", defaultVisible: true },
      { id: "base:address", label: "所在地（住所）", group: "基本情報", defaultVisible: true },
      { id: "base:areaText", label: "対応エリア（記述）", group: "基本情報", defaultVisible: true },
      ...(useScheduleTable
        ? [{ id: "base:clinicSchedule", label: "診療時間・休診日表", group: "基本情報", defaultVisible: true }]
        : (hideHoursAndHolidays ? [] : [
            { id: "base:hours", label: "営業時間", group: "基本情報", defaultVisible: true },
            { id: "base:holidays", label: "定休日", group: "基本情報", defaultVisible: false }
          ])
      ),
      { id: "base:attachments", label: "パンフレット・添付資料ボタン", group: "基本情報", defaultVisible: true },
      { id: "base:memo", label: "ケアマネ共有メモ", group: "基本情報", defaultVisible: true }
    ];

    const customItems = (schema.formFields || []).map(f => ({
      id: `custom:${f.key}`,
      fieldKey: f.key,
      label: formatSchemaLabel(f.label),
      shortLabel: f.shortLabel || f.label,
      fieldType: f.type,
      group: "サービス専用項目",
      defaultVisible: true
    }));

    return [...baseItems, ...customItems];
  }

  function getResolvedDisplayConfig(schema) {
    const catalog = getAvailableDisplayCatalog(schema);
    const serviceId = schema.serviceId;
    const savedMap = (bucketMasters && bucketMasters.listDisplayConfig) || {};
    const savedList = Array.isArray(savedMap[serviceId]) ? savedMap[serviceId] : null;

    if (!savedList || savedList.length === 0) {
      return catalog.map(c => ({ ...c, visible: c.defaultVisible }));
    }

    const catalogById = {};
    catalog.forEach(c => { catalogById[c.id] = c; });

    const ordered = [];
    const seen = new Set();

    savedList.forEach(entry => {
      const id = typeof entry === "string" ? entry : entry.id;
      const visible = typeof entry === "string" ? true : Boolean(entry.visible);
      if (catalogById[id] && !seen.has(id)) {
        seen.add(id);
        ordered.push({ ...catalogById[id], visible });
      }
    });

    catalog.forEach(c => {
      if (!seen.has(c.id)) {
        ordered.push({ ...c, visible: c.defaultVisible });
      }
    });

    return ordered;
  }

  function openDisplayMasterModal() {
    const schema = window.PAGE_SCHEMA;
    draftDisplayItems = getResolvedDisplayConfig(schema);
    renderDisplayMasterList();
    document.getElementById("displayMasterModal").classList.remove("hidden");
  }

  function renderDisplayMasterList() {
    const container = document.getElementById("displayMasterList");
    if (!container) return;

    container.innerHTML = draftDisplayItems.map((item, idx) => {
      const isBase = item.id.startsWith("base:");
      return `
        <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${item.visible ? 'bg-white border-slate-200' : 'bg-slate-50/80 border-slate-200/70 opacity-65'}">
          <label class="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer select-none">
            <input type="checkbox" ${item.visible ? "checked" : ""}
              onchange="window.__toggleDisplayMasterItem(${idx}, this.checked)"
              class="w-4 h-4 rounded text-teal-600 shrink-0" />
            <span class="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${isBase ? 'bg-slate-100 text-slate-600' : 'bg-teal-50 text-teal-700 border border-teal-200'}">
              ${isBase ? "基本" : "専用"}
            </span>
            <span class="text-xs sm:text-sm font-bold text-slate-800 truncate">${escapeHtml(item.label)}</span>
          </label>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" onclick="window.__moveDisplayMasterItem(${idx}, -1)" ${idx === 0 ? "disabled" : ""}
              title="上へ移動"
              class="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-30 text-slate-600 text-xs flex items-center justify-center">
              <i class="fa-solid fa-arrow-up"></i>
            </button>
            <button type="button" onclick="window.__moveDisplayMasterItem(${idx}, 1)" ${idx === draftDisplayItems.length - 1 ? "disabled" : ""}
              title="下へ移動"
              class="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-30 text-slate-600 text-xs flex items-center justify-center">
              <i class="fa-solid fa-arrow-down"></i>
            </button>
          </div>
        </div>
      `;
    }).join("");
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

  function resetDisplayMasterDraft() {
    const schema = window.PAGE_SCHEMA;
    draftDisplayItems = getAvailableDisplayCatalog(schema).map(c => ({
      ...c,
      visible: c.defaultVisible
    }));
    renderDisplayMasterList();
    showToast("初期設定に戻しました（「保存する」で確定します）");
  }

  async function saveDisplayMasterConfig() {
    const schema = window.PAGE_SCHEMA;
    const serviceId = schema.serviceId;
    if (!bucketMasters || typeof bucketMasters !== "object") {
      bucketMasters = {};
    }
    if (!bucketMasters.listDisplayConfig || typeof bucketMasters.listDisplayConfig !== "object") {
      bucketMasters.listDisplayConfig = {};
    }

    bucketMasters.listDisplayConfig[serviceId] = draftDisplayItems.map(item => ({
      id: item.id,
      visible: Boolean(item.visible)
    }));

    try {
      localStorage.setItem(getCurrentMastersStorageKey(), JSON.stringify(bucketMasters));
    } catch (e) {}

    document.getElementById("displayMasterModal").classList.add("hidden");
    applyFilters();
    await saveMastersToCloud();
    showToast(`「${CFG.resolveService(serviceId).sub.name}」の一覧表示項目を保存しました`);
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const schema = window.PAGE_SCHEMA;
    if (!schema) return;

    renderPageShell(schema);
    loadLocalCache();
    initSidebarFilters(schema);
    initFormFields(schema);
    applyFilters();
    handleHashRouting();

    if (typeof window.initDriveTimeWidget === "function") {
      window.initDriveTimeWidget();
    }

    if (CFG.GAS_API_URL) {
      await syncFromCloud(false);
    }
  });

  window.addEventListener("hashchange", handleHashRouting);

  function handleHashRouting() {
    const hash = window.location.hash || "";
    const match = hash.match(/^#detail=(.+)$/);
    if (match) {
      const targetId = decodeURIComponent(match[1]);
      const exists = allFacilities.some(f => f.id === targetId);
      if (exists) {
        renderDetailModal(targetId, false);
        return;
      }
    }
    if (currentDetailId) {
      closeDetailModal(false);
    }
  }

  function getServiceFacilities() {
    const schema = window.PAGE_SCHEMA;
    return allFacilities.filter(f => {
      const resolved = CFG.resolveService(f.serviceType);
      return resolved.sub.id === schema.serviceId;
    });
  }

  function getFilteredTargetFacilities() {
    const schema = window.PAGE_SCHEMA;
    const baseList = getServiceFacilities();
    const kw = filterState.keyword.trim().toLowerCase();

    return baseList.filter(item => {
      if (filterState.favoriteOnly && !item.favorite) return false;

      const normArea = normalizeItemArea(item);
      if (filterState.mainAreas.length > 0 && !filterState.mainAreas.includes(normArea)) {
        return false;
      }

      const customData = item.customData || {};
      for (const group of (schema.filterGroups || [])) {
        const selected = filterState.customFilters[group.key] || [];
        if (selected.length === 0) continue;
        const rawItemVals = Array.isArray(customData[group.key])
          ? customData[group.key]
          : (customData[group.key] ? [customData[group.key]] : []);
        const itemVals = expandLegacyWeekendValues(rawItemVals);
        const fallbackVals = expandLegacyWeekendValues([
          ...itemVals,
          ...(item.medicalCares || []),
          ...(item.additions || [])
        ]);
        if (group.mode === "AND") {
          if (!selected.every(v => fallbackVals.includes(v))) return false;
        } else {
          if (!selected.some(v => fallbackVals.includes(v))) return false;
        }
      }

      if (kw) {
        const blob = [
          item.name, item.corp, item.phone, item.phone2, item.fax,
          item.address, normArea, item.areaText, item.homepage, item.contact,
          item.memo, JSON.stringify(customData),
          item.clinicSchedule ? JSON.stringify(item.clinicSchedule) : ""
        ].join(" ").toLowerCase();
        if (!kw.split(/\s+/).every(k => blob.includes(k))) return false;
      }
      return true;
    });
  }

  window.getCategoryFacilities = getServiceFacilities;
  window.getFilteredTargetFacilities = getFilteredTargetFacilities;
  window.getAllFacilities = () => allFacilities;
  window.applyFilters = applyFilters;

  function normalizeItemArea(item) {
    if (!item) return "";
    if (typeof CFG.normalizeAreaName === "function") {
      return CFG.normalizeAreaName(item.area);
    }
    return item.area || "";
  }

  function loadLocalCache() {
    const bucket = getCurrentBucket();
    const bucketKey = getCurrentBucketStorageKey();
    try {
      const mRaw = localStorage.getItem(getCurrentMastersStorageKey());
      if (mRaw) {
        bucketMasters = JSON.parse(mRaw) || {};
      }
    } catch (e) {
      bucketMasters = {};
    }

    try {
      const v3 = localStorage.getItem(bucketKey);
      if (v3) {
        const parsed = JSON.parse(v3);
        const migrated = migrateFacilitiesList(parsed);
        allFacilities = migrated.list.filter(x => resolveBucketForItem(x) === bucket);
        return;
      }

      const f2 = localStorage.getItem(CFG.STORAGE_KEY);
      const f1 = localStorage.getItem(CFG.LEGACY_STORAGE_KEY);
      const merged = [];
      if (f2) merged.push(...JSON.parse(f2));
      if (f1) JSON.parse(f1).forEach(x => { if (!merged.some(m => m.id === x.id)) merged.push(x); });
      const migrated = migrateFacilitiesList(merged);
      allFacilities = migrated.list.filter(x => resolveBucketForItem(x) === bucket);
      if (allFacilities.length > 0) {
        try {
          localStorage.setItem(bucketKey, JSON.stringify(allFacilities));
        } catch (e) {}
      }
    } catch (e) {
      allFacilities = [];
    }
  }

  async function syncFromCloud(manual = false) {
    const bucket = getCurrentBucket();
    const bucketKey = getCurrentBucketStorageKey();
    setSyncBadge("loading", "同期中...");
    try {
      const res = await fetch(`${CFG.GAS_API_URL}?bucket=${encodeURIComponent(bucket)}&t=${Date.now()}`, { cache: "no-store" });
      const data = await res.json();
      if (data.status === "ok" || data.status === "success") {
        if (data.masters && typeof data.masters === "object") {
          bucketMasters = data.masters;
          try {
            localStorage.setItem(getCurrentMastersStorageKey(), JSON.stringify(bucketMasters));
          } catch (e) {}
        }
        if (Array.isArray(data.facilities)) {
          const migrated = migrateFacilitiesList(data.facilities);
          allFacilities = migrated.list.filter(x => resolveBucketForItem(x) === bucket);
          try {
            localStorage.setItem(bucketKey, JSON.stringify(allFacilities));
          } catch (storageErr) {
            console.warn("localStorage容量上限のためキャッシュ保存をスキップしました", storageErr);
          }
          if (migrated.changed) {
            await saveToCloud();
          }
        }
        applyFilters();
        if (currentDetailId) {
          renderDetailModal(currentDetailId, false);
        } else {
          handleHashRouting();
        }
        setSyncBadge("ok", "クラウド同期済");
        if (manual) showToast("最新データを取得しました");
      }
    } catch (e) {
      setSyncBadge("error", "オフライン");
    }
  }

  async function saveToCloud() {
    const bucket = getCurrentBucket();
    const bucketKey = getCurrentBucketStorageKey();
    const bucketOnlyList = allFacilities.filter(x => resolveBucketForItem(x) === bucket);

    try {
      localStorage.setItem(bucketKey, JSON.stringify(bucketOnlyList));
    } catch (storageErr) {
      console.warn("localStorage容量上限:", storageErr);
    }
    if (!CFG.GAS_API_URL) return;
    setSyncBadge("loading", "保存中...");
    try {
      const res = await fetch(CFG.GAS_API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          bucket: bucket,
          facilities: bucketOnlyList
        })
      });
      const result = await res.json();
      if (result.status === "ok") {
        setSyncBadge("ok", "クラウド保存済");
      } else {
        console.error("GAS保存エラー:", result);
        setSyncBadge("error", "保存エラー");
      }
    } catch (e) {
      console.error("通信エラー:", e);
      setSyncBadge("error", "保存エラー");
    }
  }

  async function saveMastersToCloud() {
    const bucket = getCurrentBucket();
    if (!CFG.GAS_API_URL) return;
    setSyncBadge("loading", "マスタ保存中...");
    try {
      const res = await fetch(CFG.GAS_API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          bucket: bucket,
          masters: bucketMasters
        })
      });
      const result = await res.json();
      if (result.status === "ok") {
        setSyncBadge("ok", "クラウド保存済");
      } else {
        setSyncBadge("error", "マスタ保存エラー");
      }
    } catch (e) {
      console.error("マスタ通信エラー:", e);
      setSyncBadge("error", "マスタ保存エラー");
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

  function openMobileFilterDrawer() {
    const backdrop = document.getElementById("mobileFilterBackdrop");
    const sidebar = document.getElementById("filterSidebar");
    if (backdrop) backdrop.classList.remove("hidden");
    if (sidebar) {
      sidebar.classList.remove("-translate-x-full");
      sidebar.classList.add("translate-x-0");
    }
    document.body.classList.add("overflow-hidden", "lg:overflow-auto");
  }

  function closeMobileFilterDrawer() {
    const backdrop = document.getElementById("mobileFilterBackdrop");
    const sidebar = document.getElementById("filterSidebar");
    if (backdrop) backdrop.classList.add("hidden");
    if (sidebar) {
      sidebar.classList.add("-translate-x-full");
      sidebar.classList.remove("translate-x-0");
    }
    document.body.classList.remove("overflow-hidden", "lg:overflow-auto");
  }

  function updateActiveFilterBadge() {
    let count = 0;
    if (filterState.keyword.trim()) count += 1;
    if (filterState.favoriteOnly) count += 1;
    count += filterState.mainAreas.length;
    Object.values(filterState.customFilters).forEach(arr => {
      if (Array.isArray(arr)) count += arr.length;
    });

    const badge = document.getElementById("mobileActiveFilterCount");
    if (badge) {
      if (count > 0) {
        badge.textContent = `${count}件適用中`;
        badge.classList.remove("hidden");
      } else {
        badge.classList.add("hidden");
      }
    }
  }

  // =========================================================================
  // サービス専用 CSV エクスポート＆上書き修正インポート
  // =========================================================================
  function toCsvCell(val) {
    const s = val == null ? "" : String(val);
    if (/[",\r\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function normalizeHeaderKey(str) {
    return String(str || "")
      .replace(/[！-～]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
      .replace(/（[^）]*）/g, "")
      .replace(/\([^)]*\)/g, "")
      .replace(/[\s ・\-－‐―:：]/g, "")
      .toLowerCase()
      .trim();
  }

  function getCustomFieldCsvHeader(field) {
    return String(field.label || field.shortLabel || field.key || "").trim();
  }

  function formatCustomFieldForCsv(customData, field) {
    const val = customData ? customData[field.key] : undefined;
    if (Array.isArray(val)) {
      return expandLegacyWeekendValues(val).filter(v => v != null && String(v).trim() !== "").join("；");
    }
    if (val == null) return "";
    return String(val);
  }

  function parseMultiCheckValue(rawStr, fieldOptions) {
    const text = String(rawStr || "").trim();
    if (!text) return [];
    const tokens = expandLegacyWeekendValues(
      text
        .split(/[；;、,\r\n]+/)
        .map(s => s.trim())
        .filter(Boolean)
    );

    if (!Array.isArray(fieldOptions) || fieldOptions.length === 0) {
      return tokens;
    }

    return tokens.map(tok => {
      const exact = fieldOptions.find(opt => opt === tok);
      if (exact) return exact;
      const normTok = normalizeHeaderKey(tok);
      const fuzzy = fieldOptions.find(opt => normalizeHeaderKey(opt) === normTok);
      return fuzzy || tok;
    });
  }

  function exportCurrentServiceCsv() {
    const schema = window.PAGE_SCHEMA;
    const resolved = CFG.resolveService(schema.serviceId);
    const list = getServiceFacilities();
    const customFields = Array.isArray(schema.formFields) ? schema.formFields : [];
    const isFacility = isFacilityMajorCategory(schema.serviceId);
    const useScheduleTable = usesClinicScheduleTable(schema.serviceId);

    const scheduleHeaders = useScheduleTable
      ? [
          "午前診療時間", "午前受付", "午前_月", "午前_火", "午前_水", "午前_木", "午前_金", "午前_土",
          "午後診療時間", "午後受付", "午後_月", "午後_火", "午後_水", "午後_木", "午後_金", "午後_土",
          "診療時間注釈・休診日"
        ]
      : (isFacility ? [] : ["営業時間", "定休日"]);

    const baseHeaders = [
      "ID",
      "サービス種別ID",
      "サービス種別名",
      "事業所名",
      "運営法人名",
      "事業所番号",
      "電話番号1",
      "電話番号2",
      "FAX番号",
      "窓口担当者",
      "所在地",
      "主担当エリア",
      "対応エリア",
      "ホームページ",
      ...scheduleHeaders,
      ...customFields.map(f => getCustomFieldCsvHeader(f)),
      "お気に入り",
      "メモ",
      "更新日"
    ];

    const lines = [baseHeaders.map(toCsvCell).join(",")];

    list.forEach(item => {
      const customData = item.customData || {};
      const customCells = customFields.map(f => formatCustomFieldForCsv(customData, f));
      const sc = normalizeClinicSchedule(item.clinicSchedule);

      const scheduleCells = useScheduleTable
        ? [
            sc.amTime, sc.amReception, ...sc.amDays,
            sc.pmTime, sc.pmReception, ...sc.pmDays,
            sc.notes
          ]
        : (isFacility ? [] : [item.hours || "", item.holidays || ""]);

      const row = [
        item.id || "",
        resolved.sub.id,
        resolved.sub.name,
        item.name || "",
        item.corp || "",
        item.code || "",
        item.phone || "",
        item.phone2 || "",
        item.fax || "",
        item.contact || "",
        item.address || "",
        normalizeItemArea(item) || "",
        item.areaText || "",
        item.homepage || "",
        ...scheduleCells,
        ...customCells,
        item.favorite ? "1" : "",
        item.memo || "",
        item.updatedAt || ""
      ];
      lines.push(row.map(toCsvCell).join(","));
    });

    const csvString = "\uFEFF" + lines.join("\r\n");
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const a = document.createElement("a");
    a.href = url;
    a.download = `ケアナビPro_${resolved.sub.name}_全項目_${dateStr}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    if (list.length > 0) {
      showToast(`「${resolved.sub.name}」${list.length}件の全項目CSVを出力しました`);
    } else {
      showToast(`「${resolved.sub.name}」の全項目テンプレートCSVを出力しました`);
    }
  }

  function normalizeMatchKey(str) {
    return String(str || "")
      .replace(/[！-～]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
      .replace(/[\s ・\-－‐―]/g, "")
      .toLowerCase()
      .trim();
  }

  function findExistingFacilityIndex(serviceId, rawId, code, name) {
    const cleanId = String(rawId || "").trim();
    if (cleanId) {
      const byId = allFacilities.findIndex(f => String(f.id || "").trim() === cleanId);
      if (byId !== -1) return byId;
    }

    const normCode = normalizeMatchKey(code);
    const normName = normalizeMatchKey(name);

    if (normCode) {
      const byCode = allFacilities.findIndex(f => {
        const sameService = CFG.resolveService(f.serviceType).sub.id === serviceId;
        return sameService && normalizeMatchKey(f.code) === normCode;
      });
      if (byCode !== -1) return byCode;
    }

    if (normName) {
      const byName = allFacilities.findIndex(f => {
        const sameService = CFG.resolveService(f.serviceType).sub.id === serviceId;
        return sameService && normalizeMatchKey(f.name) === normName;
      });
      if (byName !== -1) return byName;
    }

    return -1;
  }

  function parseCsvText(text) {
    const rows = [];
    let curRow = [];
    let curVal = "";
    let inQuotes = false;
    const src = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");

    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      const next = src[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          curVal += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          curVal += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          curRow.push(curVal.trim());
          curVal = "";
        } else if (ch === "\n") {
          curRow.push(curVal.trim());
          if (curRow.some(cell => cell !== "")) rows.push(curRow);
          curRow = [];
          curVal = "";
        } else {
          curVal += ch;
        }
      }
    }
    curRow.push(curVal.trim());
    if (curRow.some(cell => cell !== "")) rows.push(curRow);
    return rows;
  }

  function readCsvFileAutoEncoding(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => {
        const buf = e.target.result;
        let text = new TextDecoder("utf-8").decode(buf);
        if (text.includes("\uFFFD")) {
          text = new TextDecoder("shift-jis").decode(buf);
        }
        resolve(text);
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  }

  function pickColumn(rowObj, candidates) {
    for (const key of candidates) {
      if (rowObj[key] !== undefined && String(rowObj[key]).trim() !== "") {
        return String(rowObj[key]).trim();
      }
    }
    const rowKeys = Object.keys(rowObj);
    for (const cand of candidates) {
      const normCand = normalizeHeaderKey(cand);
      if (!normCand) continue;
      const hit = rowKeys.find(rk => normalizeHeaderKey(rk) === normCand);
      if (hit && String(rowObj[hit]).trim() !== "") {
        return String(rowObj[hit]).trim();
      }
    }
    return "";
  }

  function pickCustomFieldColumn(rowObj, field) {
    const candidates = [
      getCustomFieldCsvHeader(field),
      field.label,
      field.shortLabel,
      field.key
    ].filter(Boolean);

    for (const cand of candidates) {
      if (Object.prototype.hasOwnProperty.call(rowObj, cand)) {
        return { present: true, value: String(rowObj[cand] ?? "").trim() };
      }
    }

    const rowKeys = Object.keys(rowObj);
    for (const cand of candidates) {
      const normCand = normalizeHeaderKey(cand);
      if (!normCand) continue;
      const hit = rowKeys.find(rk => normalizeHeaderKey(rk) === normCand);
      if (hit) {
        return { present: true, value: String(rowObj[hit] ?? "").trim() };
      }
    }

    return { present: false, value: "" };
  }

  async function handleServiceCsvFileChange(e) {
    const file = e.target.files && e.target.files[0];
    const previewBox = document.getElementById("serviceCsvPreviewBox");
    const execBtn = document.getElementById("executeServiceCsvImportBtn");
    const serviceId = window.PAGE_SCHEMA.serviceId;
    const customFields = Array.isArray(window.PAGE_SCHEMA.formFields) ? window.PAGE_SCHEMA.formFields : [];
    parsedCsvRows = [];

    if (!file) {
      previewBox.classList.add("hidden");
      execBtn.disabled = true;
      return;
    }

    try {
      const text = await readCsvFileAutoEncoding(file);
      const matrix = parseCsvText(text);
      if (matrix.length < 2) {
        showToast("CSVにデータ行がありません");
        execBtn.disabled = true;
        return;
      }

      const headers = matrix[0].map(h => h.replace(/\s+/g, ""));
      const records = [];
      for (let r = 1; r < matrix.length; r++) {
        const obj = {};
        headers.forEach((h, idx) => {
          obj[h] = matrix[r][idx] || "";
        });
        const name = pickColumn(obj, ["事業所名", "名称", "施設名", "法人・事業所名", "name"]);
        if (!name) continue;
        records.push(obj);
      }

      parsedCsvRows = records;
      if (!parsedCsvRows.length) {
        previewBox.classList.add("hidden");
        execBtn.disabled = true;
        showToast("有効な事業所行が見つかりません");
        return;
      }

      let updateCount = 0;
      let insertCount = 0;
      parsedCsvRows.forEach(obj => {
        const rawId = pickColumn(obj, ["ID", "id"]);
        const name = pickColumn(obj, ["事業所名", "名称", "施設名", "法人・事業所名", "name"]);
        const code = pickColumn(obj, ["事業所番号", "介護保険事業所番号", "指定番号", "code"]);
        if (findExistingFacilityIndex(serviceId, rawId, code, name) !== -1) updateCount++;
        else insertCount++;
      });

      const sampleRow = parsedCsvRows[0];
      const matchedCustomLabels = customFields
        .filter(f => pickCustomFieldColumn(sampleRow, f).present)
        .map(f => f.shortLabel || f.label);

      previewBox.innerHTML = `
        <div class="font-bold text-slate-800">読み込み対象: ${parsedCsvRows.length} 件</div>
        <div class="flex flex-wrap gap-2 pt-1">
          <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">既存データの上書き修正: ${updateCount} 件</span>
          <span class="px-2 py-0.5 rounded bg-teal-100 text-teal-900 font-bold">新規追加（ID自動付与）: ${insertCount} 件</span>
        </div>
        ${matchedCustomLabels.length ? `
          <div class="pt-1.5 text-[11px] text-slate-600">
            <span class="font-bold text-teal-800">認識された専用項目列（${matchedCustomLabels.length}項目）:</span>
            ${escapeHtml(matchedCustomLabels.join(" / "))}
          </div>
        ` : ""}
      `;
      previewBox.classList.remove("hidden");
      execBtn.disabled = false;
    } catch (err) {
      console.error(err);
      showToast("CSVファイルの読み込みに失敗しました");
      execBtn.disabled = true;
    }
  }

  async function executeServiceCsvImport() {
    if (!parsedCsvRows.length) return;
    const schema = window.PAGE_SCHEMA;
    const serviceId = schema.serviceId;
    const customFields = Array.isArray(schema.formFields) ? schema.formFields : [];
    const isFacility = isFacilityMajorCategory(serviceId);
    const useScheduleTable = usesClinicScheduleTable(serviceId);
    const today = new Date().toISOString().split("T")[0];

    let updatedCount = 0;
    let insertedCount = 0;

    parsedCsvRows.forEach((obj, idx) => {
      const rawId = pickColumn(obj, ["ID", "id"]);
      const name = pickColumn(obj, ["事業所名", "名称", "施設名", "法人・事業所名", "name"]);
      if (!name) return;

      const corp = pickColumn(obj, ["運営法人名", "法人名", "運営法人", "corp"]);
      const code = pickColumn(obj, ["事業所番号", "介護保険事業所番号", "指定番号", "code"]);
      const phone = pickColumn(obj, ["電話番号1", "電話番号", "TEL", "TEL1", "電話", "連絡先", "phone"]);
      const phone2 = pickColumn(obj, ["電話番号2", "直通電話", "携帯", "TEL2", "phone2"]);
      const fax = pickColumn(obj, ["FAX番号", "FAX", "ファックス", "fax"]);
      const contact = pickColumn(obj, ["窓口担当者", "担当者", "窓口", "contact"]);
      const address = pickColumn(obj, ["所在地", "住所", "所在地（住所）", "address"]);
      const rawArea = pickColumn(obj, ["主担当エリア", "地域包括", "担当包括", "エリア", "area"]);
      const areaText = pickColumn(obj, ["対応エリア", "サービス提供地域", "実施地域", "areaText"]);
      const homepage = pickColumn(obj, ["ホームページ", "ホームページアドレス", "URL", "HP", "homepage"]);
      const hours = (isFacility || useScheduleTable) ? "" : pickColumn(obj, ["営業時間", "営業日・時間", "対応時間帯", "hours"]);
      const holidays = (isFacility || useScheduleTable) ? "" : pickColumn(obj, ["定休日", "休業日", "休日", "holidays"]);
      const memo = pickColumn(obj, ["メモ", "備考", "特記事項", "共有メモ", "memo"]);
      const favRaw = pickColumn(obj, ["お気に入り", "favorite", "fav"]);

      let mainArea = CFG.normalizeAreaName(rawArea);
      if (!mainArea && address && typeof CFG.detectHoukatsuByAddress === "function") {
        mainArea = CFG.detectHoukatsuByAddress(address) || "他";
      }

      const existingIdx = findExistingFacilityIndex(serviceId, rawId, code, name);
      const prev = existingIdx !== -1 ? allFacilities[existingIdx] : null;
      const nextCustomData = { ...(prev && prev.customData ? prev.customData : {}) };

      // 診療時間マトリクス表のCSV取り込み
      let nextClinicSchedule = prev && prev.clinicSchedule ? normalizeClinicSchedule(prev.clinicSchedule) : getEmptyClinicSchedule();
      if (useScheduleTable) {
        const amTime = pickColumn(obj, ["午前診療時間", "午前時間"]);
        const amRec = pickColumn(obj, ["午前受付", "午前受付時間"]);
        const pmTime = pickColumn(obj, ["午後診療時間", "午後時間"]);
        const pmRec = pickColumn(obj, ["午後受付", "午後受付時間"]);
        const scNotes = pickColumn(obj, ["診療時間注釈・休診日", "診療時間注釈", "休診日備考"]);

        if (amTime) nextClinicSchedule.amTime = amTime;
        if (amRec) nextClinicSchedule.amReception = amRec;
        if (pmTime) nextClinicSchedule.pmTime = pmTime;
        if (pmRec) nextClinicSchedule.pmReception = pmRec;
        if (scNotes) nextClinicSchedule.notes = scNotes;

        WEEKDAYS.forEach((d, i) => {
          const amVal = pickColumn(obj, [`午前_${d}`, `午前${d}`]);
          const pmVal = pickColumn(obj, [`午後_${d}`, `午後${d}`]);
          if (amVal) nextClinicSchedule.amDays[i] = amVal;
          if (pmVal) nextClinicSchedule.pmDays[i] = pmVal;
        });
      }

      customFields.forEach(field => {
        const picked = pickCustomFieldColumn(obj, field);
        if (!picked.present) return;

        if (field.type === "checkboxes") {
          if (picked.value !== "") {
            nextCustomData[field.key] = parseMultiCheckValue(picked.value, field.options);
          } else if (!prev) {
            nextCustomData[field.key] = [];
          }
        } else {
          if (picked.value !== "") {
            nextCustomData[field.key] = picked.value;
          } else if (!prev) {
            nextCustomData[field.key] = "";
          }
        }
      });

      const parsedFav = favRaw === "1" || favRaw === "true" || favRaw === "TRUE" || favRaw === "★" || favRaw === "○" || favRaw === "有";

      if (existingIdx !== -1) {
        allFacilities[existingIdx] = {
          ...prev,
          id: prev.id || rawId || generateAutoId(idx),
          serviceType: serviceId,
          name,
          corp: corp !== "" ? corp : (prev.corp || ""),
          code: code !== "" ? code : (prev.code || ""),
          phone: phone !== "" ? phone : (prev.phone || ""),
          phone2: phone2 !== "" ? phone2 : (prev.phone2 || ""),
          fax: fax !== "" ? fax : (prev.fax || ""),
          contact: contact !== "" ? contact : (prev.contact || ""),
          address: address !== "" ? address : (prev.address || ""),
          area: mainArea || prev.area || "",
          areas: (mainArea || prev.area) ? [mainArea || prev.area] : [],
          areaText: areaText !== "" ? areaText : (prev.areaText || ""),
          homepage: homepage !== "" ? homepage : (prev.homepage || ""),
          hours: (isFacility || useScheduleTable) ? "" : (hours !== "" ? hours : (prev.hours || "")),
          holidays: (isFacility || useScheduleTable) ? "" : (holidays !== "" ? holidays : (prev.holidays || "")),
          ...(useScheduleTable ? { clinicSchedule: nextClinicSchedule } : {}),
          memo: memo !== "" ? memo : (prev.memo || ""),
          favorite: favRaw !== "" ? parsedFav : Boolean(prev.favorite),
          customData: nextCustomData,
          updatedAt: today
        };
        updatedCount++;
      } else {
        allFacilities.unshift({
          id: rawId || generateAutoId(idx),
          serviceType: serviceId,
          name,
          corp,
          code,
          phone,
          phone2,
          fax,
          contact,
          address,
          area: mainArea,
          areas: mainArea ? [mainArea] : [],
          areaText,
          homepage,
          hours,
          holidays,
          ...(useScheduleTable ? { clinicSchedule: nextClinicSchedule } : {}),
          memo,
          photos: [],
          attachments: [],
          customData: nextCustomData,
          favorite: favRaw !== "" ? parsedFav : false,
          updatedAt: today
        });
        insertedCount++;
      }
    });

    document.getElementById("serviceCsvModal").classList.add("hidden");
    document.getElementById("serviceCsvFileInput").value = "";
    document.getElementById("serviceCsvPreviewBox").classList.add("hidden");
    parsedCsvRows = [];

    applyFilters();
    await saveToCloud();
    showToast(`全項目CSV取込完了（修正: ${updatedCount}件 / 新規: ${insertedCount}件）`);
  }

  function renderClinicScheduleFormHtml() {
    const presetOptions = ["", "◯", "休診", "予約", "※1", "※2", "◯ ※1", "予約 ※2"];
    const datalistHtml = `
      <datalist id="clinicCellPresets">
        ${presetOptions.filter(Boolean).map(opt => `<option value="${opt}">`).join("")}
      </datalist>
    `;

    const buildDayInputs = (period) => WEEKDAYS.map((day, idx) => `
      <td class="border border-slate-300 p-1 bg-white">
        <input type="text" id="sc_${period}_day_${idx}" list="clinicCellPresets" placeholder="◯/休診"
          class="w-full px-1 py-1.5 text-center text-xs font-bold border border-slate-200 rounded bg-slate-50 focus:bg-white focus:border-teal-500" />
      </td>
    `).join("");

    return `
      <div class="sm:col-span-2 bg-fuchsia-50/40 border border-fuchsia-200 rounded-xl p-3.5 space-y-3">
        ${datalistHtml}
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label class="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <i class="fa-solid fa-calendar-days text-fuchsia-700"></i>
            <span>診療時間・休診日表（月〜土 マトリクス入力）</span>
          </label>
          <div class="flex items-center gap-1.5">
            <button type="button" id="fillClinicScheduleSampleBtn"
              class="px-2.5 py-1 rounded-lg bg-white hover:bg-fuchsia-50 border border-fuchsia-300 text-[11px] font-bold text-fuchsia-800">
              ひな形を入力
            </button>
            <button type="button" id="clearClinicScheduleBtn"
              class="px-2 py-1 rounded-lg bg-white hover:bg-rose-50 border border-slate-300 text-[11px] font-medium text-slate-600">
              表をクリア
            </button>
          </div>
        </div>

        <p class="text-[11px] text-slate-600">
          各曜日の枠は <strong>◯ / 休診 / 予約 / ◯ ※1</strong> などを選択または直接入力できます。午前・午後ともに「休診」にすると表表示時に自動で縦結合されます。
        </p>

        <div class="overflow-x-auto">
          <table class="w-full border-collapse border border-slate-400 text-xs min-w-[540px]">
            <thead>
              <tr class="bg-fuchsia-100 text-slate-900">
                <th class="border border-slate-400 px-2 py-1.5 w-40 text-center font-bold">診療時間・受付</th>
                ${WEEKDAYS.map(d => `<th class="border border-slate-400 px-1 py-1.5 text-center font-bold w-14">${d}</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="border border-slate-400 p-1.5 bg-white space-y-1">
                  <input type="text" id="sc_amTime" placeholder="例：9:00〜12:30"
                    class="w-full px-2 py-1 border border-slate-300 rounded text-xs font-mono font-bold text-center" />
                  <input type="text" id="sc_amReception" placeholder="例：【受付 12:00まで】"
                    class="w-full px-2 py-1 border border-slate-200 rounded text-[11px] text-center bg-slate-50" />
                </td>
                ${buildDayInputs("am")}
              </tr>
              <tr>
                <td class="border border-slate-400 p-1.5 bg-white space-y-1">
                  <input type="text" id="sc_pmTime" placeholder="例：14:30〜19:00"
                    class="w-full px-2 py-1 border border-slate-300 rounded text-xs font-mono font-bold text-center" />
                  <input type="text" id="sc_pmReception" placeholder="例：【受付 18:30まで】"
                    class="w-full px-2 py-1 border border-slate-200 rounded text-[11px] text-center bg-slate-50" />
                </td>
                ${buildDayInputs("pm")}
              </tr>
            </tbody>
          </table>
        </div>

        <div>
          <label class="block text-[11px] font-bold text-slate-700 mb-1">注釈・休診日補足（表の下に表示されます）</label>
          <textarea id="sc_notes" rows="3"
            placeholder="例：&#10;※1 18:00〜19:00（女性外来）&#10;※2 13:00〜16:00（受付 15:30まで）&#10;水曜（午後）・金曜・日曜・祝日休診"
            class="w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-xs"></textarea>
        </div>
      </div>
    `;
  }

  function setClinicScheduleFormValues(raw) {
    const sc = normalizeClinicSchedule(raw);
    const amTimeEl = document.getElementById("sc_amTime");
    if (!amTimeEl) return;
    amTimeEl.value = sc.amTime;
    document.getElementById("sc_amReception").value = sc.amReception;
    document.getElementById("sc_pmTime").value = sc.pmTime;
    document.getElementById("sc_pmReception").value = sc.pmReception;
    document.getElementById("sc_notes").value = sc.notes;
    WEEKDAYS.forEach((_, i) => {
      const amDayEl = document.getElementById(`sc_am_day_${i}`);
      const pmDayEl = document.getElementById(`sc_pm_day_${i}`);
      if (amDayEl) amDayEl.value = sc.amDays[i] || "";
      if (pmDayEl) pmDayEl.value = sc.pmDays[i] || "";
    });
  }

  function readClinicScheduleFormValues() {
    const amTimeEl = document.getElementById("sc_amTime");
    if (!amTimeEl) return null;
    return normalizeClinicSchedule({
      amTime: amTimeEl.value,
      amReception: document.getElementById("sc_amReception")?.value || "",
      amDays: WEEKDAYS.map((_, i) => document.getElementById(`sc_am_day_${i}`)?.value || ""),
      pmTime: document.getElementById("sc_pmTime")?.value || "",
      pmReception: document.getElementById("sc_pmReception")?.value || "",
      pmDays: WEEKDAYS.map((_, i) => document.getElementById(`sc_pm_day_${i}`)?.value || ""),
      notes: document.getElementById("sc_notes")?.value || ""
    });
  }

  function renderPageShell(schema) {
    const resolved = CFG.resolveService(schema.serviceId);
    const major = resolved.major;
    const sub = resolved.sub;
    const hideHoursAndHolidays = isFacilityMajorCategory(schema.serviceId);
    const useScheduleTable = usesClinicScheduleTable(schema.serviceId);

    const siblingTabs = major.services.map(s => {
      const active = s.id === sub.id;
      return `<a href="${s.page}" class="px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${active ? `${major.badgeBg} text-white shadow-2xs` : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'}">${escapeHtml(s.name)}</a>`;
    }).join("");

    document.getElementById("appRoot").innerHTML = `
      <header class="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-xs">
        <div class="max-w-[1600px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <a href="index.html" class="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 shrink-0">
              <i class="fa-solid fa-arrow-left"></i><span>トップへ</span>
            </a>
            <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl ${major.badgeBg} text-white flex items-center justify-center shrink-0">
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
            <button type="button" id="syncBtn" class="px-2 sm:px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-600 flex items-center gap-1.5" title="クラウド同期">
              <i id="syncStatusIcon" class="fa-solid fa-cloud text-slate-400"></i>
              <span id="syncStatusText" class="hidden xl:inline">確認中...</span>
            </button>
            <button type="button" id="openDisplayMasterBtn" class="px-2.5 py-1.5 sm:py-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold flex items-center gap-1" title="一覧カードに表示する項目・並び順をマスタ設定">
              <i class="fa-solid fa-table-list text-indigo-600"></i>
              <span class="hidden sm:inline">表示項目</span>
            </button>
            <button type="button" id="serviceCsvExportBtn" class="px-2.5 py-1.5 sm:py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1" title="${escapeHtml(sub.name)}の全項目CSV出力">
              <i class="fa-solid fa-file-export text-teal-600"></i>
              <span class="hidden sm:inline">CSV出力</span>
            </button>
            <button type="button" id="openServiceCsvModalBtn" class="px-2.5 py-1.5 sm:py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1" title="${escapeHtml(sub.name)}の全項目CSV取込・上書き修正">
              <i class="fa-solid fa-file-import text-teal-600"></i>
              <span class="hidden sm:inline">CSV取込</span>
            </button>
            <button type="button" id="openNewBtn" class="px-3 sm:px-3.5 py-2 rounded-lg ${major.badgeBg} hover:opacity-90 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-xs">
              <i class="fa-solid fa-plus"></i><span class="hidden md:inline">${escapeHtml(sub.name)}を新規登録</span><span class="md:hidden">新規登録</span>
            </button>
          </div>
        </div>

        <div class="bg-slate-50 border-t border-slate-200/80 px-3 sm:px-6 py-1.5 sm:py-2 overflow-x-auto">
          <div class="max-w-[1600px] mx-auto flex items-center gap-1.5">
            <span class="text-[11px] font-bold text-slate-400 mr-1 shrink-0">${escapeHtml(major.title)}内切替:</span>
            ${siblingTabs}
          </div>
        </div>
      </header>

      <div id="mobileFilterBackdrop" class="hidden fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-2xs lg:hidden"></div>

      <div class="max-w-[1600px] mx-auto flex flex-col lg:flex-row min-h-[calc(100vh-6rem)]">
        <aside id="filterSidebar"
          class="fixed inset-y-0 left-0 z-50 w-[88vw] max-w-sm bg-white border-r border-slate-200 flex flex-col transform -translate-x-full transition-transform duration-200 ease-out shadow-2xl
                 lg:static lg:inset-auto lg:z-auto lg:w-80 xl:w-[350px] lg:max-w-none lg:translate-x-0 lg:shadow-none lg:block shrink-0">

          <div class="lg:hidden px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
            <div class="font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <i class="fa-solid fa-sliders ${major.colorText}"></i>
              <span>${escapeHtml(sub.name)} 絞り込み</span>
            </div>
            <div class="flex items-center gap-3">
              <button type="button" id="mobileResetFilterBtn" class="text-xs text-rose-600 font-bold">条件クリア</button>
              <button type="button" id="closeMobileFilterBtn" class="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-600 flex items-center justify-center">
                <i class="fa-solid fa-xmark"></i>
              </button>
            </div>
          </div>

          <div class="flex-1 overflow-y-auto p-4 space-y-4">
            <div class="hidden lg:flex items-center justify-between border-b border-slate-200 pb-2.5">
              <div class="font-bold text-sm text-slate-800 flex items-center gap-1.5">
                <i class="fa-solid fa-filter ${major.colorText}"></i>
                <span>${escapeHtml(sub.name)} 専用絞り込み</span>
                <span class="text-[10px] font-normal text-slate-400">（複数選択可）</span>
              </div>
              <button type="button" id="resetFilterBtn" class="text-xs text-slate-500 hover:text-rose-600 font-medium">条件クリア</button>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">フリーワード検索</label>
              <input type="text" id="searchInput" placeholder="事業所名・電話番号・特徴・メモを検索..." class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm" />
            </div>

            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
              <label class="text-xs font-bold text-slate-800 flex items-center justify-between">
                <span class="flex items-center gap-1.5"><i class="fa-solid fa-map-location-dot ${major.colorText}"></i><span>主担当エリア（地域包括）</span></span>
                <span class="text-[10px] text-slate-400">複数選択可</span>
              </label>
              <div id="mainAreaFilters" class="grid grid-cols-2 gap-1.5"></div>
            </div>

            <div id="driveTimePanelSlot"></div>

            <div class="bg-amber-50/70 border border-amber-200 rounded-xl p-3">
              <label class="flex items-center justify-between cursor-pointer">
                <span class="text-xs font-bold text-slate-800"><i class="fa-solid fa-star text-amber-500 mr-1"></i>お気に入りのみ表示</span>
                <input type="checkbox" id="favoriteOnlyToggle" class="rounded text-amber-500 w-4 h-4">
              </label>
            </div>

            <div id="customFiltersContainer" class="space-y-4"></div>
          </div>

          <div class="lg:hidden p-3 border-t border-slate-200 bg-white shrink-0">
            <button type="button" id="applyMobileFilterBtn" class="w-full py-2.5 rounded-xl ${major.badgeBg} text-white text-sm font-bold shadow-xs flex items-center justify-center gap-1.5">
              <i class="fa-solid fa-check"></i>
              <span>この条件で表示（<span id="mobileDrawerResultCount">0</span>件）</span>
            </button>
          </div>
        </aside>

        <main class="flex-1 p-3 sm:p-6 min-w-0">
          <div class="lg:hidden bg-white rounded-xl border border-slate-200 p-2.5 mb-3 shadow-2xs space-y-2">
            <div class="flex items-center gap-2">
              <button type="button" id="openMobileFilterBtn"
                class="flex-1 px-3 py-2 rounded-lg ${major.colorBg} border ${major.colorBorder} ${major.colorText} text-xs font-bold flex items-center justify-center gap-1.5">
                <i class="fa-solid fa-sliders"></i>
                <span>絞り込み条件を開く</span>
                <span id="mobileActiveFilterCount" class="hidden px-1.5 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-bold"></span>
              </button>
              <button type="button" id="mobileQuickFavBtn"
                class="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1 shrink-0">
                <i id="mobileQuickFavIcon" class="fa-regular fa-star text-amber-500"></i>
                <span>お気に入り</span>
              </button>
            </div>
            <div class="relative">
              <i class="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-3 top-1/2 -translate-y-1/2"></i>
              <input type="text" id="mobileQuickSearchInput" placeholder="事業所名・住所・特徴でクイック検索..."
                class="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs" />
            </div>
          </div>

          <div class="bg-white rounded-xl border border-slate-200 p-3 sm:p-3.5 mb-3 sm:mb-4 flex items-center justify-between gap-2">
            <div class="flex items-baseline gap-1.5">
              <span id="resultCount" class="text-xl sm:text-2xl font-bold ${major.colorText} font-mono">0</span>
              <span class="text-xs text-slate-600 font-medium">件 表示中</span>
              <span class="text-xs text-slate-400">/ 全 <span id="totalCount">0</span> 件</span>
            </div>
            <select id="sortSelect" class="bg-slate-50 border border-slate-300 text-xs sm:text-sm rounded-lg px-2.5 py-1.5 font-medium">
              <option value="favorite">お気に入り優先</option>
              <option value="driveTime">車移動時間が短い順</option>
              <option value="updated">更新日が新しい順</option>
              <option value="name">事業所名順</option>
            </select>
          </div>

          <div id="facilityContainer" class="grid grid-cols-1 xl:grid-cols-2 gap-3.5 sm:gap-4"></div>
          <div id="emptyState" class="hidden bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <p class="font-bold text-slate-800 mb-1">該当する「${escapeHtml(sub.name)}」の事業所がありません</p>
            <p class="text-xs text-slate-500 mb-4">絞り込みを解除するか、新規登録ボタンから追加してください。</p>
          </div>
        </main>
      </div>

      <div id="detailModal" class="hidden fixed inset-0 z-40 overflow-y-auto bg-slate-100">
        <div id="detailModalBody"></div>
      </div>

      <!-- 一覧表示項目マスタ設定モーダル -->
      <div id="displayMasterModal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 flex items-center justify-center p-3 sm:p-5">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
            <h2 class="text-base font-bold text-slate-900 flex items-center gap-2">
              <i class="fa-solid fa-table-list text-indigo-600"></i>
              <span>${escapeHtml(sub.name)} 一覧表示項目マスタ</span>
            </h2>
            <button type="button" id="closeDisplayMasterBtn" class="p-1.5 text-slate-400 hover:text-slate-700">
              <i class="fa-solid fa-xmark text-lg"></i>
            </button>
          </div>
          <div class="px-5 py-3 bg-indigo-50/70 border-b border-indigo-100 text-xs text-indigo-900 flex items-center justify-between gap-2 shrink-0">
            <span>一覧カードに表示する項目（チェックON）と表示順（↑↓）を設定します。設定はクラウドで全端末に共有されます。</span>
            <button type="button" id="resetDisplayMasterBtn" class="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 font-bold shrink-0 hover:bg-indigo-100">
              初期状態に戻す
            </button>
          </div>
          <div id="displayMasterList" class="p-4 overflow-y-auto flex-1 space-y-1.5"></div>
          <div class="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end gap-2 shrink-0">
            <button type="button" id="cancelDisplayMasterBtn" class="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm">キャンセル</button>
            <button type="button" id="saveDisplayMasterBtn" class="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold">
              この表示設定を保存する
            </button>
          </div>
        </div>
      </div>

      <div id="serviceCsvModal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 flex items-center justify-center p-3 sm:p-5">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <h2 class="text-base font-bold text-slate-900 flex items-center gap-2">
              <i class="fa-solid fa-file-import text-teal-600"></i>
              <span>${escapeHtml(sub.name)} 全項目CSV取込・上書き修正</span>
            </h2>
            <button type="button" id="closeServiceCsvModalBtn" class="p-1.5 text-slate-400 hover:text-slate-700">
              <i class="fa-solid fa-xmark text-lg"></i>
            </button>
          </div>
          <div class="p-5 space-y-4 text-sm">
            <div class="bg-teal-50 border border-teal-200 rounded-xl p-3 text-xs text-teal-900 space-y-1">
              <p class="font-bold">「${escapeHtml(sub.name)}」の全入力項目（基本項目＋専用項目）を取り込みます</p>
              <p>・「<strong>CSV出力</strong>」で書き出した全項目CSVをExcel等で編集してそのまま再取込できます。</p>
              <p>・複数チェック項目は「<strong>；</strong>（セミコロン）」区切りで複数登録できます（例：<code>土曜営業；日祝営業</code>）。</p>
              <p>・新規行は <strong>ID欄を空白</strong> のままで自動付与、<strong>ID・事業所番号・事業所名</strong>の一致行は上書き修正されます。</p>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">CSVファイルを選択（UTF-8 / Shift-JIS 自動判別）</label>
              <input type="file" id="serviceCsvFileInput" accept=".csv,text/csv"
                class="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-slate-50 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-teal-600 file:text-white file:font-bold" />
            </div>
            <div id="serviceCsvPreviewBox" class="hidden bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1"></div>
            <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" id="cancelServiceCsvModalBtn" class="px-4 py-2 rounded-lg border border-slate-300 text-sm">キャンセル</button>
              <button type="button" id="executeServiceCsvImportBtn" disabled
                class="px-5 py-2 rounded-lg ${major.badgeBg} disabled:bg-slate-300 text-white text-sm font-bold">
                取り込み・上書き修正を実行
              </button>
            </div>
          </div>
        </div>
      </div>

      <div id="formModal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 flex items-center justify-center p-2 sm:p-5">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <h2 id="formModalTitle" class="text-base sm:text-lg font-bold text-slate-900">${escapeHtml(sub.name)} 新規登録</h2>
            <button type="button" id="closeFormBtn" class="p-1.5 text-slate-400 hover:text-slate-700"><i class="fa-solid fa-xmark text-lg"></i></button>
          </div>
          <form id="facilityForm" class="p-5 overflow-y-auto flex-1 space-y-4">
            <input type="hidden" id="formId" />
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div class="sm:col-span-2">
                <label class="block text-xs font-bold text-slate-700 mb-1">事業所名 <span class="text-rose-500">*</span></label>
                <input type="text" id="formName" required class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">運営法人名</label>
                <input type="text" id="formCorp" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">事業所番号</label>
                <input type="text" id="formCode" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">電話番号 1（代表） <span class="text-rose-500">*</span></label>
                <input type="tel" id="formPhone" required placeholder="例：095-800-0000" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">電話番号 2（直通・携帯）</label>
                <input type="tel" id="formPhone2" placeholder="例：090-0000-0000" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">FAX番号</label>
                <input type="tel" id="formFax" placeholder="例：095-800-0001" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">窓口担当者</label>
                <input type="text" id="formContact" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div class="sm:col-span-2">
                <label class="block text-xs font-bold text-slate-700 mb-1">所在地（住所 ※入力すると主担当エリアの地域包括を自動判定します）</label>
                <input type="text" id="formAddress" placeholder="例：長崎市〇〇町1-2-3" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div class="${(hideHoursAndHolidays || useScheduleTable) ? 'sm:col-span-2' : ''}">
                <div class="flex items-center justify-between mb-1">
                  <label class="block text-xs font-bold text-slate-700">主担当エリア（地域包括）</label>
                  <span id="autoAreaBadge" class="hidden text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-100 text-teal-800">住所から自動判定</span>
                </div>
                <select id="formArea" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"></select>
              </div>
              ${(hideHoursAndHolidays || useScheduleTable) ? "" : `
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">営業時間</label>
                  <input type="text" id="formHours" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
                </div>
              `}
              <div class="sm:col-span-2">
                <label class="block text-xs font-bold text-slate-700 mb-1">対応エリア（記述）</label>
                <input type="text" id="formAreaText" placeholder="例：長崎市全域（外海・琴海除く）、長与町・時津町" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div class="sm:col-span-2">
                <label class="block text-xs font-bold text-slate-700 mb-1">ホームページアドレス（URL）</label>
                <input type="url" id="formHomepage" placeholder="https://example.jp/" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono" />
              </div>
              ${useScheduleTable ? renderClinicScheduleFormHtml() : (hideHoursAndHolidays ? "" : `
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">定休日</label>
                  <input type="text" id="formHolidays" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
                </div>
              `)}
            </div>

            <div id="customFormFieldsContainer" class="space-y-4 pt-2 border-t border-slate-200"></div>

            <div class="pt-3 border-t border-slate-200 space-y-2">
              <div class="flex items-center justify-between">
                <label class="block text-xs font-bold text-slate-800">
                  <i class="fa-solid fa-images text-teal-600 mr-1"></i>事業所・設備・外観写真（複数添付可）
                </label>
                <label class="px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                  <i class="fa-solid fa-camera"></i><span>写真を追加する</span>
                  <input type="file" id="formPhotosInput" accept="image/*" multiple class="hidden" />
                </label>
              </div>
              <p class="text-[11px] text-slate-500">カード上部にスライダー表示され、クリックすると全画面で拡大確認できます。</p>
              <div id="draftPhotosPreview" class="grid grid-cols-3 sm:grid-cols-5 gap-2"></div>
            </div>

            <div class="pt-3 border-t border-slate-200 space-y-2">
              <div class="flex items-center justify-between">
                <label class="block text-xs font-bold text-slate-800">
                  <i class="fa-solid fa-file-pdf text-rose-500 mr-1"></i>パンフレット・料金表・資料（PDF / 画像・複数添付可）
                </label>
                <label class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                  <i class="fa-solid fa-paperclip"></i><span>資料を追加する</span>
                  <input type="file" id="formDocsInput" accept="application/pdf,image/*" multiple class="hidden" />
                </label>
              </div>
              <div id="draftDocsPreview" class="space-y-1.5"></div>
            </div>

            <div>
              <label class="block text-xs font-bold text-amber-800 mb-1">ケアマネ共有メモ（空き状況・特記事項）</label>
              <textarea id="formMemo" rows="3" class="w-full px-3 py-2 border border-amber-300 bg-amber-50/40 rounded-lg text-sm"></textarea>
            </div>

            <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" id="cancelFormBtn" class="px-4 py-2 rounded-lg border border-slate-300 text-sm">キャンセル</button>
              <button type="submit" class="px-5 py-2 rounded-lg ${major.badgeBg} text-white text-sm font-bold">保存する</button>
            </div>
          </form>
        </div>
      </div>

      <div id="photoLightbox" class="hidden fixed inset-0 z-[60] bg-black/95 flex flex-col justify-between select-none">
        <div class="px-4 py-3 flex items-center justify-between text-white bg-black/50">
          <div class="flex items-center gap-2 min-w-0">
            <span id="lightboxCounter" class="px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-mono shrink-0">1 / 1</span>
            <h3 id="lightboxTitle" class="text-sm font-bold truncate"></h3>
          </div>
          <button type="button" id="closeLightboxBtn" class="w-9 h-9 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center">
            <i class="fa-solid fa-xmark text-lg"></i>
          </button>
        </div>

        <div class="relative flex-1 flex items-center justify-center p-2 sm:p-6 overflow-hidden">
          <button type="button" id="lightboxPrevBtn" class="absolute left-3 sm:left-6 z-10 w-11 h-11 rounded-full bg-white/20 hover:bg-white/40 text-white flex items-center justify-center backdrop-blur-xs">
            <i class="fa-solid fa-chevron-left text-lg"></i>
          </button>
          <img id="lightboxImg" src="" alt="拡大写真" class="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl" />
          <button type="button" id="lightboxNextBtn" class="absolute right-3 sm:right-6 z-10 w-11 h-11 rounded-full bg-white/20 hover:bg-white/40 text-white flex items-center justify-center backdrop-blur-xs">
            <i class="fa-solid fa-chevron-right text-lg"></i>
          </button>
        </div>

        <div id="lightboxThumbs" class="px-4 py-3 bg-black/60 flex items-center justify-center gap-2 overflow-x-auto"></div>
      </div>

      <div id="toastContainer" class="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none"></div>
    `;

    document.getElementById("syncBtn").onclick = () => syncFromCloud(true);
    document.getElementById("openNewBtn").onclick = () => openFormModal();
    document.getElementById("closeFormBtn").onclick = () => document.getElementById("formModal").classList.add("hidden");
    document.getElementById("cancelFormBtn").onclick = () => document.getElementById("formModal").classList.add("hidden");

    const fillSampleBtn = document.getElementById("fillClinicScheduleSampleBtn");
    if (fillSampleBtn) {
      fillSampleBtn.onclick = () => {
        setClinicScheduleFormValues({
          amTime: "9:00〜12:30",
          amReception: "【受付 12:00まで】",
          amDays: ["◯", "◯", "◯", "◯", "休診", "◯"],
          pmTime: "14:30〜18:00",
          pmReception: "【受付 17:30まで】",
          pmDays: ["◯", "◯", "休診", "◯", "休診", "休診"],
          notes: "水曜（午後）・土曜（午後）・金曜・日曜・祝日休診"
        });
      };
    }
    const clearScheduleBtn = document.getElementById("clearClinicScheduleBtn");
    if (clearScheduleBtn) {
      clearScheduleBtn.onclick = () => setClinicScheduleFormValues(getEmptyClinicSchedule());
    }

    document.getElementById("openDisplayMasterBtn").onclick = openDisplayMasterModal;
    document.getElementById("closeDisplayMasterBtn").onclick = () => document.getElementById("displayMasterModal").classList.add("hidden");
    document.getElementById("cancelDisplayMasterBtn").onclick = () => document.getElementById("displayMasterModal").classList.add("hidden");
    document.getElementById("resetDisplayMasterBtn").onclick = resetDisplayMasterDraft;
    document.getElementById("saveDisplayMasterBtn").onclick = saveDisplayMasterConfig;

    document.getElementById("serviceCsvExportBtn").onclick = exportCurrentServiceCsv;
    document.getElementById("openServiceCsvModalBtn").onclick = () => {
      document.getElementById("serviceCsvModal").classList.remove("hidden");
    };
    document.getElementById("closeServiceCsvModalBtn").onclick = () => {
      document.getElementById("serviceCsvModal").classList.add("hidden");
    };
    document.getElementById("cancelServiceCsvModalBtn").onclick = () => {
      document.getElementById("serviceCsvModal").classList.add("hidden");
    };
    document.getElementById("serviceCsvFileInput").onchange = handleServiceCsvFileChange;
    document.getElementById("executeServiceCsvImportBtn").onclick = executeServiceCsvImport;

    document.getElementById("openMobileFilterBtn").onclick = openMobileFilterDrawer;
    document.getElementById("closeMobileFilterBtn").onclick = closeMobileFilterDrawer;
    document.getElementById("applyMobileFilterBtn").onclick = closeMobileFilterDrawer;
    document.getElementById("mobileFilterBackdrop").onclick = closeMobileFilterDrawer;
    document.getElementById("mobileResetFilterBtn").onclick = resetAllFilters;

    const searchInput = document.getElementById("searchInput");
    const mobileQuickSearchInput = document.getElementById("mobileQuickSearchInput");
    searchInput.oninput = e => {
      filterState.keyword = e.target.value;
      if (mobileQuickSearchInput) mobileQuickSearchInput.value = e.target.value;
      applyFilters();
    };
    mobileQuickSearchInput.oninput = e => {
      filterState.keyword = e.target.value;
      if (searchInput) searchInput.value = e.target.value;
      applyFilters();
    };

    const favToggle = document.getElementById("favoriteOnlyToggle");
    const mobileQuickFavBtn = document.getElementById("mobileQuickFavBtn");
    function syncFavUI() {
      const on = filterState.favoriteOnly;
      if (favToggle) favToggle.checked = on;
      const icon = document.getElementById("mobileQuickFavIcon");
      if (mobileQuickFavBtn) {
        mobileQuickFavBtn.classList.toggle("bg-amber-50", on);
        mobileQuickFavBtn.classList.toggle("border-amber-300", on);
        mobileQuickFavBtn.classList.toggle("text-amber-800", on);
        mobileQuickFavBtn.classList.toggle("bg-slate-50", !on);
        mobileQuickFavBtn.classList.toggle("border-slate-200", !on);
        mobileQuickFavBtn.classList.toggle("text-slate-700", !on);
      }
      if (icon) {
        icon.className = on ? "fa-solid fa-star text-amber-500" : "fa-regular fa-star text-amber-500";
      }
    }
    favToggle.onchange = e => {
      filterState.favoriteOnly = e.target.checked;
      syncFavUI();
      applyFilters();
    };
    mobileQuickFavBtn.onclick = () => {
      filterState.favoriteOnly = !filterState.favoriteOnly;
      syncFavUI();
      applyFilters();
    };

    document.getElementById("sortSelect").onchange = () => applyFilters();
    document.getElementById("resetFilterBtn").onclick = resetAllFilters;
    document.getElementById("facilityForm").onsubmit = saveFacility;

    const addrInput = document.getElementById("formAddress");
    const areaSelect = document.getElementById("formArea");
    const autoBadge = document.getElementById("autoAreaBadge");

    addrInput.addEventListener("input", () => {
      if (isAreaManuallyOverridden) return;
      if (typeof CFG.detectHoukatsuByAddress === "function") {
        const matched = CFG.detectHoukatsuByAddress(addrInput.value);
        if (matched && CFG.AREAS.includes(matched)) {
          areaSelect.value = matched;
          if (autoBadge) {
            autoBadge.textContent = matched === "他" ? "該当なし（他）を自動選択" : "住所から自動判定";
            autoBadge.classList.remove("hidden");
          }
        } else {
          areaSelect.value = "";
          if (autoBadge) autoBadge.classList.add("hidden");
        }
      }
    });

    areaSelect.addEventListener("change", () => {
      isAreaManuallyOverridden = true;
      if (autoBadge) autoBadge.classList.add("hidden");
    });

    document.getElementById("formPhotosInput").onchange = handlePhotoFilesSelect;
    document.getElementById("formDocsInput").onchange = handleDocFilesSelect;

    document.getElementById("closeLightboxBtn").onclick = closePhotoLightbox;
    document.getElementById("lightboxPrevBtn").onclick = () => stepLightbox(-1);
    document.getElementById("lightboxNextBtn").onclick = () => stepLightbox(1);
    document.getElementById("photoLightbox").onclick = e => {
      if (e.target.id === "photoLightbox") closePhotoLightbox();
    };
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        const lb = document.getElementById("photoLightbox");
        if (lb && !lb.classList.contains("hidden")) {
          closePhotoLightbox();
          return;
        }
        const dm = document.getElementById("displayMasterModal");
        if (dm && !dm.classList.contains("hidden")) {
          dm.classList.add("hidden");
          return;
        }
        const fm = document.getElementById("formModal");
        if (fm && !fm.classList.contains("hidden")) {
          fm.classList.add("hidden");
          return;
        }
        if (currentDetailId) {
          closeDetailModal(true);
          return;
        }
        closeMobileFilterDrawer();
        document.getElementById("serviceCsvModal").classList.add("hidden");
        return;
      }
      const lb = document.getElementById("photoLightbox");
      if (!lb || lb.classList.contains("hidden")) return;
      if (e.key === "ArrowLeft") stepLightbox(-1);
      else if (e.key === "ArrowRight") stepLightbox(1);
    });
  }

  function compressImageToDataUrl(file, maxDim = 1280, quality = 0.78) {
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

  async function handlePhotoFilesSelect(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    for (const f of files) {
      try {
        const dataUrl = await compressImageToDataUrl(f, 1280, 0.78);
        draftPhotos.push({ name: f.name, dataUrl });
      } catch (err) {
        console.error("写真読み込みエラー:", err);
      }
    }
    e.target.value = "";
    renderDraftPhotosPreview();
  }

  async function handleDocFilesSelect(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    for (const f of files) {
      try {
        if (f.type.startsWith("image/")) {
          const dataUrl = await compressImageToDataUrl(f, 1600, 0.85);
          draftAttachments.push({ name: f.name, mimeType: "image/jpeg", dataUrl });
        } else {
          if (f.size > 4 * 1024 * 1024) {
            showToast(`「${f.name}」は4MBを超えているため添付できません`);
            continue;
          }
          const dataUrl = await readFileAsDataUrl(f);
          draftAttachments.push({ name: f.name, mimeType: f.type || "application/pdf", dataUrl });
        }
      } catch (err) {
        console.error("資料読み込みエラー:", err);
      }
    }
    e.target.value = "";
    renderDraftDocsPreview();
  }

  function renderDraftPhotosPreview() {
    const box = document.getElementById("draftPhotosPreview");
    if (!box) return;
    if (draftPhotos.length === 0) {
      box.innerHTML = `<div class="col-span-full text-xs text-slate-400 py-2">添付された写真はありません</div>`;
      return;
    }
    box.innerHTML = draftPhotos.map((p, idx) => `
      <div class="relative group aspect-video rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
        <img src="${p.dataUrl}" alt="${escapeHtml(p.name || '写真')}" class="w-full h-full object-cover" />
        <button type="button" onclick="window.__removeDraftPhoto(${idx})"
          class="absolute top-1 right-1 w-6 h-6 rounded-full bg-rose-600 text-white text-xs flex items-center justify-center shadow">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
    `).join("");
  }

  function renderDraftDocsPreview() {
    const box = document.getElementById("draftDocsPreview");
    if (!box) return;
    if (draftAttachments.length === 0) {
      box.innerHTML = `<div class="text-xs text-slate-400 py-1">添付された資料はありません</div>`;
      return;
    }
    box.innerHTML = draftAttachments.map((doc, idx) => {
      const isPdf = (doc.mimeType || "").includes("pdf") || (doc.name || "").toLowerCase().endsWith(".pdf");
      return `
        <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
          <div class="flex items-center gap-2 min-w-0">
            <i class="fa-solid ${isPdf ? 'fa-file-pdf text-rose-500' : 'fa-file-image text-sky-600'} text-sm shrink-0"></i>
            <span class="truncate font-medium text-slate-700">${escapeHtml(doc.name || "添付資料")}</span>
          </div>
          <button type="button" onclick="window.__removeDraftDoc(${idx})" class="text-rose-600 hover:underline shrink-0 font-bold">削除</button>
        </div>
      `;
    }).join("");
  }

  window.__removeDraftPhoto = idx => {
    draftPhotos.splice(idx, 1);
    renderDraftPhotosPreview();
  };
  window.__removeDraftDoc = idx => {
    draftAttachments.splice(idx, 1);
    renderDraftDocsPreview();
  };

  function updateCustomChipUI(groupKey) {
    const selectedList = filterState.customFilters[groupKey] || [];
    const countBadge = document.getElementById(`fcount_${groupKey}`);
    const clearLink = document.getElementById(`fclear_${groupKey}`);
    if (countBadge) {
      countBadge.textContent = selectedList.length > 0 ? `${selectedList.length}件選択中` : "";
      countBadge.classList.toggle("hidden", selectedList.length === 0);
    }
    if (clearLink) {
      clearLink.classList.toggle("hidden", selectedList.length === 0);
    }
    document.querySelectorAll(`.custom-chip[data-fkey="${CSS.escape(groupKey)}"]`).forEach(btn => {
      const sel = selectedList.includes(btn.dataset.fval);
      btn.setAttribute("aria-pressed", sel ? "true" : "false");
      btn.classList.toggle("bg-teal-600", sel);
      btn.classList.toggle("text-white", sel);
      btn.classList.toggle("border-teal-600", sel);
      btn.classList.toggle("shadow-2xs", sel);
      btn.classList.toggle("bg-white", !sel);
      btn.classList.toggle("text-slate-700", !sel);
      const checkIcon = btn.querySelector(".chip-check");
      if (checkIcon) checkIcon.classList.toggle("hidden", !sel);
    });
  }

  function initSidebarFilters(schema) {
    const customContainer = document.getElementById("customFiltersContainer");
    customContainer.innerHTML = (schema.filterGroups || []).map(group => `
      <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
        <div class="flex items-center justify-between gap-1">
          <label class="text-xs font-bold text-slate-800">${escapeHtml(formatSchemaLabel(group.label))}</label>
          <div class="flex items-center gap-1.5 shrink-0">
            <span id="fcount_${escapeHtml(group.key)}" class="hidden px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 text-[10px] font-bold"></span>
            <button type="button" id="fclear_${escapeHtml(group.key)}" data-clear-key="${escapeHtml(group.key)}" class="hidden text-[10px] text-rose-600 hover:underline font-bold">解除</button>
            <span class="text-[10px] text-slate-400">${group.mode === 'AND' ? '複数・すべて一致' : '複数・いずれか一致'}</span>
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${group.options.map(opt => `
            <button type="button" aria-pressed="false" data-fkey="${escapeHtml(group.key)}" data-fval="${escapeHtml(opt)}"
              class="custom-chip px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-teal-50 transition inline-flex items-center gap-1">
              <i class="chip-check hidden fa-solid fa-check text-[10px]"></i>
              <span>${escapeHtml(opt)}</span>
            </button>
          `).join("")}
        </div>
      </div>
    `).join("");

    customContainer.querySelectorAll(".custom-chip").forEach(btn => {
      btn.onclick = () => {
        const k = btn.dataset.fkey;
        const v = btn.dataset.fval;
        if (!filterState.customFilters[k]) filterState.customFilters[k] = [];
        const idx = filterState.customFilters[k].indexOf(v);
        if (idx === -1) filterState.customFilters[k].push(v);
        else filterState.customFilters[k].splice(idx, 1);
        updateCustomChipUI(k);
        applyFilters();
      };
    });

    customContainer.querySelectorAll("[data-clear-key]").forEach(btn => {
      btn.onclick = () => {
        const k = btn.dataset.clearKey;
        filterState.customFilters[k] = [];
        updateCustomChipUI(k);
        applyFilters();
      };
    });

    const areaBox = document.getElementById("mainAreaFilters");
    areaBox.innerHTML = CFG.AREAS.map(a => `
      <button type="button" aria-pressed="false" data-area="${escapeHtml(a)}"
        class="main-area-chip px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 truncate inline-flex items-center justify-center gap-1">
        <i class="area-check hidden fa-solid fa-check text-[10px]"></i>
        <span class="truncate">${escapeHtml(a)}</span>
      </button>
    `).join("");

    areaBox.querySelectorAll(".main-area-chip").forEach(btn => {
      btn.onclick = () => {
        const a = btn.dataset.area;
        const idx = filterState.mainAreas.indexOf(a);
        const sel = idx === -1;
        if (sel) filterState.mainAreas.push(a); else filterState.mainAreas.splice(idx, 1);
        btn.setAttribute("aria-pressed", sel ? "true" : "false");
        btn.classList.toggle("bg-teal-600", sel);
        btn.classList.toggle("text-white", sel);
        btn.classList.toggle("border-teal-600", sel);
        btn.classList.toggle("bg-white", !sel);
        btn.classList.toggle("text-slate-700", !sel);
        const chk = btn.querySelector(".area-check");
        if (chk) chk.classList.toggle("hidden", !sel);
        applyFilters();
      };
    });
  }

  function initFormFields(schema) {
    document.getElementById("formArea").innerHTML =
      `<option value="">未選択（住所から自動判定）</option>` +
      CFG.AREAS.map(a => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join("");

    const container = document.getElementById("customFormFieldsContainer");
    container.innerHTML = (schema.formFields || []).map(field => {
      const displayLabel = formatSchemaLabel(field.label);
      if (field.type === "checkboxes") {
        return `
          <div>
            <label class="block text-xs font-bold text-slate-800 mb-1.5">${escapeHtml(displayLabel)}</label>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              ${field.options.map(opt => `
                <label class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs cursor-pointer">
                  <input type="checkbox" data-custom-field="${escapeHtml(field.key)}" value="${escapeHtml(opt)}">
                  <span>${escapeHtml(opt)}</span>
                </label>
              `).join("")}
            </div>
          </div>
        `;
      }
      if (field.type === "select") {
        return `
          <div>
            <label class="block text-xs font-bold text-slate-800 mb-1">${escapeHtml(displayLabel)}</label>
            <select data-custom-input="${escapeHtml(field.key)}" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white">
              <option value="">選択してください</option>
              ${field.options.map(opt => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`).join("")}
            </select>
          </div>
        `;
      }
      return `
        <div>
          <label class="block text-xs font-bold text-slate-800 mb-1">${escapeHtml(displayLabel)}</label>
          <input type="text" data-custom-input="${escapeHtml(field.key)}" placeholder="${escapeHtml(field.placeholder || '')}" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
        </div>
      `;
    }).join("");
  }

  function applyFilters() {
    const schema = window.PAGE_SCHEMA;
    const baseList = getServiceFacilities();
    const targetCandidates = getFilteredTargetFacilities();

    if (typeof window.updateDriveTargetPreview === "function") {
      window.updateDriveTargetPreview();
    }

    const filtered = targetCandidates.filter(item => {
      if (typeof window.matchDriveTimeFilter === "function" && !window.matchDriveTimeFilter(item)) return false;
      return true;
    });

    const sortBy = document.getElementById("sortSelect").value;
    filtered.sort((a, b) => {
      if (sortBy === "driveTime" && typeof window.getDriveMinutes === "function") {
        const ma = window.getDriveMinutes(a) ?? 9999;
        const mb = window.getDriveMinutes(b) ?? 9999;
        if (ma !== mb) return ma - mb;
      }
      if (sortBy === "favorite" && a.favorite !== b.favorite) return b.favorite ? 1 : -1;
      if (sortBy === "updated") return (b.updatedAt || "").localeCompare(a.updatedAt || "");
      return (a.name || "").localeCompare(b.name || "", "ja");
    });

    document.getElementById("resultCount").textContent = filtered.length;
    document.getElementById("totalCount").textContent = baseList.length;
    const drawerCount = document.getElementById("mobileDrawerResultCount");
    if (drawerCount) drawerCount.textContent = filtered.length;
    updateActiveFilterBadge();

    const container = document.getElementById("facilityContainer");
    const empty = document.getElementById("emptyState");
    if (filtered.length === 0) {
      container.innerHTML = "";
      empty.classList.remove("hidden");
      return;
    }
    empty.classList.add("hidden");
    const displayConfig = getResolvedDisplayConfig(schema);
    container.innerHTML = filtered.map(item => renderCard(item, schema, displayConfig)).join("");
  }

  function normalizePhotos(item) {
    if (!Array.isArray(item.photos)) return [];
    return item.photos.map(p => typeof p === "string" ? { name: "写真", dataUrl: p } : p).filter(p => p && p.dataUrl);
  }

  function normalizeAttachments(item) {
    if (!Array.isArray(item.attachments)) return [];
    return item.attachments.filter(a => a && a.dataUrl);
  }

  function formatTelHref(rawPhone) {
    const cleaned = String(rawPhone || "").replace(/[^0-9+*#]/g, "");
    return cleaned ? `tel:${cleaned}` : "";
  }

  function renderPhoneLink(rawPhone, extraClass = "font-mono text-sm font-bold text-teal-700 hover:underline inline-flex items-center gap-1") {
    const text = String(rawPhone || "").trim();
    if (!text) return `<span class="text-slate-400">-</span>`;
    const href = formatTelHref(text);
    if (!href) return `<strong class="font-mono text-sm text-teal-700">${escapeHtml(text)}</strong>`;
    return `
      <a href="${escapeHtml(href)}" onclick="event.stopPropagation()" title="${escapeHtml(text)} に発信する" class="${extraClass}">
        <i class="fa-solid fa-phone text-[11px] text-teal-600"></i>
        <span>${escapeHtml(text)}</span>
      </a>
    `;
  }

  function renderPhotoSliderHtml(item, photos) {
    if (!photos.length) return "";
    const curIdx = Math.min(cardSlideIndex[item.id] || 0, photos.length - 1);
    cardSlideIndex[item.id] = curIdx;
    const curPhoto = photos[curIdx];

    return `
      <div class="relative w-full h-48 sm:h-56 bg-slate-900 overflow-hidden group select-none" onclick="event.stopPropagation()">
        <img id="slideImg_${item.id}" src="${curPhoto.dataUrl}" alt="${escapeHtml(item.name)}"
          onclick="event.stopPropagation(); window.__openPhotoLightbox('${item.id}')"
          title="クリックして全画面表示"
          class="w-full h-full object-cover cursor-zoom-in transition duration-200 group-hover:scale-[1.02]" />

        <button type="button" onclick="event.stopPropagation(); window.__openPhotoLightbox('${item.id}')"
          class="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/60 hover:bg-black/80 text-white text-[11px] font-medium flex items-center gap-1 backdrop-blur-xs">
          <i class="fa-solid fa-expand"></i><span>拡大</span>
        </button>

        <span id="slideCounter_${item.id}" class="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-black/60 text-white text-[11px] font-mono backdrop-blur-xs">
          ${curIdx + 1} / ${photos.length}
        </span>

        ${photos.length > 1 ? `
          <button type="button" onclick="event.stopPropagation(); window.__slidePhoto('${item.id}', -1)"
            class="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center shadow">
            <i class="fa-solid fa-chevron-left text-xs"></i>
          </button>
          <button type="button" onclick="event.stopPropagation(); window.__slidePhoto('${item.id}', 1)"
            class="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center shadow">
            <i class="fa-solid fa-chevron-right text-xs"></i>
          </button>
          <div id="slideDots_${item.id}" class="absolute bottom-2 inset-x-0 flex items-center justify-center gap-1.5">
            ${photos.map((_, idx) => `
              <button type="button" onclick="event.stopPropagation(); window.__jumpSlidePhoto('${item.id}', ${idx})"
                class="w-2 h-2 rounded-full transition ${idx === curIdx ? 'bg-white scale-125' : 'bg-white/45 hover:bg-white/80'}"></button>
            `).join("")}
          </div>
        ` : ""}
      </div>
    `;
  }

  function updateCardSliderDom(facId) {
    const item = allFacilities.find(f => f.id === facId);
    if (!item) return;
    const photos = normalizePhotos(item);
    if (!photos.length) return;
    const idx = cardSlideIndex[facId] || 0;
    const imgEl = document.getElementById(`slideImg_${facId}`);
    const cntEl = document.getElementById(`slideCounter_${facId}`);
    const dotsEl = document.getElementById(`slideDots_${facId}`);
    if (imgEl) imgEl.src = photos[idx].dataUrl;
    if (cntEl) cntEl.textContent = `${idx + 1} / ${photos.length}`;
    if (dotsEl) {
      dotsEl.innerHTML = photos.map((_, i) => `
        <button type="button" onclick="event.stopPropagation(); window.__jumpSlidePhoto('${facId}', ${i})"
          class="w-2 h-2 rounded-full transition ${i === idx ? 'bg-white scale-125' : 'bg-white/45 hover:bg-white/80'}"></button>
      `).join("");
    }
  }

  window.__slidePhoto = (facId, delta) => {
    const item = allFacilities.find(f => f.id === facId);
    if (!item) return;
    const photos = normalizePhotos(item);
    if (photos.length <= 1) return;
    const cur = cardSlideIndex[facId] || 0;
    cardSlideIndex[facId] = (cur + delta + photos.length) % photos.length;
    updateCardSliderDom(facId);
  };

  window.__jumpSlidePhoto = (facId, idx) => {
    cardSlideIndex[facId] = idx;
    updateCardSliderDom(facId);
  };

  window.__openPhotoLightbox = (facId, startIndex = null) => {
    const item = allFacilities.find(f => f.id === facId);
    if (!item) return;
    const photos = normalizePhotos(item);
    if (!photos.length) return;
    const idx = startIndex !== null
      ? Math.max(0, Math.min(startIndex, photos.length - 1))
      : Math.min(cardSlideIndex[facId] || 0, photos.length - 1);
    lightboxState = {
      photos,
      index: idx,
      title: item.name || "写真表示"
    };
    renderLightbox();
    document.getElementById("photoLightbox").classList.remove("hidden");
  };

  function closePhotoLightbox() {
    document.getElementById("photoLightbox").classList.add("hidden");
  }

  function stepLightbox(delta) {
    const len = lightboxState.photos.length;
    if (len <= 1) return;
    lightboxState.index = (lightboxState.index + delta + len) % len;
    renderLightbox();
  }

  window.__jumpLightbox = idx => {
    lightboxState.index = idx;
    renderLightbox();
  };

  function renderLightbox() {
    const { photos, index, title } = lightboxState;
    if (!photos.length) return;
    document.getElementById("lightboxTitle").textContent = title;
    document.getElementById("lightboxCounter").textContent = `${index + 1} / ${photos.length}`;
    document.getElementById("lightboxImg").src = photos[index].dataUrl;

    const prevBtn = document.getElementById("lightboxPrevBtn");
    const nextBtn = document.getElementById("lightboxNextBtn");
    prevBtn.classList.toggle("hidden", photos.length <= 1);
    nextBtn.classList.toggle("hidden", photos.length <= 1);

    document.getElementById("lightboxThumbs").innerHTML = photos.map((p, i) => `
      <button type="button" onclick="window.__jumpLightbox(${i})"
        class="w-14 h-10 rounded overflow-hidden border-2 shrink-0 transition ${i === index ? 'border-teal-400 scale-105' : 'border-transparent opacity-55 hover:opacity-90'}">
        <img src="${p.dataUrl}" class="w-full h-full object-cover" />
      </button>
    `).join("");
  }

  window.__openAttachment = (facId, attIdx) => {
    const item = allFacilities.find(f => f.id === facId);
    if (!item) return;
    const attachments = normalizeAttachments(item);
    const doc = attachments[attIdx];
    if (!doc) return;

    try {
      const parts = doc.dataUrl.split(",");
      const mime = (parts[0].match(/:(.*?);/) || [])[1] || doc.mimeType || "application/pdf";
      const binary = atob(parts[1]);
      const arr = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i);
      const blob = new Blob([arr], { type: mime });
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, "_blank", "noopener");
    } catch (e) {
      const a = document.createElement("a");
      a.href = doc.dataUrl;
      a.download = doc.name || "attachment";
      a.click();
    }
  };

  function sanitizeUrl(url) {
    const u = String(url || "").trim();
    if (!u) return "";
    if (/^https?:\/\//i.test(u)) return u;
    return "https://" + u;
  }

  function buildGoogleMapsUrl(address, name) {
    const q = [address, name].filter(Boolean).join(" ").trim();
    if (!q) return "";
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  }

  window.__openFacDetail = id => {
    renderDetailModal(id, true);
  };

  function closeDetailModal(updateHash = true) {
    currentDetailId = null;
    const modal = document.getElementById("detailModal");
    if (modal) modal.classList.add("hidden");
    document.body.classList.remove("overflow-hidden");
    if (updateHash && window.location.hash.startsWith("#detail=")) {
      history.pushState("", document.title, window.location.pathname + window.location.search);
    }
  }
  window.__closeFacDetail = () => closeDetailModal(true);

  function renderDetailModal(facId, updateHash = true) {
    const item = allFacilities.find(f => f.id === facId);
    if (!item) return;

    currentDetailId = facId;
    if (updateHash) {
      const nextHash = `#detail=${encodeURIComponent(facId)}`;
      if (window.location.hash !== nextHash) {
        history.pushState(null, "", nextHash);
      }
    }

    const schema = window.PAGE_SCHEMA;
    const resolved = CFG.resolveService(schema.serviceId);
    const major = resolved.major;
    const sub = resolved.sub;
    const hideHoursAndHolidays = isFacilityMajorCategory(schema.serviceId);
    const useScheduleTable = usesClinicScheduleTable(schema.serviceId);
    const customData = item.customData || {};
    const normArea = normalizeItemArea(item);
    const photos = normalizePhotos(item);
    const attachments = normalizeAttachments(item);
    const hpUrl = sanitizeUrl(item.homepage);
    const mapUrl = buildGoogleMapsUrl(item.address, item.name);
    const driveBadgeHtml = typeof window.renderDriveTimeBadge === "function"
      ? window.renderDriveTimeBadge(item)
      : "";

    const scheduleTableHtml = useScheduleTable ? renderClinicScheduleTableHtml(item.clinicSchedule, false) : "";

    const customRowsHtml = (schema.formFields || []).map(f => {
      const displayLabel = formatSchemaLabel(f.label);
      const val = customData[f.key];
      let contentHtml = `<span class="text-slate-400">未登録</span>`;

      if (Array.isArray(val) && val.length > 0) {
        const expanded = expandLegacyWeekendValues(val);
        contentHtml = `
          <div class="flex flex-wrap gap-1.5">
            ${expanded.map(v => `<span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200">${escapeHtml(v)}</span>`).join("")}
          </div>
        `;
      } else if (typeof val === "string" && val.trim() !== "") {
        contentHtml = `<div class="text-sm font-medium text-slate-800 whitespace-pre-line">${escapeHtml(val)}</div>`;
      }

      return `
        <div class="py-3 border-b border-slate-100 last:border-b-0 grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-4 items-start">
          <div class="text-xs font-bold text-slate-600">${escapeHtml(displayLabel)}</div>
          <div class="sm:col-span-2">${contentHtml}</div>
        </div>
      `;
    }).join("");

    const body = document.getElementById("detailModalBody");
    body.innerHTML = `
      <div class="sticky top-0 z-10 bg-white border-b border-slate-200 shadow-2xs">
        <div class="max-w-5xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <button type="button" onclick="window.__closeFacDetail()"
            class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold flex items-center gap-1.5 shrink-0">
            <i class="fa-solid fa-arrow-left"></i><span>一覧に戻る</span>
          </button>

          <div class="flex items-center gap-2 shrink-0">
            <button type="button" onclick="window.__toggleFav('${item.id}')"
              class="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-amber-50 text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <i class="${item.favorite ? 'fa-solid fa-star text-amber-400' : 'fa-regular fa-star text-slate-400'}"></i>
              <span>${item.favorite ? 'お気に入り済' : 'お気に入り'}</span>
            </button>
            <button type="button" onclick="window.__editFac('${item.id}')"
              class="px-3.5 py-2 rounded-xl ${major.badgeBg} hover:opacity-90 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-2xs">
              <i class="fa-solid fa-pen-to-square"></i><span>編集する</span>
            </button>
            <button type="button" onclick="window.__deleteFac('${item.id}')"
              class="px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold">
              削除
            </button>
          </div>
        </div>
      </div>

      <div class="max-w-5xl mx-auto p-3 sm:p-6 space-y-5 pb-16">
        <div class="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div class="h-2 w-full ${sub.bar}"></div>
          <div class="p-4 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2.5 py-1 rounded-lg text-xs font-bold border ${sub.badge}">${escapeHtml(sub.name)}</span>
              ${normArea ? `<span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700">担当包括: ${escapeHtml(normArea)}</span>` : ""}
              ${driveBadgeHtml}
              <span class="text-xs text-slate-400 ml-auto">最終更新: ${escapeHtml(item.updatedAt || "-")}</span>
            </div>

            <div>
              <h2 class="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">${escapeHtml(item.name)}</h2>
              <div class="text-xs sm:text-sm text-slate-500 mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                ${item.corp ? `<span>運営法人: <strong class="text-slate-700">${escapeHtml(item.corp)}</strong></span>` : ""}
                ${item.code ? `<span>事業所番号: <strong class="font-mono text-slate-700">${escapeHtml(item.code)}</strong></span>` : ""}
              </div>
            </div>

            <div class="flex flex-wrap gap-2.5 pt-1">
              ${item.phone ? `
                <a href="${escapeHtml(formatTelHref(item.phone))}"
                  class="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-2xs">
                  <i class="fa-solid fa-phone"></i>
                  <span>電話1: <span class="font-mono">${escapeHtml(item.phone)}</span></span>
                </a>
              ` : ""}
              ${item.phone2 ? `
                <a href="${escapeHtml(formatTelHref(item.phone2))}"
                  class="px-4 py-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 text-xs sm:text-sm font-bold inline-flex items-center gap-2">
                  <i class="fa-solid fa-mobile-screen-button"></i>
                  <span>電話2: <span class="font-mono">${escapeHtml(item.phone2)}</span></span>
                </a>
              ` : ""}
              ${hpUrl ? `
                <a href="${escapeHtml(hpUrl)}" target="_blank" rel="noopener noreferrer"
                  class="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-2xs">
                  <i class="fa-solid fa-globe"></i>
                  <span>ホームページを開く</span>
                  <i class="fa-solid fa-arrow-up-right-from-square text-[11px]"></i>
                </a>
              ` : ""}
              ${mapUrl ? `
                <a href="${escapeHtml(mapUrl)}" target="_blank" rel="noopener noreferrer"
                  class="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs sm:text-sm font-bold inline-flex items-center gap-2">
                  <i class="fa-solid fa-map-location-dot text-rose-500"></i>
                  <span>Googleマップ</span>
                </a>
              ` : ""}
            </div>
          </div>
        </div>

        ${useScheduleTable ? `
          <div class="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-3">
            <h3 class="text-sm sm:text-base font-bold text-slate-900 border-b border-slate-200 pb-2.5 flex items-center gap-2">
              <i class="fa-solid fa-calendar-days text-fuchsia-700"></i>
              <span>診療時間・休診日</span>
            </h3>
            ${scheduleTableHtml || `<p class="text-xs text-slate-400">診療時間表は未登録です（「編集する」から入力できます）</p>`}
          </div>
        ` : ""}

        ${item.memo ? `
          <div class="bg-amber-50 border border-amber-300 rounded-2xl p-4 sm:p-5 space-y-1.5">
            <div class="text-xs font-bold text-amber-900 flex items-center gap-1.5">
              <i class="fa-solid fa-note-sticky text-amber-600"></i>
              <span>ケアマネ共有メモ（空き状況・特記事項）</span>
            </div>
            <div class="text-sm text-slate-800 whitespace-pre-line leading-relaxed">${escapeHtml(item.memo)}</div>
          </div>
        ` : ""}

        <div class="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <h3 class="text-sm sm:text-base font-bold text-slate-900 border-b border-slate-200 pb-2.5 mb-2 flex items-center gap-2">
            <i class="fa-solid fa-address-card ${major.colorText}"></i>
            <span>基本情報・連絡先</span>
          </h3>
          <div class="divide-y divide-slate-100 text-sm">
            <div class="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1">
              <span class="text-xs font-bold text-slate-500">電話番号 1（代表）</span>
              <span class="sm:col-span-2">${renderPhoneLink(item.phone, "font-mono text-base font-bold text-teal-700 hover:underline inline-flex items-center gap-1.5")}</span>
            </div>
            ${item.phone2 ? `
              <div class="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1">
                <span class="text-xs font-bold text-slate-500">電話番号 2（直通・携帯）</span>
                <span class="sm:col-span-2">${renderPhoneLink(item.phone2, "font-mono text-base font-bold text-teal-700 hover:underline inline-flex items-center gap-1.5")}</span>
              </div>
            ` : ""}
            <div class="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1">
              <span class="text-xs font-bold text-slate-500">FAX番号</span>
              <span class="sm:col-span-2 font-mono text-slate-800">${escapeHtml(item.fax || "-")}</span>
            </div>
            <div class="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1">
              <span class="text-xs font-bold text-slate-500">窓口担当者</span>
              <span class="sm:col-span-2 text-slate-800">${escapeHtml(item.contact || "未設定")}</span>
            </div>
            <div class="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1">
              <span class="text-xs font-bold text-slate-500">所在地</span>
              <span class="sm:col-span-2 text-slate-800 flex flex-wrap items-center gap-2">
                <span>${escapeHtml(item.address || "住所未登録")}</span>
                ${mapUrl ? `<a href="${escapeHtml(mapUrl)}" target="_blank" rel="noopener noreferrer" class="text-xs text-sky-700 hover:underline font-bold">地図で見る <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i></a>` : ""}
              </span>
            </div>
            <div class="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1">
              <span class="text-xs font-bold text-slate-500">主担当エリア（地域包括）</span>
              <span class="sm:col-span-2 text-slate-800">${escapeHtml(normArea || "未設定")}</span>
            </div>
            ${item.areaText ? `
              <div class="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1">
                <span class="text-xs font-bold text-slate-500">対応エリア（記述）</span>
                <span class="sm:col-span-2 text-slate-800">${escapeHtml(item.areaText)}</span>
              </div>
            ` : ""}
            ${hpUrl ? `
              <div class="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1">
                <span class="text-xs font-bold text-slate-500">ホームページ</span>
                <span class="sm:col-span-2 break-all">
                  <a href="${escapeHtml(hpUrl)}" target="_blank" rel="noopener noreferrer" class="text-sky-700 hover:underline font-mono text-xs sm:text-sm inline-flex items-center gap-1">
                    <span>${escapeHtml(item.homepage)}</span>
                    <i class="fa-solid fa-arrow-up-right-from-square text-[11px]"></i>
                  </a>
                </span>
              </div>
            ` : ""}
            ${(!hideHoursAndHolidays && !useScheduleTable) ? `
              <div class="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1">
                <span class="text-xs font-bold text-slate-500">営業時間</span>
                <span class="sm:col-span-2 text-slate-800">${escapeHtml(item.hours || "-")}</span>
              </div>
              <div class="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1">
                <span class="text-xs font-bold text-slate-500">定休日</span>
                <span class="sm:col-span-2 text-slate-800">${escapeHtml(item.holidays || "-")}</span>
              </div>
            ` : ""}
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6">
          <h3 class="text-sm sm:text-base font-bold text-slate-900 border-b border-slate-200 pb-2.5 mb-1 flex items-center gap-2">
            <i class="fa-solid ${sub.icon} ${major.colorText}"></i>
            <span>${escapeHtml(sub.name)} 詳細条件・設備・料金</span>
          </h3>
          <div>${customRowsHtml}</div>
        </div>

        ${attachments.length ? `
          <div class="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-3">
            <h3 class="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <i class="fa-solid fa-paperclip text-rose-500"></i>
              <span>パンフレット・料金表・添付資料（${attachments.length}件）</span>
            </h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${attachments.map((doc, idx) => {
                const isPdf = (doc.mimeType || "").includes("pdf") || (doc.name || "").toLowerCase().endsWith(".pdf");
                return `
                  <button type="button" onclick="window.__openAttachment('${item.id}', ${idx})"
                    class="p-3 rounded-xl bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-400 text-left flex items-center justify-between gap-2 transition">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <i class="fa-solid ${isPdf ? 'fa-file-pdf text-rose-500' : 'fa-file-image text-sky-600'} text-lg shrink-0"></i>
                      <span class="text-xs sm:text-sm font-bold text-slate-800 truncate">${escapeHtml(doc.name || "添付資料")}</span>
                    </div>
                    <span class="text-xs font-bold text-teal-700 shrink-0">開く <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i></span>
                  </button>
                `;
              }).join("")}
            </div>
          </div>
        ` : ""}

        ${photos.length ? `
          <div class="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-3">
            <h3 class="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <i class="fa-solid fa-images text-teal-600"></i>
              <span>事業所・設備写真ギャラリー（${photos.length}枚・タップで全画面拡大）</span>
            </h3>
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              ${photos.map((p, idx) => `
                <button type="button" onclick="window.__openPhotoLightbox('${item.id}', ${idx})"
                  class="group relative aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                  <img src="${p.dataUrl}" alt="${escapeHtml(p.name || '写真')}" class="w-full h-full object-cover group-hover:scale-105 transition duration-200" />
                  <span class="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded bg-black/65 text-white text-[10px] font-mono">${idx + 1}</span>
                </button>
              `).join("")}
            </div>
          </div>
        ` : ""}
      </div>
    `;

    const modal = document.getElementById("detailModal");
    modal.scrollTop = 0;
    modal.classList.remove("hidden");
    document.body.classList.add("overflow-hidden");
  }

  function renderCard(item, schema, displayConfig) {
    const resolved = CFG.resolveService(schema.serviceId);
    const customData = item.customData || {};
    const visibleSet = new Set(displayConfig.filter(d => d.visible).map(d => d.id));
    const useScheduleTable = usesClinicScheduleTable(schema.serviceId);

    // 1. 基本情報グリッドの動的構築（設定順・表示ONのみ）
    const baseCells = [];
    displayConfig.forEach(cfgItem => {
      if (!cfgItem.visible || !cfgItem.id.startsWith("base:")) return;
      switch (cfgItem.id) {
        case "base:phone":
          baseCells.push(`<div>TEL1: ${renderPhoneLink(item.phone)}</div>`);
          break;
        case "base:phone2":
          if (item.phone2) baseCells.push(`<div>TEL2: ${renderPhoneLink(item.phone2)}</div>`);
          break;
        case "base:fax":
          baseCells.push(`<div>FAX: <strong class="font-mono text-sm text-slate-700">${escapeHtml(item.fax || "-")}</strong></div>`);
          break;
        case "base:contact":
          baseCells.push(`<div class="text-slate-600">窓口: ${escapeHtml(item.contact || "未設定")}</div>`);
          break;
        case "base:address":
          baseCells.push(`<div class="sm:col-span-2 text-slate-600 truncate"><i class="fa-solid fa-location-dot text-slate-400 mr-1"></i>${escapeHtml(item.address || "住所未登録")}</div>`);
          break;
        case "base:areaText":
          if (item.areaText) baseCells.push(`<div class="sm:col-span-2 text-slate-600">対応エリア: ${escapeHtml(item.areaText)}</div>`);
          break;
        case "base:hours":
          if (item.hours) baseCells.push(`<div class="sm:col-span-2 text-slate-600">営業: ${escapeHtml(item.hours)}</div>`);
          break;
        case "base:holidays":
          if (item.holidays) baseCells.push(`<div class="sm:col-span-2 text-slate-600">定休日: ${escapeHtml(item.holidays)}</div>`);
          break;
      }
    });

    // 2. サービス専用項目バッジの動的構築（設定順・表示ONのみ）
    const fieldMap = {};
    (schema.formFields || []).forEach(f => { fieldMap[f.key] = f; });

    const badges = [];
    displayConfig.forEach(cfgItem => {
      if (!cfgItem.visible || !cfgItem.id.startsWith("custom:")) return;
      const f = fieldMap[cfgItem.fieldKey];
      if (!f) return;
      const val = customData[f.key];
      if (Array.isArray(val)) {
        expandLegacyWeekendValues(val).forEach(v => badges.push(v));
      } else if (val) {
        const rawBadgeLabel = f.shortLabel || f.label;
        const badgeLabel = f.key === "vacancy" ? "空室（※情報更新日時点）" : formatSchemaLabel(rawBadgeLabel);
        badges.push(`${badgeLabel}: ${val}`);
      }
    });

    const driveBadgeHtml = typeof window.renderDriveTimeBadge === "function"
      ? window.renderDriveTimeBadge(item)
      : "";

    const normArea = normalizeItemArea(item);
    const photos = normalizePhotos(item);
    const attachments = normalizeAttachments(item);
    const hpUrl = sanitizeUrl(item.homepage);

    const showCorpCode = visibleSet.has("base:corp_code") && (item.corp || item.code);
    const showClinicSchedule = useScheduleTable && visibleSet.has("base:clinicSchedule") && hasClinicScheduleData(item.clinicSchedule);
    const showAttachments = visibleSet.has("base:attachments") && attachments.length > 0;
    const showMemo = visibleSet.has("base:memo") && Boolean(item.memo);

    return `
      <article onclick="window.__openFacDetail('${item.id}')" role="button" tabindex="0"
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.__openFacDetail('${item.id}');}"
        class="bg-white rounded-2xl border border-slate-200 hover:border-teal-500 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden cursor-pointer group/card">
        <div>
          <div class="h-1.5 w-full ${resolved.sub.bar}"></div>
          ${renderPhotoSliderHtml(item, photos)}
          <div class="p-4 sm:p-5">
            <div class="flex items-start justify-between gap-2 mb-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="px-2.5 py-0.5 rounded-md text-xs font-bold border ${resolved.sub.badge}">${escapeHtml(resolved.sub.name)}</span>
                ${normArea ? `<span class="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">包括: ${escapeHtml(normArea)}</span>` : ""}
                ${driveBadgeHtml}
              </div>
              <button type="button" onclick="event.stopPropagation(); window.__toggleFav('${item.id}')" class="text-lg p-1 -m-1" title="お気に入り切替">
                <i class="${item.favorite ? 'fa-solid fa-star text-amber-400' : 'fa-regular fa-star text-slate-300 hover:text-amber-400'}"></i>
              </button>
            </div>
            <div class="flex items-start justify-between gap-2 ${showCorpCode ? 'mb-0.5' : 'mb-3'}">
              <h3 class="text-base sm:text-lg font-bold text-slate-900 group-hover/card:text-teal-700 transition">${escapeHtml(item.name)}</h3>
              ${hpUrl ? `
                <a href="${escapeHtml(hpUrl)}" target="_blank" rel="noopener noreferrer"
                  onclick="event.stopPropagation()"
                  class="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold inline-flex items-center gap-1 shrink-0">
                  <i class="fa-solid fa-globe"></i><span>HP</span>
                </a>
              ` : ""}
            </div>
            ${showCorpCode ? `<div class="text-xs text-slate-500 mb-3">${escapeHtml(item.corp || "")} ${item.code ? `<span class="font-mono ml-2">${escapeHtml(item.code)}</span>` : ""}</div>` : ""}

            ${baseCells.length ? `
              <div class="bg-slate-50 rounded-xl p-2.5 border border-slate-200/80 mb-3 text-xs grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                ${baseCells.join("")}
              </div>
            ` : ""}

            ${showClinicSchedule ? `
              <div class="mb-3" onclick="event.stopPropagation()">
                ${renderClinicScheduleTableHtml(item.clinicSchedule, true)}
              </div>
            ` : ""}

            ${badges.length ? `<div class="flex flex-wrap gap-1 mb-3">${badges.map(b => `<span class="px-2 py-0.5 rounded text-[11px] font-medium bg-teal-50 text-teal-800 border border-teal-200">${escapeHtml(b)}</span>`).join("")}</div>` : ""}

            ${showAttachments ? `
              <div class="mb-3 flex flex-wrap gap-1.5">
                ${attachments.map((doc, idx) => {
                  const isPdf = (doc.mimeType || "").includes("pdf") || (doc.name || "").toLowerCase().endsWith(".pdf");
                  return `
                    <button type="button" onclick="event.stopPropagation(); window.__openAttachment('${item.id}', ${idx})"
                      class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 max-w-full">
                      <i class="fa-solid ${isPdf ? 'fa-file-pdf text-rose-500' : 'fa-file-image text-sky-600'}"></i>
                      <span class="truncate max-w-[180px]">${escapeHtml(doc.name || "資料")}</span>
                    </button>
                  `;
                }).join("")}
              </div>
            ` : ""}

            ${showMemo ? `<div class="bg-amber-50/80 border border-amber-200 rounded-lg px-3 py-2 text-xs text-slate-700">${escapeHtml(item.memo)}</div>` : ""}
          </div>
        </div>
        <div class="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <span class="text-[11px] text-slate-400">更新: ${escapeHtml(item.updatedAt || "-")}</span>
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold text-teal-700 group-hover/card:underline inline-flex items-center gap-1 mr-1">
              <span>詳細</span><i class="fa-solid fa-chevron-right text-[10px]"></i>
            </span>
            <button type="button" onclick="event.stopPropagation(); window.__deleteFac('${item.id}')" class="px-2.5 py-1 rounded text-xs text-rose-600 hover:bg-rose-50">削除</button>
            <button type="button" onclick="event.stopPropagation(); window.__editFac('${item.id}')" class="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:border-teal-500">編集する</button>
          </div>
        </div>
      </article>
    `;
  }

  function openFormModal(editId = null) {
    const schema = window.PAGE_SCHEMA;
    const useScheduleTable = usesClinicScheduleTable(schema.serviceId);
    document.getElementById("facilityForm").reset();
    document.getElementById("formId").value = editId || "";
    draftPhotos = [];
    draftAttachments = [];
    isAreaManuallyOverridden = false;

    const autoBadge = document.getElementById("autoAreaBadge");
    if (autoBadge) autoBadge.classList.add("hidden");

    const hoursEl = document.getElementById("formHours");
    const holidaysEl = document.getElementById("formHolidays");

    if (editId) {
      const item = allFacilities.find(f => f.id === editId);
      if (!item) return;
      document.getElementById("formModalTitle").textContent = `${CFG.resolveService(schema.serviceId).sub.name} 編集`;
      document.getElementById("formName").value = item.name || "";
      document.getElementById("formCorp").value = item.corp || "";
      document.getElementById("formCode").value = item.code || "";
      document.getElementById("formPhone").value = item.phone || "";
      document.getElementById("formPhone2").value = item.phone2 || "";
      document.getElementById("formFax").value = item.fax || "";
      document.getElementById("formContact").value = item.contact || "";
      document.getElementById("formAddress").value = item.address || "";

      const normArea = normalizeItemArea(item);
      if (normArea) {
        document.getElementById("formArea").value = normArea;
        isAreaManuallyOverridden = true;
      } else if (item.address && typeof CFG.detectHoukatsuByAddress === "function") {
        const matched = CFG.detectHoukatsuByAddress(item.address);
        if (matched && CFG.AREAS.includes(matched)) {
          document.getElementById("formArea").value = matched;
          if (autoBadge) {
            autoBadge.textContent = matched === "他" ? "該当なし（他）を自動選択" : "住所から自動判定";
            autoBadge.classList.remove("hidden");
          }
        }
      }

      document.getElementById("formAreaText").value = item.areaText || (Array.isArray(item.areas) && item.areas.length > 1 ? item.areas.join("、") : "");
      document.getElementById("formHomepage").value = item.homepage || "";
      if (hoursEl) hoursEl.value = item.hours || "";
      if (holidaysEl) holidaysEl.value = item.holidays || "";
      if (useScheduleTable) {
        setClinicScheduleFormValues(item.clinicSchedule);
      }
      document.getElementById("formMemo").value = item.memo || "";

      draftPhotos = normalizePhotos(item).map(p => ({ ...p }));
      draftAttachments = normalizeAttachments(item).map(a => ({ ...a }));

      const customData = item.customData || {};
      (schema.formFields || []).forEach(field => {
        if (field.type === "checkboxes") {
          const rawVals = Array.isArray(customData[field.key]) ? customData[field.key] : (customData[field.key] ? [customData[field.key]] : []);
          const vals = expandLegacyWeekendValues(rawVals);
          document.querySelectorAll(`input[data-custom-field="${field.key}"]`).forEach(c => c.checked = vals.includes(c.value));
        } else {
          const el = document.querySelector(`[data-custom-input="${field.key}"]`);
          if (el) el.value = customData[field.key] || "";
        }
      });
    } else {
      document.getElementById("formModalTitle").textContent = `${CFG.resolveService(schema.serviceId).sub.name} 新規登録`;
      document.getElementById("formArea").value = "";
      if (useScheduleTable) {
        setClinicScheduleFormValues(getEmptyClinicSchedule());
      }
    }

    renderDraftPhotosPreview();
    renderDraftDocsPreview();
    document.getElementById("formModal").classList.remove("hidden");
  }

  async function saveFacility(e) {
    e.preventDefault();
    const schema = window.PAGE_SCHEMA;
    const hideHoursAndHolidays = isFacilityMajorCategory(schema.serviceId);
    const useScheduleTable = usesClinicScheduleTable(schema.serviceId);
    const id = document.getElementById("formId").value;
    const addrVal = document.getElementById("formAddress").value.trim();
    let mainArea = document.getElementById("formArea").value;

    if (!mainArea && addrVal && typeof CFG.detectHoukatsuByAddress === "function") {
      mainArea = CFG.detectHoukatsuByAddress(addrVal) || "他";
    }

    const areaText = document.getElementById("formAreaText").value.trim();
    const hoursEl = document.getElementById("formHours");
    const holidaysEl = document.getElementById("formHolidays");

    const customData = {};
    (schema.formFields || []).forEach(field => {
      if (field.type === "checkboxes") {
        customData[field.key] = Array.from(document.querySelectorAll(`input[data-custom-field="${field.key}"]:checked`)).map(c => c.value);
      } else {
        const el = document.querySelector(`[data-custom-input="${field.key}"]`);
        customData[field.key] = el ? el.value.trim() : "";
      }
    });

    const clinicScheduleData = useScheduleTable ? readClinicScheduleFormValues() : undefined;

    const record = {
      id: id || generateAutoId(0),
      serviceType: schema.serviceId,
      name: document.getElementById("formName").value.trim(),
      corp: document.getElementById("formCorp").value.trim(),
      code: document.getElementById("formCode").value.trim(),
      phone: document.getElementById("formPhone").value.trim(),
      phone2: document.getElementById("formPhone2").value.trim(),
      fax: document.getElementById("formFax").value.trim(),
      contact: document.getElementById("formContact").value.trim(),
      area: mainArea,
      areas: mainArea ? [mainArea] : [],
      areaText: areaText,
      homepage: document.getElementById("formHomepage").value.trim(),
      address: addrVal,
      hours: (hideHoursAndHolidays || useScheduleTable) ? "" : (hoursEl ? hoursEl.value.trim() : ""),
      holidays: (hideHoursAndHolidays || useScheduleTable) ? "" : (holidaysEl ? holidaysEl.value.trim() : ""),
      ...(useScheduleTable ? { clinicSchedule: clinicScheduleData } : {}),
      memo: document.getElementById("formMemo").value.trim(),
      photos: draftPhotos,
      attachments: draftAttachments,
      customData,
      favorite: false,
      updatedAt: new Date().toISOString().split("T")[0]
    };

    if (id) {
      const idx = allFacilities.findIndex(f => f.id === id);
      if (idx !== -1) {
        record.favorite = allFacilities[idx].favorite;
        allFacilities[idx] = { ...allFacilities[idx], ...record };
      }
    } else {
      allFacilities.unshift(record);
    }

    cardSlideIndex[record.id] = 0;
    document.getElementById("formModal").classList.add("hidden");
    applyFilters();
    if (currentDetailId === record.id) {
      renderDetailModal(record.id, false);
    }
    await saveToCloud();
    showToast("保存しました");
  }

  function resetAllFilters() {
    filterState = { keyword: "", favoriteOnly: false, mainAreas: [], customFilters: {} };
    document.getElementById("searchInput").value = "";
    const mobileQuickSearchInput = document.getElementById("mobileQuickSearchInput");
    if (mobileQuickSearchInput) mobileQuickSearchInput.value = "";
    document.getElementById("favoriteOnlyToggle").checked = false;
    const mobileQuickFavBtn = document.getElementById("mobileQuickFavBtn");
    const mobileQuickFavIcon = document.getElementById("mobileQuickFavIcon");
    if (mobileQuickFavBtn) {
      mobileQuickFavBtn.classList.remove("bg-amber-50", "border-amber-300", "text-amber-800");
      mobileQuickFavBtn.classList.add("bg-slate-50", "border-slate-200", "text-slate-700");
    }
    if (mobileQuickFavIcon) mobileQuickFavIcon.className = "fa-regular fa-star text-amber-500";

    (window.PAGE_SCHEMA.filterGroups || []).forEach(g => updateCustomChipUI(g.key));
    document.querySelectorAll(".main-area-chip").forEach(b => {
      b.setAttribute("aria-pressed", "false");
      b.classList.remove("bg-teal-600", "text-white", "border-teal-600");
      b.classList.add("bg-white", "text-slate-700");
      const chk = b.querySelector(".area-check");
      if (chk) chk.classList.add("hidden");
    });
    if (typeof window.resetDriveTimeFilter === "function") window.resetDriveTimeFilter();
    applyFilters();
  }

  window.__toggleFav = async id => {
    const f = allFacilities.find(x => x.id === id);
    if (!f) return;
    f.favorite = !f.favorite;
    applyFilters();
    if (currentDetailId === id) {
      renderDetailModal(id, false);
    }
    await saveToCloud();
  };
  window.__editFac = id => openFormModal(id);
  window.__deleteFac = async id => {
    if (!confirm("この事業所を削除しますか？")) return;
    allFacilities = allFacilities.filter(x => x.id !== id);
    if (currentDetailId === id) {
      closeDetailModal(true);
    }
    applyFilters();
    await saveToCloud();
    showToast("削除しました");
  };

  function showToast(msg) {
    const el = document.createElement("div");
    el.className = "bg-teal-800 text-white px-4 py-3 rounded-xl shadow-lg text-xs sm:text-sm font-medium";
    el.textContent = msg;
    document.getElementById("toastContainer").appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function escapeHtml(s) {
    return s == null ? "" : String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
})();
