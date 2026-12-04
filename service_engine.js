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
        syncStatus = { state: "synced", message: `クラウド同期済（全${allFacilities.length}件）` };
        renderApp();
      }
    } catch (e) {
      console.warn("クラウド読込スキップ（ローカルデータを使用）:", e);
      syncStatus = { state: "local", message: `ローカル保存中（全${allFacilities.length}件）` };
      updateSyncBadge();
    }
  }

  async function pushToCloud() {
    saveLocalOnly();
    if (!CFG.GAS_API_URL || CFG.GAS_API_URL.includes("placeholder")) {
      syncStatus = { state: "local", message: `ローカル保存済（全${allFacilities.length}件）` };
      updateSyncBadge();
      return;
    }
    syncStatus = { state: "syncing", message: "クラウド保存中..." };
    updateSyncBadge();
    try {
      await fetch(CFG.GAS_API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "saveAll", records: allFacilities })
      });
      syncStatus = { state: "synced", message: `クラウド保存完了（全${allFacilities.length}件）` };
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
            <label class="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold cursor-pointer transition">
              <i class="fa-solid fa-file-import text-indigo-600"></i>
              <span>CSV取込</span>
              <input type="file" accept=".csv" class="hidden" onchange="window._cnImportCsv(event)" />
            </label>
          </div>
        </div>

        <!-- 大分類内サービス切替タブ -->
        <div class="bg-slate-50 border-t border-slate-200">
          <div class="max-w-7xl mx-auto px-4 py-2 flex items-center gap-1.5 overflow-x-auto">
            ${major.services.map(s => {
              const active = s.id === sub.id;
              const cnt = allFacilities.filter(f => f && f.serviceType === s.id).length;
              return `
                <a href="${s.page}" class="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                  active
                    ? `${s.bar} text-white border-transparent shadow-sm`
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                }">
                  <i class="fa-solid ${s.icon}"></i>
                  <span>${escapeHtml(s.name)}</span>
                  <span class="px-1.5 py-0.2 rounded-full text-[11px] ${active ? "bg-white/25 text-white" : "bg-slate-100 text-slate-600"}">${cnt}</span>
                </a>
              `;
            }).join("")}
          </div>
        </div>
      </header>

      <main class="max-w-7xl mx-auto px-4 py-5 space-y-5">
        <!-- 利用者宅からの車移動時間フィルタ -->
        <section class="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div class="flex items-center gap-2 text-sm font-bold text-slate-800">
              <i class="fa-solid fa-car-side text-sky-600"></i>
              <span>利用者宅からの車移動時間で絞り込み（Googleマップ連携）</span>
            </div>
            <div class="flex flex-wrap items-center gap-2 flex-1 lg:justify-end">
              <input id="residenceInput" type="text" value="${escapeHtml(residenceAddr)}"
                placeholder="利用者宅の住所を入力（例：長崎市小島2丁目1-1）"
                class="w-full sm:w-80 px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-sky-500" />
              <button type="button" onclick="window._cnCalcDriveTimes()"
                class="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition">
                <i class="fa-solid fa-route mr-1"></i>所要時間を一括計測
              </button>
              <div class="inline-flex rounded-lg border border-slate-300 overflow-hidden text-xs font-bold">
                <button type="button" onclick="window._cnSetDriveFilter(0)" class="px-3 py-1.5 ${driveFilterMinutes === 0 ? "bg-sky-600 text-white" : "bg-white text-slate-600 hover:bg-slate-50"}">すべて</button>
                <button type="button" onclick="window._cnSetDriveFilter(15)" class="px-3 py-1.5 border-l border-slate-300 ${driveFilterMinutes === 15 ? "bg-sky-600 text-white" : "bg-white text-slate-600 hover:bg-slate-50"}">15分以内</button>
                <button type="button" onclick="window._cnSetDriveFilter(30)" class="px-3 py-1.5 border-l border-slate-300 ${driveFilterMinutes === 30 ? "bg-sky-600 text-white" : "bg-white text-slate-600 hover:bg-slate-50"}">30分以内</button>
              </div>
            </div>
          </div>
        </section>

        <!-- 検索＆詳細条件絞り込みパネル -->
        <section class="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div class="md:col-span-2 relative">
              <i class="fa-solid fa-magnifying-glass text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 text-sm"></i>
              <input type="text" value="${escapeHtml(searchKeyword)}" oninput="window._cnOnSearch(this.value)"
                placeholder="事業所名・住所・電話番号・対応内容・備考でフリーワード検索..."
                class="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-sky-500" />
            </div>
            <div>
              <select onchange="window._cnOnAreaChange(this.value)"
                class="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-sky-500">
                <option value="">すべての地区（長崎市全域）</option>
                ${CFG.NAGASAKI_AREAS.map(a => `<option value="${escapeHtml(a)}" ${selectedArea === a ? "selected" : ""}>${escapeHtml(a)}</option>`).join("")}
              </select>
            </div>
          </div>

          ${(SCHEMA.filterGroups || []).map(fg => `
            <div class="pt-3 border-t border-slate-100">
              <div class="flex items-center justify-between mb-2">
                <span class="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                  <i class="fa-solid fa-filter text-sky-600"></i>
                  ${escapeHtml(fg.label)}
                  <span class="text-[11px] font-normal text-slate-400">（${fg.mode === "OR" ? "いずれか一致" : "すべて一致"}）</span>
                </span>
              </div>
              <div class="flex flex-wrap gap-2">
                ${fg.options.map(opt => {
                  const checked = (activeFilters[fg.key] || []).includes(opt);
                  return `
                    <label class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer select-none transition ${
                      checked
                        ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }">
                      <input type="checkbox" class="hidden" ${checked ? "checked" : ""}
                        onchange="window._cnToggleFilter('${escapeHtml(fg.key)}', '${escapeHtml(opt)}')" />
                      <i class="fa-solid ${checked ? "fa-square-check" : "fa-square text-slate-300"}"></i>
                      <span>${escapeHtml(opt)}</span>
                    </label>
                  `;
                }).join("")}
              </div>
            </div>
          `).join("")}

          <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <div class="text-slate-600 font-bold">
              該当件数：<span class="text-base text-sky-700 font-extrabold">${filteredList.length}</span> 件
              <span class="text-slate-400 font-normal">（登録全 ${serviceList.length} 件中）</span>
            </div>
            <button type="button" onclick="window._cnResetFilters()" class="text-slate-500 hover:text-rose-600 font-semibold underline">
              絞り込み条件をリセット
            </button>
          </div>
        </section>

        <!-- 事業所カード一覧 -->
        <section class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${filteredList.length === 0 ? `
            <div class="col-span-full bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center space-y-2">
              <i class="fa-solid fa-folder-open text-3xl text-slate-300"></i>
              <p class="text-sm font-bold text-slate-600">条件に一致する${escapeHtml(sub.name)}が見つかりませんでした</p>
              <p class="text-xs text-slate-400">絞り込み条件を緩めるか、右上の「新規登録」から事業所を追加してください。</p>
            </div>
          ` : filteredList.map(item => renderFacilityCard(item, sub)).join("")}
        </section>
      </main>

      <!-- 登録・編集モーダルコンテナ -->
      <div id="modalContainer"></div>
      <!-- 詳細表示モーダルコンテナ -->
      <div id="detailContainer"></div>
    `;

    updateSyncBadge();
  }

  function renderFacilityCard(item, sub) {
    const cd = item.customData || {};
    const mins = window.CARENAVI_DRIVE ? window.CARENAVI_DRIVE.getCachedMinutes(item.address) : null;
    const photos = Array.isArray(item.photos) ? item.photos : [];

    // チェックボックス項目をバッジ化
    const badges = [];
    for (const ff of SCHEMA.formFields || []) {
      if (ff.type === "checkboxes" && Array.isArray(cd[ff.key])) {
        cd[ff.key].forEach(val => badges.push(val));
      }
    }

    // テキスト項目の要約
    const textSummaries = [];
    for (const ff of SCHEMA.formFields || []) {
      if (ff.type === "text" && cd[ff.key]) {
        textSummaries.push({
          label: ff.shortLabel || ff.label,
          value: cd[ff.key]
        });
      }
    }

    return `
      <article class="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between overflow-hidden">
        <div>
          <div class="h-1.5 ${sub.bar}"></div>
          ${photos.length > 0 ? `
            <div class="relative h-36 bg-slate-100 cursor-pointer overflow-hidden" onclick="window._cnOpenDetail('${item.id}')">
              <img src="${escapeHtml(photos[0])}" alt="${escapeHtml(item.name)}" class="w-full h-full object-cover" />
              ${photos.length > 1 ? `<span class="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/70 text-white text-[11px] font-bold"><i class="fa-solid fa-images mr-1"></i>${photos.length}枚</span>` : ""}
            </div>
          ` : ""}
          <div class="p-4 space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <div>
                ${item.area ? `<span class="inline-block text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600 mb-1">${escapeHtml(item.area)}</span>` : ""}
                <h2 class="text-base font-extrabold text-slate-900 leading-snug cursor-pointer hover:text-sky-700" onclick="window._cnOpenDetail('${item.id}')">
                  ${escapeHtml(item.name || "名称未設定")}
                </h2>
              </div>
              ${mins !== null ? `
                <span class="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 text-xs font-extrabold">
                  <i class="fa-solid fa-car"></i>約${mins}分
                </span>
              ` : ""}
            </div>

            <div class="text-xs text-slate-600 space-y-1">
              ${item.address ? `<div class="flex items-start gap-1.5"><i class="fa-solid fa-location-dot text-slate-400 mt-0.5"></i><span>${escapeHtml(item.address)}</span></div>` : ""}
              <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
                ${item.tel ? `<span><i class="fa-solid fa-phone text-slate-400 mr-1"></i>${escapeHtml(item.tel)}</span>` : ""}
                ${item.fax ? `<span><i class="fa-solid fa-fax text-slate-400 mr-1"></i>${escapeHtml(item.fax)}</span>` : ""}
              </div>
              ${item.url ? `
                <div>
                  <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-sky-600 hover:underline font-semibold">
                    <i class="fa-solid fa-globe"></i><span>ホームページを開く</span>
                  </a>
                </div>
              ` : ""}
            </div>

            ${badges.length > 0 ? `
              <div class="flex flex-wrap gap-1 pt-1">
                ${badges.map(b => `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold border ${sub.badge}">${escapeHtml(b)}</span>`).join("")}
              </div>
            ` : ""}

            ${textSummaries.length > 0 ? `
              <div class="bg-slate-50 rounded-lg p-2.5 space-y-1 text-xs border border-slate-100">
                ${textSummaries.map(ts => `
                  <div><span class="font-bold text-slate-700">${escapeHtml(ts.label)}：</span><span class="text-slate-600">${escapeHtml(ts.value)}</span></div>
                `).join("")}
              </div>
            ` : ""}

            ${item.memo ? `
              <p class="text-xs text-slate-500 line-clamp-2 pt-1 border-t border-slate-100">${escapeHtml(item.memo)}</p>
            ` : ""}
          </div>
        </div>

        <div class="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
          <button type="button" onclick="window._cnOpenDetail('${item.id}')" class="text-xs font-bold text-sky-700 hover:text-sky-900">
            <i class="fa-solid fa-circle-info mr-1"></i>詳細を見る
          </button>
          <div class="flex items-center gap-2">
            <button type="button" onclick="window._cnOpenModal('${item.id}')" class="px-2.5 py-1 rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold">
              <i class="fa-solid fa-pen mr-1"></i>編集
            </button>
            <button type="button" onclick="window._cnDeleteFacility('${item.id}')" class="px-2.5 py-1 rounded bg-white hover:bg-rose-50 text-rose-600 border border-slate-300 text-xs font-bold">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </div>
      </article>
    `;
  }

  // -----------------------------------------------------------------------
  // 詳細モーダル（複数写真スライダー対応）
  // -----------------------------------------------------------------------
  window._cnOpenDetail = function (id) {
    const item = allFacilities.find(f => f.id === id);
    if (!item) return;
    detailPhotoIndex = 0;
    renderDetailModal(item);
  };

  window._cnSlidePhoto = function (id, delta) {
    const item = allFacilities.find(f => f.id === id);
    if (!item || !Array.isArray(item.photos) || item.photos.length === 0) return;
    detailPhotoIndex = (detailPhotoIndex + delta + item.photos.length) % item.photos.length;
    renderDetailModal(item);
  };

  function renderDetailModal(item) {
    const container = document.getElementById("detailContainer");
    if (!container) return;
    const { sub } = CFG.resolveService(SCHEMA.serviceId);
    const cd = item.customData || {};
    const photos = Array.isArray(item.photos) ? item.photos : [];

    container.innerHTML = `
      <div class="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto" onclick="if(event.target===this) window._cnCloseDetail()">
        <div class="bg-white rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden my-auto">
          <div class="px-5 py-4 ${sub.bar} text-white flex items-center justify-between">
            <div>
              <span class="text-xs opacity-90 font-bold">${escapeHtml(sub.name)}</span>
              <h3 class="text-lg font-extrabold">${escapeHtml(item.name)}</h3>
            </div>
            <button type="button" onclick="window._cnCloseDetail()" class="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>

          <div class="p-5 max-h-[80vh] overflow-y-auto space-y-4">
            ${photos.length > 0 ? `
              <div class="relative rounded-xl overflow-hidden bg-slate-900 h-64 flex items-center justify-center">
                <img src="${escapeHtml(photos[detailPhotoIndex])}" class="max-h-full max-w-full object-contain" />
                ${photos.length > 1 ? `
                  <button type="button" onclick="window._cnSlidePhoto('${item.id}', -1)" class="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 text-white hover:bg-black/80 flex items-center justify-center">
                    <i class="fa-solid fa-chevron-left"></i>
                  </button>
                  <button type="button" onclick="window._cnSlidePhoto('${item.id}', 1)" class="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 text-white hover:bg-black/80 flex items-center justify-center">
                    <i class="fa-solid fa-chevron-right"></i>
                  </button>
                  <span class="absolute bottom-2 right-3 px-2.5 py-0.5 rounded-full bg-black/70 text-white text-xs font-bold">${detailPhotoIndex + 1} / ${photos.length}</span>
                ` : ""}
              </div>
            ` : ""}

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div><span class="text-xs font-bold text-slate-400 block">地区</span><span class="font-bold">${escapeHtml(item.area || "未設定")}</span></div>
              <div><span class="text-xs font-bold text-slate-400 block">電話番号 / FAX</span><span class="font-bold">${escapeHtml(item.tel || "-")} / ${escapeHtml(item.fax || "-")}</span></div>
              <div class="sm:col-span-2"><span class="text-xs font-bold text-slate-400 block">所在地</span><span class="font-bold">${escapeHtml(item.address || "-")}</span></div>
              ${item.url ? `<div class="sm:col-span-2"><span class="text-xs font-bold text-slate-400 block">ホームページ</span><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="text-sky-600 font-bold underline break-all">${escapeHtml(item.url)}</a></div>` : ""}
            </div>

            <div class="space-y-3">
              ${(SCHEMA.formFields || []).map(ff => {
                const val = cd[ff.key];
                if (ff.type === "checkboxes") {
                  const arr = Array.isArray(val) ? val : [];
                  return `
                    <div>
                      <div class="text-xs font-extrabold text-slate-700 mb-1">${escapeHtml(ff.label)}</div>
                      <div class="flex flex-wrap gap-1.5">
                        ${arr.length > 0
                          ? arr.map(v => `<span class="px-2.5 py-1 rounded-md text-xs font-bold border ${sub.badge}">${escapeHtml(v)}</span>`).join("")
                          : `<span class="text-xs text-slate-400">該当チェックなし</span>`}
                      </div>
                    </div>
                  `;
                }
                return `
                  <div>
                    <div class="text-xs font-extrabold text-slate-700 mb-0.5">${escapeHtml(ff.label)}</div>
                    <div class="text-sm text-slate-800 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">${escapeHtml(val || "未入力")}</div>
                  </div>
                `;
              }).join("")}
            </div>

            ${item.memo ? `
              <div>
                <div class="text-xs font-extrabold text-slate-700 mb-1">備考・ケアマネ共有メモ</div>
                <div class="text-sm text-slate-700 whitespace-pre-wrap bg-amber-50/60 p-3 rounded-lg border border-amber-200">${escapeHtml(item.memo)}</div>
              </div>
            ` : ""}
          </div>

          <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
            <button type="button" onclick="window._cnCloseDetail(); window._cnOpenModal('${item.id}')" class="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold">
              <i class="fa-solid fa-pen mr-1"></i>編集する
            </button>
            <button type="button" onclick="window._cnCloseDetail()" class="px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-bold">
              閉じる
            </button>
          </div>
        </div>
      </div>
    `;
  }

  window._cnCloseDetail = function () {
    const container = document.getElementById("detailContainer");
    if (container) container.innerHTML = "";
  };

  // -----------------------------------------------------------------------
  // 新規登録・編集モーダル
  // -----------------------------------------------------------------------
  window._cnOpenModal = function (id) {
    editingId = id || null;
    const existing = editingId ? allFacilities.find(f => f.id === editingId) : null;
    modalPhotos = existing && Array.isArray(existing.photos) ? [...existing.photos] : [];
    const cd = existing && existing.customData ? existing.customData : {};
    const { sub } = CFG.resolveService(SCHEMA.serviceId);

    const container = document.getElementById("modalContainer");
    if (!container) return;

    container.innerHTML = `
      <div class="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto" onclick="if(event.target===this) window._cnCloseModal()">
        <form onsubmit="window._cnSaveForm(event)" class="bg-white rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden my-auto">
          <div class="px-5 py-4 ${sub.bar} text-white flex items-center justify-between">
            <h3 class="text-base font-extrabold">
              <i class="fa-solid ${sub.icon} mr-1.5"></i>${escapeHtml(sub.name)} － ${editingId ? "事業所情報の編集" : "新規登録"}
            </h3>
            <button type="button" onclick="window._cnCloseModal()" class="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>

          <div class="p-5 max-h-[78vh] overflow-y-auto space-y-4 text-sm">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="sm:col-span-2">
                <label class="block text-xs font-bold text-slate-700 mb-1">事業所名 <span class="text-rose-500">*</span></label>
                <input name="name" required value="${escapeHtml(existing ? existing.name : "")}" placeholder="例：〇〇事業所 / 〇〇薬局 / 〇〇クリニック"
                  class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-500" />
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">地区区分</label>
                <select name="area" class="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="">選択してください</option>
                  ${CFG.NAGASAKI_AREAS.map(a => `<option value="${escapeHtml(a)}" ${existing && existing.area === a ? "selected" : ""}>${escapeHtml(a)}</option>`).join("")}
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">ホームページURL</label>
                <input name="url" type="url" value="${escapeHtml(existing ? existing.url || "" : "")}" placeholder="https://..."
                  class="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </div>

              <div class="sm:col-span-2">
                <label class="block text-xs font-bold text-slate-700 mb-1">所在地（住所）</label>
                <input name="address" value="${escapeHtml(existing ? existing.address || "" : "")}" placeholder="例：長崎市〇〇町1-2-3"
                  class="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">電話番号</label>
                <input name="tel" value="${escapeHtml(existing ? existing.tel || "" : "")}" placeholder="例：095-800-0000"
                  class="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">FAX番号</label>
                <input name="fax" value="${escapeHtml(existing ? existing.fax || "" : "")}" placeholder="例：095-800-0001"
                  class="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </div>
            </div>

            <!-- ページ固有カスタムフィールド -->
            <div class="pt-3 border-t border-slate-200 space-y-4">
              ${(SCHEMA.formFields || []).map(ff => {
                if (ff.type === "checkboxes") {
                  const checkedList = Array.isArray(cd[ff.key]) ? cd[ff.key] : [];
                  return `
                    <div>
                      <span class="block text-xs font-extrabold text-slate-800 mb-1.5">${escapeHtml(ff.label)}</span>
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
                        ${ff.options.map(opt => `
                          <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer py-0.5">
                            <input type="checkbox" name="custom_${escapeHtml(ff.key)}" value="${escapeHtml(opt)}"
                              ${checkedList.includes(opt) ? "checked" : ""}
                              class="rounded border-slate-300 text-sky-600 focus:ring-sky-500" />
                            <span>${escapeHtml(opt)}</span>
                          </label>
                        `).join("")}
                      </div>
                    </div>
                  `;
                }
                return `
                  <div>
                    <label class="block text-xs font-extrabold text-slate-800 mb-1">${escapeHtml(ff.label)}</label>
                    <input type="text" name="custom_${escapeHtml(ff.key)}" value="${escapeHtml(cd[ff.key] || "")}"
                      placeholder="${escapeHtml(ff.placeholder || "")}"
                      class="w-full px-3 py-2 border border-slate-300 rounded-lg" />
                  </div>
                `;
              }).join("")}
            </div>

            <!-- 複数写真添付 -->
            <div class="pt-3 border-t border-slate-200">
              <label class="block text-xs font-extrabold text-slate-800 mb-1">外観・パンフレット・設備写真（複数添付可）</label>
              <input type="file" accept="image/*" multiple onchange="window._cnHandlePhotos(event)" class="text-xs" />
              <div id="modalPhotoPreview" class="flex flex-wrap gap-2 mt-2">
                ${renderModalPhotoThumbs()}
              </div>
            </div>

            <div>
              <label class="block text-xs font-extrabold text-slate-800 mb-1">備考・ケアマネ共有メモ</label>
              <textarea name="memo" rows="3" placeholder="担当者名、受け入れ相談のコツ、特記事項など"
                class="w-full px-3 py-2 border border-slate-300 rounded-lg">${escapeHtml(existing ? existing.memo || "" : "")}</textarea>
            </div>
          </div>

          <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
            <button type="button" onclick="window._cnCloseModal()" class="px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-bold">
              キャンセル
            </button>
            <button type="submit" class="px-5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm">
              <i class="fa-solid fa-floppy-disk mr-1"></i>保存する
            </button>
          </div>
        </form>
      </div>
    `;
  };

  function renderModalPhotoThumbs() {
    return modalPhotos.map((src, idx) => `
      <div class="relative w-20 h-20 rounded-lg overflow-hidden border border-slate-300">
        <img src="${escapeHtml(src)}" class="w-full h-full object-cover" />
        <button type="button" onclick="window._cnRemovePhoto(${idx})"
          class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white text-[10px] flex items-center justify-center">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
    `).join("");
  }

  window._cnHandlePhotos = function (e) {
    const files = Array.from(e.target.files || []);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const maxW = 900;
          const scale = img.width > maxW ? maxW / img.width : 1;
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          modalPhotos.push(canvas.toDataURL("image/jpeg", 0.78));
          const preview = document.getElementById("modalPhotoPreview");
          if (preview) preview.innerHTML = renderModalPhotoThumbs();
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  };

  window._cnRemovePhoto = function (idx) {
    modalPhotos.splice(idx, 1);
    const preview = document.getElementById("modalPhotoPreview");
    if (preview) preview.innerHTML = renderModalPhotoThumbs();
  };

  window._cnCloseModal = function () {
    const container = document.getElementById("modalContainer");
    if (container) container.innerHTML = "";
    editingId = null;
  };

  window._cnSaveForm = async function (e) {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    const customData = {};

    for (const ff of SCHEMA.formFields || []) {
      if (ff.type === "checkboxes") {
        customData[ff.key] = fd.getAll("custom_" + ff.key);
      } else {
        customData[ff.key] = (fd.get("custom_" + ff.key) || "").toString().trim();
      }
    }

    const record = {
      id: editingId || generateId(),
      serviceType: SCHEMA.serviceId,
      name: (fd.get("name") || "").toString().trim(),
      area: (fd.get("area") || "").toString().trim(),
      address: (fd.get("address") || "").toString().trim(),
      tel: (fd.get("tel") || "").toString().trim(),
      fax: (fd.get("fax") || "").toString().trim(),
      url: (fd.get("url") || "").toString().trim(),
      memo: (fd.get("memo") || "").toString().trim(),
      photos: modalPhotos,
      customData,
      updatedAt: new Date().toISOString()
    };

    if (editingId) {
      const idx = allFacilities.findIndex(f => f.id === editingId);
      if (idx !== -1) allFacilities[idx] = record;
    } else {
      allFacilities.unshift(record);
    }

    window._cnCloseModal();
    renderApp();
    await pushToCloud();
  };

  window._cnDeleteFacility = async function (id) {
    const target = allFacilities.find(f => f.id === id);
    if (!target) return;
    if (!confirm(`「${target.name}」を削除してもよろしいですか？`)) return;
    allFacilities = allFacilities.filter(f => f.id !== id);
    renderApp();
    await pushToCloud();
  };

  // -----------------------------------------------------------------------
  // イベントハンドラ（フィルタ・検索・移動時間・CSV）
  // -----------------------------------------------------------------------
  window._cnToggleFilter = function (key, val) {
    activeFilters[key] = activeFilters[key] || [];
    const idx = activeFilters[key].indexOf(val);
    if (idx === -1) activeFilters[key].push(val);
    else activeFilters[key].splice(idx, 1);
    renderApp();
  };

  window._cnOnSearch = function (val) {
    searchKeyword = val;
    renderApp();
  };

  window._cnOnAreaChange = function (val) {
    selectedArea = val;
    renderApp();
  };

  window._cnResetFilters = function () {
    activeFilters = {};
    searchKeyword = "";
    selectedArea = "";
    driveFilterMinutes = 0;
    renderApp();
  };

  window._cnSetDriveFilter = function (mins) {
    driveFilterMinutes = mins;
    renderApp();
  };

  window._cnCalcDriveTimes = async function () {
    const input = document.getElementById("residenceInput");
    const addr = input ? input.value.trim() : "";
    if (!addr) {
      alert("利用者宅の住所を入力してください。");
      return;
    }
    if (window.CARENAVI_DRIVE) {
      window.CARENAVI_DRIVE.setResidence(addr);
      const list = getServiceFacilities();
      await window.CARENAVI_DRIVE.batchCalculate(addr, list.map(f => f.address).filter(Boolean));
      renderApp();
    }
  };

  window._cnExportCsv = function () {
    const list = getServiceFacilities();
    const { sub } = CFG.resolveService(SCHEMA.serviceId);
    const headers = ["ID", "サービス種別", "事業所名", "地区", "所在地", "電話番号", "FAX番号", "URL", "備考", "詳細JSON"];
    const rows = list.map(item => [
      item.id,
      item.serviceType,
      item.name,
      item.area,
      item.address,
      item.tel,
      item.fax,
      item.url || "",
      item.memo || "",
      JSON.stringify(item.customData || {})
    ]);
    const csv = "\uFEFF" + [headers, ...rows]
      .map(r => r.map(v => `"${String(v || "").replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ケアナビPro_${sub.name}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  window._cnImportCsv = function (e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async ev => {
      const text = String(ev.target.result || "").replace(/^\uFEFF/, "");
      const lines = text.split(/\r?\n/).filter(l => l.trim());
      if (lines.length < 2) return;

      const parseCsvLine = line => {
        const res = [];
        let cur = "";
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
              cur += '"';
              i++;
            } else {
              inQuotes = !inQuotes;
            }
          } else if (ch === "," && !inQuotes) {
            res.push(cur);
            cur = "";
          } else {
            cur += ch;
          }
        }
        res.push(cur);
        return res;
      };

      let imported = 0;
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        if (!cols[2]) continue;
        let customData = {};
        try {
          if (cols[9]) customData = JSON.parse(cols[9]);
        } catch (_) {}

        const rawRecord = {
          id: cols[0] || generateId(),
          serviceType: cols[1] || SCHEMA.serviceId,
          name: cols[2] || "",
          area: cols[3] || "",
          address: cols[4] || "",
          tel: cols[5] || "",
          fax: cols[6] || "",
          url: cols[7] || "",
          memo: cols[8] || "",
          customData,
          updatedAt: new Date().toISOString()
        };
        const record = CFG.normalizeFacilityRecord(rawRecord);
        const existIdx = allFacilities.findIndex(f => f.id === record.id);
        if (existIdx !== -1) allFacilities[existIdx] = { ...allFacilities[existIdx], ...record };
        else allFacilities.unshift(record);
        imported++;
      }

      alert(`${imported}件のデータを読み込みました。`);
      renderApp();
      await pushToCloud();
    };
    reader.readAsText(file, "UTF-8");
  };

  // -----------------------------------------------------------------------
  // 初期化
  // -----------------------------------------------------------------------
  document.addEventListener("DOMContentLoaded", () => {
    loadLocalFacilities();
    renderApp();
    syncFromCloud();
  });
})();
