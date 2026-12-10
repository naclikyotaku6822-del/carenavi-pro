// =========================================================================
// ケアナビ Pro サービス種別専用ページ共通エンジン (service_engine.js)
// ※ Google Drive URL保存方式 ＋ 全サービスID正規化（医療院・短期入所・介護タクシー・事例）
//    ＋ 訪問看護・訪問リハ在宅系バケット自動統合 ＋ 一覧表示項目マスタ完全版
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

  function getCanonicalServiceId(rawId) {
    const raw = String(rawId || "").trim();
    if (!raw) return "";
    if (typeof CFG.normalizeServiceId === "function") {
      return CFG.normalizeServiceId(raw);
    }
    const resolved = CFG.resolveService(raw);
    return (resolved && resolved.sub && resolved.sub.id) ? resolved.sub.id : raw;
  }

  function getCurrentBucket() {
    const schema = window.PAGE_SCHEMA || {};
    const canonical = getCanonicalServiceId(schema.serviceId);
    if (typeof CFG.getBucketByServiceId === "function") {
      return CFG.getBucketByServiceId(canonical);
    }
    const resolved = CFG.resolveService(canonical);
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
    const canonical = getCanonicalServiceId(item.serviceType);
    if (typeof CFG.getBucketByServiceId === "function") {
      return CFG.getBucketByServiceId(canonical);
    }
    const resolved = CFG.resolveService(canonical);
    return (resolved && resolved.major && resolved.major.id) ? resolved.major.id : "sonota";
  }

  function migrateFacilitiesList(list) {
    if (!Array.isArray(list)) return { list: [], changed: false };
    let changed = false;
    const out = list.map(item => {
      if (!item || typeof item !== "object") return item;
      const rawType = String(item.serviceType || "").trim();
      const canonical = getCanonicalServiceId(rawType);
      if (canonical && canonical !== rawType) {
        changed = true;
        return { ...item, serviceType: canonical };
      }
      return item;
    });
    return { list: out, changed };
  }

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

  function formatSchemaLabel(label) {
    const s = String(label || "");
    if (!s.includes("空室状況") || s.includes("情報更新日時点")) return s;
    return s.replace("空室状況", "空室状況（※情報更新日時点）");
  }

  // =========================================================================
  // Google Drive へアップロードして URL を取得する共通関数
  // =========================================================================
  async function uploadDataUrlToDrive(dataUrl, fileName, mimeType) {
    const src = String(dataUrl || "");
    if (!src.startsWith("data:")) return src;
    if (!CFG.GAS_API_URL) return src;

    const res = await fetch(CFG.GAS_API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "upload_file",
        bucket: getCurrentBucket(),
        fileName: fileName || `upload_${Date.now()}`,
        mimeType: mimeType || "",
        dataUrl: src
      })
    });
    const result = await res.json();
    if (result.status === "ok" && result.url) {
      return result.url;
    }
    throw new Error(result.message || "Google Driveへのアップロードに失敗しました");
  }

  // =========================================================================
  // サービス別「一覧表示項目マスタ」定義・取得・編集ロジック
  // =========================================================================
  function getAvailableDisplayCatalog(schema) {
    const hideHoursAndHolidays = isFacilityMajorCategory(schema.serviceId);
    const baseItems = [
      { id: "base:corp_code", label: "運営法人名・事業所番号", group: "基本", defaultVisible: true },
      { id: "base:phone", label: "電話番号 1（代表）", group: "基本", defaultVisible: true },
      { id: "base:phone2", label: "電話番号 2（直通・携帯）", group: "基本", defaultVisible: true },
      { id: "base:fax", label: "FAX番号", group: "基本", defaultVisible: true },
      { id: "base:contact", label: "窓口担当者", group: "基本", defaultVisible: true },
      { id: "base:address", label: "所在地（住所）", group: "基本", defaultVisible: true },
      { id: "base:areaText", label: "対応エリア（記述）", group: "基本", defaultVisible: true },
      ...(hideHoursAndHolidays ? [] : [
        { id: "base:hours", label: "営業時間", group: "基本", defaultVisible: true },
        { id: "base:holidays", label: "定休日", group: "基本", defaultVisible: false }
      ]),
      { id: "base:attachments", label: "パンフレット・添付資料ボタン", group: "基本", defaultVisible: true },
      { id: "base:memo", label: "ケアマネ共有メモ", group: "基本", defaultVisible: true }
    ];

    const customItems = [];
    (schema.formFields || []).forEach(f => {
      const parentShort = f.shortLabel || formatSchemaLabel(f.label);
      if (f.type === "checkboxes" && Array.isArray(f.options) && f.options.length > 0) {
        f.options.forEach(opt => {
          customItems.push({
            id: `option:${f.key}:${opt}`,
            fieldKey: f.key,
            optionValue: opt,
            parentLabel: parentShort,
            label: opt,
            group: "選択肢",
            defaultVisible: true
          });
        });
      } else {
        customItems.push({
          id: `custom:${f.key}`,
          fieldKey: f.key,
          label: formatSchemaLabel(f.label),
          shortLabel: f.shortLabel || f.label,
          fieldType: f.type,
          group: "専用",
          defaultVisible: true
        });
      }
    });

    return [...baseItems, ...customItems];
  }

  function getResolvedDisplayConfig(schema) {
    const catalog = getAvailableDisplayCatalog(schema);
    const canonicalId = getCanonicalServiceId(schema.serviceId);
    const savedMap = (bucketMasters && bucketMasters.listDisplayConfig) || {};
    const savedList = Array.isArray(savedMap[canonicalId])
      ? savedMap[canonicalId]
      : (Array.isArray(savedMap[schema.serviceId]) ? savedMap[schema.serviceId] : null);

    if (!savedList || savedList.length === 0) {
      return catalog.map(c => ({ ...c, visible: c.defaultVisible }));
    }

    const catalogById = {};
    catalog.forEach(c => { catalogById[c.id] = c; });

    const expandedSaved = [];
    savedList.forEach(entry => {
      const id = typeof entry === "string" ? entry : entry.id;
      const visible = typeof entry === "string" ? true : Boolean(entry.visible);
      if (id && id.startsWith("custom:") && !catalogById[id]) {
        const fKey = id.slice("custom:".length);
        catalog.forEach(c => {
          if (c.id.startsWith(`option:${fKey}:`)) {
            expandedSaved.push({ id: c.id, visible });
          }
        });
      } else {
        expandedSaved.push({ id, visible });
      }
    });

    const ordered = [];
    const seen = new Set();

    expandedSaved.forEach(entry => {
      if (catalogById[entry.id] && !seen.has(entry.id)) {
        seen.add(entry.id);
        ordered.push({ ...catalogById[entry.id], visible: entry.visible });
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
      const isOption = item.id.startsWith("option:");
      let badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 bg-teal-50 text-teal-700 border border-teal-200">専用</span>`;
      if (isBase) {
        badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 bg-slate-100 text-slate-600">基本</span>`;
      } else if (isOption) {
        badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 bg-amber-50 text-amber-800 border border-amber-200">選択</span>`;
      }

      return `
        <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${item.visible ? 'bg-white border-slate-200' : 'bg-slate-50/80 border-slate-200/70 opacity-65'}">
          <label class="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer select-none">
            <input type="checkbox" ${item.visible ? "checked" : ""}
              onchange="window.__toggleDisplayMasterItem(${idx}, this.checked)"
              class="w-4 h-4 rounded text-indigo-600 shrink-0" />
            ${badgeHtml}
            <div class="min-w-0 flex-1">
              <div class="text-xs sm:text-sm font-bold text-slate-800 truncate">${escapeHtml(item.label)}</div>
              ${isOption && item.parentLabel ? `<div class="text-[10px] text-slate-400 truncate">${escapeHtml(item.parentLabel)}</div>` : ""}
            </div>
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
    draftDisplayItems = getAvailableDisplayCatalog(schema).map(c => ({
      ...c,
      visible: c.defaultVisible
    }));
    renderDisplayMasterList();
    showToast("初期設定に戻しました（「保存する」で確定します）");
  }

  async function saveDisplayMasterConfig() {
    const schema = window.PAGE_SCHEMA;
    const canonicalId = getCanonicalServiceId(schema.serviceId);
    if (!bucketMasters || typeof bucketMasters !== "object") {
      bucketMasters = {};
    }
    if (!bucketMasters.listDisplayConfig || typeof bucketMasters.listDisplayConfig !== "object") {
      bucketMasters.listDisplayConfig = {};
    }

    bucketMasters.listDisplayConfig[canonicalId] = draftDisplayItems.map(item => ({
      id: item.id,
      visible: Boolean(item.visible)
    }));

    try {
      localStorage.setItem(getCurrentMastersStorageKey(), JSON.stringify(bucketMasters));
    } catch (e) {}

    document.getElementById("displayMasterModal").classList.add("hidden");
    applyFilters();
    await saveMastersToCloud();
    showToast(`「${CFG.resolveService(canonicalId).sub.name}」の一覧表示項目を保存しました`);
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
    const targetCanonical = getCanonicalServiceId(schema.serviceId);
    return allFacilities.filter(f => {
      if (!f) return false;
      const rawType = String(f.serviceType || "").trim();
      if (rawType === schema.serviceId) return true;
      const itemCanonical = getCanonicalServiceId(rawType);
      if (itemCanonical && itemCanonical === targetCanonical) return true;
      const resolved = CFG.resolveService(rawType);
      return resolved && resolved.sub && resolved.sub.id === targetCanonical;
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
        const blob = [item.name, item.corp, item.phone, item.phone2, item.fax, item.address, normArea, item.areaText, item.homepage, item.contact, item.memo, JSON.stringify(customData)].join(" ").toLowerCase();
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
        let list = Array.isArray(data.facilities) ? data.facilities : [];

        // 訪問看護・訪問リハなど、以前 iryo_byoin バケットに保存されていたデータがある場合の自動統合救出
        if (bucket === "kyotaku") {
          const hasKangoOrRehab = list.some(x => {
            const c = getCanonicalServiceId(x && x.serviceType);
            return c === "houmon_kango" || c === "houmon_rehab";
          });
          if (!hasKangoOrRehab) {
            try {
              const iryoRes = await fetch(`${CFG.GAS_API_URL}?bucket=iryo_byoin&t=${Date.now()}`, { cache: "no-store" });
              const iryoData = await iryoRes.json();
              if (Array.isArray(iryoData.facilities)) {
                const movedItems = iryoData.facilities.filter(x => {
                  const c = getCanonicalServiceId(x && x.serviceType);
                  return c === "houmon_kango" || c === "houmon_rehab";
                });
                if (movedItems.length > 0) {
                  movedItems.forEach(m => {
                    if (!list.some(existing => existing.id === m.id)) {
                      list.push(m);
                    }
                  });
                }
              }
            } catch (e) {}
          }
        }

        const migrated = migrateFacilitiesList(list);
        allFacilities = migrated.list.filter(x => resolveBucketForItem(x) === bucket);
        try {
          localStorage.setItem(bucketKey, JSON.stringify(allFacilities));
        } catch (storageErr) {
          console.warn("localStorage容量上限のためキャッシュ保存をスキップしました", storageErr);
        }
        if (migrated.changed || list.length !== (Array.isArray(data.facilities) ? data.facilities.length : 0)) {
          await saveToCloud();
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
      ...(isFacility ? [] : ["営業時間", "定休日"]),
      ...customFields.map(f => getCustomFieldCsvHeader(f)),
      "お気に入り",
      "メモ",
      "更新日"
    ];

    const lines = [baseHeaders.map(toCsvCell).join(",")];

    list.forEach(item => {
      const customData = item.customData || {};
      const customCells = customFields.map(f => formatCustomFieldForCsv(customData, f));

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
        ...(isFacility ? [] : [item.hours || "", item.holidays || ""]),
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

    const targetCanonical = getCanonicalServiceId(serviceId);
    const normCode = normalizeMatchKey(code);
    const normName = normalizeMatchKey(name);

    if (normCode) {
      const byCode = allFacilities.findIndex(f => {
        const sameService = getCanonicalServiceId(f.serviceType) === targetCanonical;
        return sameService && normalizeMatchKey(f.code) === normCode;
      });
      if (byCode !== -1) return byCode;
    }

    if (normName) {
      const byName = allFacilities.findIndex(f => {
        const sameService = getCanonicalServiceId(f.serviceType) === targetCanonical;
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
    const serviceId = getCanonicalServiceId(window.PAGE_SCHEMA.serviceId);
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
    const serviceId = getCanonicalServiceId(schema.serviceId);
    const customFields = Array.isArray(schema.formFields) ? schema.formFields : [];
    const isFacility = isFacilityMajorCategory(serviceId);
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
      const hours = isFacility ? "" : pickColumn(obj, ["営業時間", "営業日・時間", "対応時間帯", "hours"]);
      const holidays = isFacility ? "" : pickColumn(obj, ["定休日", "休業日", "休日", "holidays"]);
      const memo = pickColumn(obj, ["メモ", "備考", "特記事項", "共有メモ", "memo"]);
      const favRaw = pickColumn(obj, ["お気に入り", "favorite", "fav"]);

      let mainArea = CFG.normalizeAreaName(rawArea);
      if (!mainArea && address && typeof CFG.detectHoukatsuByAddress === "function") {
        mainArea = CFG.detectHoukatsuByAddress(address) || "他";
      }

      const existingIdx = findExistingFacilityIndex(serviceId, rawId, code, name);
      const prev = existingIdx !== -1 ? allFacilities[existingIdx] : null;
      const nextCustomData = { ...(prev && prev.customData ? prev.customData : {}) };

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
          hours: isFacility ? "" : (hours !== "" ? hours : (prev.hours || "")),
          holidays: isFacility ? "" : (holidays !== "" ? holidays : (prev.holidays || "")),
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

  function renderPageShell(schema) {
    const resolved = CFG.resolveService(schema.serviceId);
    const major = resolved.major;
    const sub = resolved.sub;
    const hideHoursAndHolidays = isFacilityMajorCategory(schema.serviceId);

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
            <button type="button" id="openDisplayMasterBtn" class="px-2.5 py-1.5 sm:py-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold flex items-center gap-1" title="一覧カードに表示する項目・チェックボックス選択肢・並び順を設定">
              <i class="fa-solid fa-table-list text-indigo-600"></i>
              <span>表示項目</span>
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
          <div class="px-5 py-3 bg-indigo-50/70 border-b border-indigo-100 text-xs text-indigo-900 space-y-2 shrink-0">
            <div class="flex items-center justify-between gap-2">
              <span>基本項目・専用項目・チェックボックスの各選択肢ごとに、一覧カードへの表示ON/OFFと並び順（↑↓）を調整できます。</span>
              <button type="button" id="resetDisplayMasterBtn" class="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 font-bold shrink-0 hover:bg-indigo-100">
                初期状態に戻す
              </button>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span class="text-[11px] font-bold text-indigo-800 mr-1">一括切替:</span>
              <button type="button" onclick="window.__bulkToggleDisplayMaster('all_on')" class="px-2 py-0.5 rounded bg-white border border-indigo-200 text-[11px] font-bold text-slate-700 hover:bg-indigo-100">すべてON</button>
              <button type="button" onclick="window.__bulkToggleDisplayMaster('options_on')" class="px-2 py-0.5 rounded bg-amber-100/80 border border-amber-300 text-[11px] font-bold text-amber-900 hover:bg-amber-200">選択肢すべてON</button>
              <button type="button" onclick="window.__bulkToggleDisplayMaster('options_off')" class="px-2 py-0.5 rounded bg-white border border-slate-300 text-[11px] font-bold text-slate-600 hover:bg-slate-100">選択肢すべてOFF</button>
            </div>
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
              <div class="${hideHoursAndHolidays ? 'sm:col-span-2' : ''}">
                <div class="flex items-center justify-between mb-1">
                  <label class="block text-xs font-bold text-slate-700">主担当エリア（地域包括）</label>
                  <span id="autoAreaBadge" class="hidden text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-100 text-teal-800">住所から自動判定</span>
                </div>
                <select id="formArea" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"></select>
              </div>
              ${hideHoursAndHolidays ? "" : `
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
              ${hideHoursAndHolidays ? "" : `
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">定休日</label>
                  <input type="text" id="formHolidays" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
                </div>
              `}
            </div>

            <div id="customFormFieldsContainer" class="space-y-4 pt-2 border-t border-slate-200"></div>

            <div class="pt-3 border-t border-slate-200 space-y-2">
              <div class="flex items-center justify-between">
                <label class="block text-xs font-bold text-slate-800">
                  <i class="fa-solid fa-images text-teal-600 mr-1"></i>事業所・設備・外観写真（Google Driveに自動保存・URL管理）
                </label>
                <label id="photoUploadLabel" class="px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                  <i class="fa-solid fa-camera"></i><span>写真を追加する</span>
                  <input type="file" id="formPhotosInput" accept="image/*" multiple class="hidden" />
                </label>
              </div>
              <p class="text-[11px] text-slate-500">選択すると自動的にGoogle Driveへアップロードされ、URL形式で軽量保存されます。</p>
              <div id="draftPhotosPreview" class="grid grid-cols-3 sm:grid-cols-5 gap-2"></div>
            </div>

            <div class="pt-3 border-t border-slate-200 space-y-2">
              <div class="flex items-center justify-between">
                <label class="block text-xs font-bold text-slate-800">
                  <i class="fa-solid fa-file-pdf text-rose-500 mr-1"></i>パンフレット・料金表・資料（PDF / 画像・最大25MB・URL管理）
                </label>
                <label id="docUploadLabel" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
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
              <button type="submit" id="submitFormBtn" class="px-5 py-2 rounded-lg ${major.badgeBg} text-white text-sm font-bold">保存する</button>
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
    const submitBtn = document.getElementById("submitFormBtn");
    if (submitBtn) submitBtn.disabled = true;
    showToast(`Google Driveへ写真をアップロード中... (${files.length}枚)`);

    try {
      for (const f of files) {
        try {
          const compressedDataUrl = await compressImageToDataUrl(f, 1600, 0.82);
          const driveUrl = await uploadDataUrlToDrive(compressedDataUrl, f.name, "image/jpeg");
          draftPhotos.push({ name: f.name, url: driveUrl, dataUrl: driveUrl });
          renderDraftPhotosPreview();
        } catch (err) {
          console.error("写真アップロードエラー:", err);
          showToast(`「${f.name}」のアップロードに失敗しました`);
        }
      }
      showToast("写真のURL保存が完了しました");
    } finally {
      e.target.value = "";
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  async function handleDocFilesSelect(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const submitBtn = document.getElementById("submitFormBtn");
    if (submitBtn) submitBtn.disabled = true;
    showToast(`Google Driveへ資料をアップロード中... (${files.length}件)`);

    try {
      for (const f of files) {
        try {
          if (f.size > 25 * 1024 * 1024) {
            showToast(`「${f.name}」は25MBを超えているため添付できません`);
            continue;
          }
          let rawDataUrl;
          let mime = f.type || "application/pdf";
          if (f.type.startsWith("image/")) {
            rawDataUrl = await compressImageToDataUrl(f, 1800, 0.85);
            mime = "image/jpeg";
          } else {
            rawDataUrl = await readFileAsDataUrl(f);
          }
          const driveUrl = await uploadDataUrlToDrive(rawDataUrl, f.name, mime);
          draftAttachments.push({ name: f.name, mimeType: mime, url: driveUrl, dataUrl: driveUrl });
          renderDraftDocsPreview();
        } catch (err) {
          console.error("資料アップロードエラー:", err);
          showToast(`「${f.name}」のアップロードに失敗しました`);
        }
      }
      showToast("資料のURL保存が完了しました");
    } finally {
      e.target.value = "";
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  function renderDraftPhotosPreview() {
    const box = document.getElementById("draftPhotosPreview");
    if (!box) return;
    if (draftPhotos.length === 0) {
      box.innerHTML = `<div class="col-span-full text-xs text-slate-400 py-2">添付された写真はありません</div>`;
      return;
    }
    box.innerHTML = draftPhotos.map((p, idx) => {
      const src = p.url || p.dataUrl;
      return `
        <div class="relative group aspect-video rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
          <img src="${src}" alt="${escapeHtml(p.name || '写真')}" class="w-full h-full object-cover" />
          <span class="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9px] font-mono">
            ${String(src).startsWith("data:") ? "未変換" : "URL"}
          </span>
          <button type="button" onclick="window.__removeDraftPhoto(${idx})"
            class="absolute top-1 right-1 w-6 h-6 rounded-full bg-rose-600 text-white text-xs flex items-center justify-center shadow">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      `;
    }).join("");
  }

  function renderDraftDocsPreview() {
    const box = document.getElementById("draftDocsPreview");
    if (!box) return;
    if (draftAttachments.length === 0) {
      box.innerHTML = `<div class="text-xs text-slate-400 py-1">添付された資料はありません</div>`;
      return;
    }
    box.innerHTML = draftAttachments.map((doc, idx) => {
      const src = doc.url || doc.dataUrl || "";
      const isPdf = (doc.mimeType || "").includes("pdf") || (doc.name || "").toLowerCase().endsWith(".pdf");
      return `
        <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
          <div class="flex items-center gap-2 min-w-0">
            <i class="fa-solid ${isPdf ? 'fa-file-pdf text-rose-500' : 'fa-file-image text-sky-600'} text-sm shrink-0"></i>
            <span class="truncate font-medium text-slate-700">${escapeHtml(doc.name || "添付資料")}</span>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-mono shrink-0 ${src.startsWith("data:") ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}">
              ${src.startsWith("data:") ? "保存時URL化" : "URL済"}
            </span>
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
    return item.photos
      .map(p => {
        if (typeof p === "string") return { name: "写真", url: p, dataUrl: p };
        const src = p && (p.url || p.dataUrl);
        return src ? { name: p.name || "写真", url: src, dataUrl: src } : null;
      })
      .filter(Boolean);
  }

  function normalizeAttachments(item) {
    if (!Array.isArray(item.attachments)) return [];
    return item.attachments
      .map(a => {
        const src = a && (a.url || a.dataUrl);
        return src ? { name: a.name || "添付資料", mimeType: a.mimeType || "", url: src, dataUrl: src } : null;
      })
      .filter(Boolean);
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
    const curSrc = curPhoto.url || curPhoto.dataUrl;

    return `
      <div class="relative w-full h-48 sm:h-56 bg-slate-900 overflow-hidden group select-none" onclick="event.stopPropagation()">
        <img id="slideImg_${item.id}" src="${curSrc}" alt="${escapeHtml(item.name)}"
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
    if (imgEl) imgEl.src = photos[idx].url || photos[idx].dataUrl;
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
    document.getElementById("lightboxImg").src = photos[index].url || photos[index].dataUrl;

    const prevBtn = document.getElementById("lightboxPrevBtn");
    const nextBtn = document.getElementById("lightboxNextBtn");
    prevBtn.classList.toggle("hidden", photos.length <= 1);
    nextBtn.classList.toggle("hidden", photos.length <= 1);

    document.getElementById("lightboxThumbs").innerHTML = photos.map((p, i) => `
      <button type="button" onclick="window.__jumpLightbox(${i})"
        class="w-14 h-10 rounded overflow-hidden border-2 shrink-0 transition ${i === index ? 'border-teal-400 scale-105' : 'border-transparent opacity-55 hover:opacity-90'}">
        <img src="${p.url || p.dataUrl}" class="w-full h-full object-cover" />
      </button>
    `).join("");
  }

  window.__openAttachment = (facId, attIdx) => {
    const item = allFacilities.find(f => f.id === facId);
    if (!item) return;
    const attachments = normalizeAttachments(item);
    const doc = attachments[attIdx];
    if (!doc) return;
    const src = doc.url || doc.dataUrl;
    if (!src) return;

    if (!src.startsWith("data:")) {
      window.open(src, "_blank", "noopener,noreferrer");
      return;
    }

    try {
      const parts = src.split(",");
      const mime = (parts[0].match(/:(.*?);/) || [])[1] || doc.mimeType || "application/pdf";
      const binary = atob(parts[1]);
      const arr = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i);
      const blob = new Blob([arr], { type: mime });
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, "_blank", "noopener");
    } catch (e) {
      const a = document.createElement("a");
      a.href = src;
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
    const customData = item.customData || {};
    const normArea = normalizeItemArea(item);
    const photos = normalizePhotos(item);
    const attachments = normalizeAttachments(item);
    const hpUrl = sanitizeUrl(item.homepage);
    const mapUrl = buildGoogleMapsUrl(item.address, item.name);
    const driveBadgeHtml = typeof window.renderDriveTimeBadge === "function"
      ? window.renderDriveTimeBadge(item)
      : "";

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
            ${!hideHoursAndHolidays ? `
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
                  <img src="${p.url || p.dataUrl}" alt="${escapeHtml(p.name || '写真')}" class="w-full h-full object-cover group-hover:scale-105 transition duration-200" />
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

    const fieldMap = {};
    (schema.formFields || []).forEach(f => { fieldMap[f.key] = f; });

    const expandedCheckboxCache = {};
    const getExpandedValuesForField = fKey => {
      if (!Object.prototype.hasOwnProperty.call(expandedCheckboxCache, fKey)) {
        const raw = customData[fKey];
        const arr = Array.isArray(raw) ? raw : (raw ? [raw] : []);
        expandedCheckboxCache[fKey] = expandLegacyWeekendValues(arr);
      }
      return expandedCheckboxCache[fKey];
    };

    const badges = [];
    displayConfig.forEach(cfgItem => {
      if (!cfgItem.visible) return;
      if (cfgItem.id.startsWith("option:")) {
        const vals = getExpandedValuesForField(cfgItem.fieldKey);
        if (vals.includes(cfgItem.optionValue)) {
          badges.push(cfgItem.optionValue);
        }
      } else if (cfgItem.id.startsWith("custom:")) {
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
    const canonicalId = getCanonicalServiceId(schema.serviceId);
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
      document.getElementById("formModalTitle").textContent = `${CFG.resolveService(canonicalId).sub.name} 編集`;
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
      document.getElementById("formModalTitle").textContent = `${CFG.resolveService(canonicalId).sub.name} 新規登録`;
      document.getElementById("formArea").value = "";
    }

    renderDraftPhotosPreview();
    renderDraftDocsPreview();
    document.getElementById("formModal").classList.remove("hidden");
  }

  async function saveFacility(e) {
    e.preventDefault();
    const schema = window.PAGE_SCHEMA;
    const canonicalId = getCanonicalServiceId(schema.serviceId);
    const hideHoursAndHolidays = isFacilityMajorCategory(canonicalId);
    const id = document.getElementById("formId").value;
    const addrVal = document.getElementById("formAddress").value.trim();
    let mainArea = document.getElementById("formArea").value;
    const submitBtn = document.getElementById("submitFormBtn");

    if (submitBtn) submitBtn.disabled = true;

    try {
      for (let i = 0; i < draftPhotos.length; i++) {
        const src = draftPhotos[i].url || draftPhotos[i].dataUrl || "";
        if (src.startsWith("data:")) {
          const url = await uploadDataUrlToDrive(src, draftPhotos[i].name || `photo_${i + 1}.jpg`, "image/jpeg");
          draftPhotos[i] = { name: draftPhotos[i].name || "写真", url, dataUrl: url };
        }
      }
      for (let i = 0; i < draftAttachments.length; i++) {
        const src = draftAttachments[i].url || draftAttachments[i].dataUrl || "";
        if (src.startsWith("data:")) {
          const url = await uploadDataUrlToDrive(src, draftAttachments[i].name || `doc_${i + 1}.pdf`, draftAttachments[i].mimeType || "application/pdf");
          draftAttachments[i] = { name: draftAttachments[i].name || "添付資料", mimeType: draftAttachments[i].mimeType || "", url, dataUrl: url };
        }
      }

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

      const record = {
        id: id || generateAutoId(0),
        serviceType: canonicalId,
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
        hours: hideHoursAndHolidays ? "" : (hoursEl ? hoursEl.value.trim() : ""),
        holidays: hideHoursAndHolidays ? "" : (holidaysEl ? holidaysEl.value.trim() : ""),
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
    } catch (err) {
      console.error("保存エラー:", err);
      showToast("保存中にエラーが発生しました");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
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
