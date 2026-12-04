// =========================================================================
// ケアナビ Pro 共通ページエンジン (service_engine.js)
// ・絞り込み / 移動時間フィルタ / 新規・編集モーダル / スライダー写真表示
// ・CSV出力・取込 / GASクラウド同期 / 旧 clinic_pharmacy 自動移行対応
// =========================================================================
(function () {
  const CFG = window.CARENAVI_CONFIG;
  const SCHEMA = window.PAGE_SCHEMA;
  if (!CFG || !SCHEMA) {
    console.error("CARENAVI_CONFIG または PAGE_SCHEMA が未定義です。");
    return;
  }

  let allFacilities = [];
  let activeFilters = {};
  let searchKeyword = "";
  let selectedArea = "";
  let driveFilterMinutes = 0; // 0=指定なし, 15, 30
  let editingId = null;
  let modalPhotos = []; // Base64 or URL array
  let detailPhotoIndex = 0;
  let syncStatus = { state: "idle", message: "ローカル読込済" };

  // -----------------------------------------------------------------------
  // データ正規化・ストレージ・クラウド同期
  // -----------------------------------------------------------------------
  function normalizeAllRecords(records) {
    if (!Array.isArray(records)) return [];
    let migratedCount = 0;
    const normalized = records.map(r => {
      const wasLegacy = r && r.serviceType === "clinic_pharmacy";
      const out = CFG.normalizeFacilityRecord({ ...r });
      if (wasLegacy) migratedCount++;
      return out;
    });
    return { normalized, migratedCount };
  }

  function loadLocalFacilities() {
    try {
      const raw = localStorage.getItem(CFG.STORAGE_KEY) || localStorage.getItem(CFG.LEGACY_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      const { normalized, migratedCount } = normalizeAllRecords(parsed);
      allFacilities = normalized;
      if (migratedCount > 0) {
        saveLocalOnly();
      }
    } catch (e) {
      console.error("ローカルデータ読込エラー:", e);
      allFacilities = [];
    }
  }

  function saveLocalOnly() {
    try {
      localStorage.setItem(CFG.STORAGE_KEY, JSON.stringify(allFacilities));
    } catch (e) {
      console.error("ローカル保存エラー:", e);
    }
  }

  async function syncFromCloud() {
    if (!CFG.GAS_API_URL || CFG.GAS_API_URL.includes("placeholder")) return;
    syncStatus = { state: "syncing", message: "クラウド同期中..." };
    updateSyncBadge();
    try {
      const res = await fetch(CFG.GAS_API_URL + "?action=load&t=" + Date.now());
      const data = await res.json();
      if (data && Array.isArray(data.records)) {
        const { normalized, migratedCount } = normalizeAllRecords(data.records);
        allFacilities = normalized;
        saveLocalOnly();
        if (migratedCount > 0) {
          await pushToCloud();
        }
        syncStatus = { state: "synced", message: `クラウド同期済（全${allFacilities.length}件）` }; renderApp(); } } catch (e) { console.warn("クラウド読込スキップ（ローカルデータを使用）:", e); syncStatus = { state: "local", message: `ローカル保存中（全${allFacilities.length}件）` };
      updateSyncBadge();
    }
  }

  async function pushToCloud() {
    saveLocalOnly();
    if (!CFG.GAS_API_URL || CFG.GAS_API_URL.includes("placeholder")) {
      syncStatus = { state: "local", message: `ローカル保存済（全${allFacilities.length}件）` }; updateSyncBadge(); return; } syncStatus = { state: "syncing", message: "クラウド保存中..." }; updateSyncBadge(); try { await fetch(CFG.GAS_API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "saveAll", records: allFacilities }) }); syncStatus = { state: "synced", message: `クラウド保存完了（全${allFacilities.length}件）` };
    } catch (e) {
      console.error("クラウド保存エラー:", e);
      syncStatus = { state: "error", message: "クラウド保存失敗（ローカル保持）" };
    }
    updateSyncBadge();
  }

  function updateSyncBadge() {
    const el = document.getElementById("syncStatusBadge");
    if (!el) return;
    const colorMap = {
      idle: "bg-slate-100 text-slate-600 border-slate-200",
      local: "bg-amber-50 text-amber-700 border-amber-200",
      syncing: "bg-sky-50 text-sky-700 border-sky-200",
      synced: "bg-emerald-50 text-emerald-700 border-emerald-200",
      error: "bg-rose-50 text-rose-700 border-rose-200"
    };
    el.className = `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${colorMap[syncStatus.state] || colorMap.idle}`;
    el.innerHTML = `<i class="fa-solid ${syncStatus.state === "syncing" ? "fa-rotate fa-spin" : "fa-cloud"}"></i><span>${escapeHtml(syncStatus.message)}</span>`;
  }

  // -----------------------------------------------------------------------
  // フィルタリング＆集計
  // -----------------------------------------------------------------------
  function getServiceFacilities() {
    return allFacilities.filter(f => f && f.serviceType === SCHEMA.serviceId);
  }

  function getFilteredFacilities() {
    const base = getServiceFacilities();
    const kw = searchKeyword.trim().toLowerCase();

    return base.filter(item => {
      if (selectedArea && item.area !== selectedArea) return false;

      if (kw) {
        const cdStr = item.customData ? JSON.stringify(item.customData).toLowerCase() : "";
        const hit =
          (item.name || "").toLowerCase().includes(kw) ||
          (item.address || "").toLowerCase().includes(kw) ||
          (item.tel || "").toLowerCase().includes(kw) ||
          (item.memo || "").toLowerCase().includes(kw) ||
          cdStr.includes(kw);
        if (!hit) return false;
      }

      if (driveFilterMinutes > 0 && window.CARENAVI_DRIVE) {
        const mins = window.CARENAVI_DRIVE.getCachedMinutes(item.address);
        if (mins === null || mins > driveFilterMinutes) return false;
      }

      for (const fg of SCHEMA.filterGroups || []) {
        const selectedVals = activeFilters[fg.key] || [];
        if (selectedVals.length === 0) continue;
        const itemVals = (item.customData && Array.isArray(item.customData[fg.key]))
          ? item.customData[fg.key]
          : [];
        if (fg.mode === "OR") {
          const ok = selectedVals.some(v => itemVals.includes(v));
          if (!ok) return false;
        } else {
          const ok = selectedVals.every(v => itemVals.includes(v));
          if (!ok) return false;
        }
      }
      return true;
    });
  }

  // -----------------------------------------------------------------------
  // ユーティリティ
  // -----------------------------------------------------------------------
  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function generateId() {
    return "fac_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
  }

  // -----------------------------------------------------------------------
  // メイン画面レンダリング
  // -----------------------------------------------------------------------
  function renderApp() {
    const root = document.getElementById("appRoot");
    if (!root) return;

    const { major, sub } = CFG.resolveService(SCHEMA.serviceId);
    const serviceList = getServiceFacilities();
    const filteredList = getFilteredFacilities();
    const residenceAddr = window.CARENAVI_DRIVE ? window.CARENAVI_DRIVE.getResidence() : "";

    root.innerHTML = `
      <!-- トップナビゲーション -->
      <header class="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
        <div class="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <a href="index.html" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold transition">
              <i class="fa-solid fa-house"></i>
              <span>TOP</span>
            </a>
            <div class="flex items-center gap-2">
              <span class="w-9 h-9 rounded-xl ${sub.bar} text-white flex items-center justify-center shadow-sm">
                <i class="fa-solid ${sub.icon}"></i>
              </span>
              <div>
                <div class="flex items-center gap-2">
                  <span class="text-xs font-bold px-2 py-0.5 rounded ${major.colorBg} ${major.colorText}">${escapeHtml(major.title)}</span>
                  <span class="text-xs text-slate-400">ケアナビ Pro 長崎市</span>
                </div>
                <h1 class="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">${escapeHtml(sub.name)}</h1>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <span id="syncStatusBadge"></span>
            <button type="button" onclick="window._cnOpenModal()" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold shadow-sm transition">
              <i class="fa-solid fa-plus"></i>
              <span>新規登録</span>
            </button>
            <button type="button" onclick="window._cnExportCsv()" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold transition">
              <i class="fa-solid fa-file-export text-emerald-600"></i>
              <span>CSV出力</span>
            </button>
            <label class="inline-flex items-center gap
