// =========================================================================
// ケアナビ Pro 共通サービスエンジン (service_engine.js) 高速化・安定版
// ※ 各サービスページ (window.PAGE_SCHEMA) 共通の検索・絞り込み・表示・CRUD・同期
//    ＋ 検索用テキスト事前生成＆デバウンス
//    ＋ 初期表示件数制限（30件＋追加表示）による描画高速化
//    ＋ localStorage 容量超過ガード＆安全なクラウド同期
// =========================================================================

(function () {
  "use strict";

  const SCHEMA = window.PAGE_SCHEMA || {};
  const SERVICE_ID = String(SCHEMA.serviceId || "unknown").trim();
  const CFG = window.CARENAVI_CONFIG || {};

  const INITIAL_RENDER_LIMIT = 30;
  const RENDER_STEP = 30;
  const SEARCH_DEBOUNCE_MS = 120;

  const BUCKET_MAP = {
    kyotaku_shien: "kyotaku",
    houmon_kaigo: "kyotaku",
    houmon_kango: "kyotaku",
    houmon_rehab: "kyotaku",
    houmon_nyuyoku: "kyotaku",
    tsusho_kaigo: "kyotaku",
    tsusho_rehab: "kyotaku",
    shokibo_kantaki: "kyotaku",

    yuuryou_home: "shisetsu",
    tokuyou: "shisetsu",
    tanki_seikatsu: "shisetsu",
    tanki_ryoyo: "shisetsu",
    rouken: "shisetsu",
    kaigo_iryoin: "shisetsu",
    group_home: "shisetsu",
    care_keihi: "shisetsu",

    byouin_shinryojo: "iryo_byoin",
    shika: "iryo_byoin",
    yakkyoku: "iryo_byoin",

    fukushi_yougu: "fukushi_yougu",
    jutaku_kaishu_jirei: "jirei"
  };

  const BUCKET = BUCKET_MAP[SERVICE_ID] || "sonota";
  const STORAGE_KEY = typeof CFG.getBucketStorageKey === "function"
    ? CFG.getBucketStorageKey(BUCKET)
    : `carenavi_facilities_v3_${BUCKET}`;

  const state = {
    allBucketItems: [],
    filteredItems: [],
    renderedCount: INITIAL_RENDER_LIMIT,
    keyword: "",
    area: "",
    driveMaxMin: 0,
    sortBy: "updated",
    activeFilters: {},
    editingId: null,
    masters: {}
  };

  let searchTimer = null;

  function escapeHtml(v) {
    return v == null
      ? ""
      : String(v)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
  }

  function safeParseJson(raw, fallback) {
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function buildSearchBlob(item) {
    const cd = item && item.customData ? item.customData : {};
    const parts = [
      item.id,
      item.name,
      item.corp,
      item.area,
      item.address,
      item.tel,
      item.fax,
      item.hours,
      item.holidays,
      item.memo,
      JSON.stringify(cd)
    ];
    return parts
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
  }

  function normalizeItem(raw, idx = 0) {
    const item = raw && typeof raw === "object" ? { ...raw } : {};
    item.id = String(item.id || `fac_${BUCKET}_${Date.now()}_${idx}`);
    item.serviceType = String(item.serviceType || SERVICE_ID);
    item.name = String(item.name || "名称未設定");
    item.corp = String(item.corp || "");
    item.area = String(item.area || "");
    item.address = String(item.address || "");
    item.tel = String(item.tel || "");
    item.fax = String(item.fax || "");
    item.hours = String(item.hours || "");
    item.holidays = String(item.holidays || "");
    item.memo = String(item.memo || "");
    item.favorite = Boolean(item.favorite);
    item.updatedAt = String(item.updatedAt || "");
    item.customData = item.customData && typeof item.customData === "object"
      ? { ...item.customData }
      : {};
    Object.defineProperty(item, "_searchBlob", {
      value: buildSearchBlob(item),
      enumerable: false,
      writable: true,
      configurable: true
    });
    return item;
  }

  function getCategoryFacilities() {
    return state.allBucketItems.filter(
      (item) => String(item.serviceType || "").trim() === SERVICE_ID
    );
  }
  window.getCategoryFacilities = getCategoryFacilities;

  function saveLocalBucket(list) {
    const cleanList = list.map((it) => {
      const copy = { ...it };
      delete copy._searchBlob;
      return copy;
    });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanList));
    } catch (err) {
      console.warn("localStorage 保存制限のため一部軽量化して再試行:", err);
      try {
        const lightweight = cleanList.map((it) => {
          const cd = { ...(it.customData || {}) };
          if (Array.isArray(cd.photos)) {
            cd.photos = cd.photos.filter((p) => {
              const u = typeof p === "string" ? p : (p && (p.url || p.dataUrl)) || "";
              return u && !u.startsWith("data:");
            });
          }
          return { ...it, customData: cd };
        });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(lightweight));
      } catch (_) {}
    }
  }

  async function syncBucketFromCloud(force = false) {
    const localRaw = safeParseJson(localStorage.getItem(STORAGE_KEY), []);
    if (Array.isArray(localRaw) && localRaw.length > 0) {
      state.allBucketItems = localRaw.map(normalizeItem);
      runFilterAndRender(false);
    }

    if (!CFG.GAS_API_URL) return;
    if (!force && Array.isArray(localRaw) && localRaw.length > 0 && state.allBucketItems.length > 0) {
      // 初回表示を待たせずバックグラウンドで最新化
    }

    try {
      const url = `${CFG.GAS_API_URL}?bucket=${encodeURIComponent(BUCKET)}&t=${Date.now()}`;
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();
      if (data && (data.status === "ok" || data.status === "success")) {
        if (Array.isArray(data.facilities)) {
          state.allBucketItems = data.facilities.map(normalizeItem);
          saveLocalBucket(state.allBucketItems);
        }
        if (data.masters && typeof data.masters === "object") {
          state.masters = data.masters;
        }
        runFilterAndRender(false);
      }
    } catch (err) {
      console.warn("クラウド同期スキップ（オフラインまたは通信遅延）:", err);
    }
  }

  async function saveBucketToCloud() {
    saveLocalBucket(state.allBucketItems);
    if (!CFG.GAS_API_URL) return;

    const payloadItems = state.allBucketItems.map((it) => {
      const copy = { ...it };
      delete copy._searchBlob;
      return copy;
    });

    const res = await fetch(CFG.GAS_API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        bucket: BUCKET,
        facilities: payloadItems
      })
    });
    const result = await res.json();
    if (result && result.status !== "ok") {
      throw new Error(result.message || "保存失敗");
    }
  }

  function renderShell() {
    const root = document.getElementById("appRoot");
    if (!root) return;

    const pageTitle = document.title.replace(/\s*\|\s*ケアナビ Pro.*$/, "") || SERVICE_ID;
    const filterGroups = Array.isArray(SCHEMA.filterGroups) ? SCHEMA.filterGroups : [];

    const filterHtml = filterGroups
      .map((grp, gIdx) => {
        const opts = Array.isArray(grp.options) ? grp.options : [];
        return `
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
            <div class="flex items-center justify-between gap-1">
              <span class="text-xs font-bold text-slate-800">${escapeHtml(grp.label || grp.key)}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-bold">${escapeHtml(grp.mode || "AND")}</span>
            </div>
            <div class="flex flex-wrap gap-1.5" data-filter-group="${escapeHtml(grp.key)}" data-group-index="${gIdx}">
              ${opts
                .map(
                  (opt) => `
                <button type="button"
                  data-filter-key="${escapeHtml(grp.key)}"
                  data-filter-val="${escapeHtml(opt)}"
                  class="filter-chip px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-sky-50 transition">
                  ${escapeHtml(opt)}
                </button>`
                )
                .join("")}
            </div>
          </div>
        `;
      })
      .join("");

    root.innerHTML = `
      <header class="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-2xs">
        <div class="max-w-[1600px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <a href="index.html" class="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 shrink-0">
              <i class="fa-solid fa-arrow-left"></i><span>トップへ</span>
            </a>
            <h1 class="font-bold text-slate-900 text-sm sm:text-lg truncate">${escapeHtml(pageTitle)}</h1>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" id="openCsvBtn" class="px-2.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-bold text-slate-700">
              CSV
            </button>
            <button type="button" id="openNewFacilityBtn" class="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5">
              <i class="fa-solid fa-plus"></i><span>新規登録</span>
            </button>
          </div>
        </div>
      </header>

      <div class="max-w-[1600px] mx-auto flex flex-col lg:flex-row min-h-[calc(100vh-4rem)]">
        <aside class="w-full lg:w-80 xl:w-[340px] bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 space-y-3.5 shrink-0">
          <div class="flex items-center justify-between border-b border-slate-200 pb-2">
            <span class="font-bold text-sm text-slate-800"><i class="fa-solid fa-filter text-sky-600 mr-1"></i>絞り込み</span>
            <button type="button" id="resetFiltersBtn" class="text-xs text-slate-500 hover:text-rose-600 font-medium">条件クリア</button>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">フリーワード検索</label>
            <input type="text" id="searchInput" placeholder="事業所名・住所・特徴・備考..." class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm" />
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">地区・エリア</label>
              <input type="text" id="areaInput" placeholder="例：中央、滑石" class="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">車移動時間</label>
              <select id="driveTimeSelect" class="w-full px-2 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs">
                <option value="0">指定なし</option>
                <option value="15">15分以内</option>
                <option value="30">30分以内</option>
              </select>
            </div>
          </div>

          <div id="dynamicFiltersArea" class="space-y-2.5">${filterHtml}</div>
        </aside>

        <main class="flex-1 p-3 sm:p-6 min-w-0">
          <div class="bg-white rounded-xl border border-slate-200 p-3.5 mb-4 flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-baseline gap-1.5">
              <span id="resultCount" class="text-2xl font-bold text-sky-600 font-mono">0</span>
              <span class="text-xs text-slate-600 font-medium">件を表示中</span>
              <span class="text-xs text-slate-400">/ 対象 <span id="totalCategoryCount">0</span> 件</span>
            </div>
            <div class="flex items-center gap-2">
              <span id="driveCalcStatus" class="text-xs text-slate-500"></span>
              <select id="sortSelect" class="bg-slate-50 border border-slate-300 text-xs sm:text-sm rounded-lg px-2.5 py-1.5 font-medium">
                <option value="updated">更新日が新しい順</option>
                <option value="favorite">お気に入り優先</option>
                <option value="name">名称順</option>
                <option value="drive">車移動時間が短い順</option>
              </select>
            </div>
          </div>

          <div id="facilityContainer" class="grid grid-cols-1 xl:grid-cols-2 gap-4"></div>

          <div id="loadMoreWrap" class="hidden mt-5 text-center">
            <button type="button" id="loadMoreBtn" class="px-5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs sm:text-sm font-bold text-slate-700 shadow-2xs">
              残りの事業所を表示する（<span id="remainingCount">0</span>件）
            </button>
          </div>

          <div id="emptyState" class="hidden bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <p class="font-bold text-slate-800 mb-1">該当する事業所データがありません</p>
            <p class="text-xs text-slate-500">検索条件を変更するか、右上の「新規登録」から追加してください。</p>
          </div>
        </main>
      </div>

      <!-- 登録・編集モーダル -->
      <div id="facilityModal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 flex items-center justify-center p-2 sm:p-5">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <h2 id="facilityModalTitle" class="text-base sm:text-lg font-bold text-slate-900">事業所 新規登録</h2>
            <button type="button" id="closeFacilityModalBtn" class="p-1.5 text-slate-400 hover:text-slate-700"><i class="fa-solid fa-xmark text-lg"></i></button>
          </div>
          <form id="facilityForm" class="p-5 overflow-y-auto flex-1 space-y-4">
            <input type="hidden" id="editFacilityId" />
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">事業所名 <span class="text-rose-500">*</span></label>
                <input type="text" id="f_name" required class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">運営法人・備考</label>
                <input type="text" id="f_corp" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">地区・エリア</label>
                <input type="text" id="f_area" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">住所</label>
                <input type="text" id="f_address" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">電話番号</label>
                <input type="text" id="f_tel" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">FAX番号</label>
                <input type="text" id="f_fax" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">営業時間・診療時間</label>
                <input type="text" id="f_hours" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">定休日・休診日</label>
                <input type="text" id="f_holidays" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
            </div>

            <div id="schemaFormFields" class="space-y-3 pt-2 border-t border-slate-200"></div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">メモ・特記事項</label>
              <textarea id="f_memo" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"></textarea>
            </div>

            <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" id="cancelFacilityModalBtn" class="px-4 py-2 rounded-lg border border-slate-300 text-sm">キャンセル</button>
              <button type="submit" class="px-5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold">保存する</button>
            </div>
          </form>
        </div>
      </div>

      <!-- 詳細モーダル -->
      <div id="detailModal" class="hidden fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 flex items-center justify-center p-2 sm:p-5">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <h2 id="detailModalTitle" class="text-base sm:text-lg font-bold text-slate-900 truncate"></h2>
            <button type="button" id="closeDetailModalBtn" class="p-1.5 text-slate-400 hover:text-slate-700"><i class="fa-solid fa-xmark text-lg"></i></button>
          </div>
          <div id="detailModalBody" class="p-5 overflow-y-auto flex-1 space-y-3 text-xs sm:text-sm"></div>
        </div>
      </div>
    `;

    renderSchemaFormFields();
  }

  function renderSchemaFormFields() {
    const box = document.getElementById("schemaFormFields");
    if (!box) return;
    const fields = Array.isArray(SCHEMA.formFields) ? SCHEMA.formFields : [];

    box.innerHTML = fields
      .map((fld) => {
        const key = fld.key;
        const label = fld.label || key;
        const type = fld.type || "text";
        const opts = Array.isArray(fld.options) ? fld.options : [];

        if (type === "checkboxes") {
          return `
            <div>
              <label class="block text-xs font-bold text-slate-800 mb-1">${escapeHtml(label)}</label>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                ${opts
                  .map(
                    (o) => `
                  <label class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs cursor-pointer">
                    <input type="checkbox" name="cd_${escapeHtml(key)}" value="${escapeHtml(o)}" />
                    <span>${escapeHtml(o)}</span>
                  </label>`
                  )
                  .join("")}
              </div>
            </div>
          `;
        }

        if (type === "select") {
          return `
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(label)}</label>
              <select data-cd-key="${escapeHtml(key)}" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white">
                <option value="">-- 選択なし --</option>
                ${opts.map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join("")}
              </select>
            </div>
          `;
        }

        if (type === "minMaxManYen") {
          const minK = fld.minKey || `${key}Min`;
          const maxK = fld.maxKey || `${key}Max`;
          return `
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(label)}</label>
              <div class="grid grid-cols-2 gap-2">
                <input type="number" step="0.1" data-cd-key="${escapeHtml(minK)}" placeholder="${escapeHtml(fld.minPlaceholder || "最低（万円）")}" class="px-3 py-2 border border-slate-300 rounded-lg text-sm" />
                <input type="number" step="0.1" data-cd-key="${escapeHtml(maxK)}" placeholder="${escapeHtml(fld.maxPlaceholder || "最高（万円）")}" class="px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
            </div>
          `;
        }

        if (type === "custom_schedule") {
          return `
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(label)}</label>
              <div data-custom-field="${escapeHtml(key)}" data-field-key="${escapeHtml(key)}"></div>
            </div>
          `;
        }

        if (type === "textarea") {
          return `
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(label)}</label>
              <textarea data-cd-key="${escapeHtml(key)}" rows="2" placeholder="${escapeHtml(fld.placeholder || "")}" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"></textarea>
            </div>
          `;
        }

        return `
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(label)}</label>
            <input type="text" data-cd-key="${escapeHtml(key)}" placeholder="${escapeHtml(fld.placeholder || "")}" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
          </div>
        `;
      })
      .join("");
  }

  function matchesFilterGroups(item) {
    const groups = Array.isArray(SCHEMA.filterGroups) ? SCHEMA.filterGroups : [];
    const cd = item.customData || {};

    for (let i = 0; i < groups.length; i++) {
      const grp = groups[i];
      const selected = state.activeFilters[grp.key];
      if (!selected || selected.length === 0) continue;

      const rawVal = cd[grp.key];
      const itemVals = Array.isArray(rawVal)
        ? rawVal.map(String)
        : rawVal !== undefined && rawVal !== null && rawVal !== ""
          ? [String(rawVal)]
          : [];

      const mode = String(grp.mode || "AND").toUpperCase();
      if (mode === "OR") {
        const hit = selected.some((s) => itemVals.indexOf(s) !== -1);
        if (!hit) return false;
      } else {
        const allHit = selected.every((s) => itemVals.indexOf(s) !== -1);
        if (!allHit) return false;
      }
    }
    return true;
  }

  function runFilterAndRender(resetLimit = true) {
    if (resetLimit) {
      state.renderedCount = INITIAL_RENDER_LIMIT;
    }

    const categoryList = getCategoryFacilities();
    const kwTokens = state.keyword.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const areaKw = state.area.trim().toLowerCase();

    const filtered = categoryList.filter((item) => {
      if (!matchesFilterGroups(item)) return false;

      if (areaKw) {
        const areaHay = `${item.area || ""} ${item.address || ""}`.toLowerCase();
        if (areaHay.indexOf(areaKw) === -1) return false;
      }

      if (state.driveMaxMin > 0 && typeof window.getCachedDriveMinutes === "function") {
        const mins = window.getCachedDriveMinutes(item);
        if (typeof mins !== "number" || mins > state.driveMaxMin) return false;
      }

      if (kwTokens.length > 0) {
        const blob = item._searchBlob || buildSearchBlob(item);
        for (let i = 0; i < kwTokens.length; i++) {
          if (blob.indexOf(kwTokens[i]) === -1) return false;
        }
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (state.sortBy === "favorite" && a.favorite !== b.favorite) {
        return b.favorite ? 1 : -1;
      }
      if (state.sortBy === "name") {
        return (a.name || "").localeCompare(b.name || "", "ja");
      }
      if (state.sortBy === "drive" && typeof window.getCachedDriveMinutes === "function") {
        const ma = window.getCachedDriveMinutes(a);
        const mb = window.getCachedDriveMinutes(b);
        const va = typeof ma === "number" ? ma : 999999;
        const vb = typeof mb === "number" ? mb : 999999;
        if (va !== vb) return va - vb;
      }
      return (b.updatedAt || "").localeCompare(a.updatedAt || "");
    });

    state.filteredItems = filtered;
    renderCards();
  }

  function renderCards() {
    const totalEl = document.getElementById("totalCategoryCount");
    const countEl = document.getElementById("resultCount");
    const container = document.getElementById("facilityContainer");
    const emptyEl = document.getElementById("emptyState");
    const moreWrap = document.getElementById("loadMoreWrap");
    const remEl = document.getElementById("remainingCount");

    const categoryTotal = getCategoryFacilities().length;
    if (totalEl) totalEl.textContent = String(categoryTotal);
    if (countEl) countEl.textContent = String(state.filteredItems.length);

    if (!container) return;

    if (state.filteredItems.length === 0) {
      container.innerHTML = "";
      if (emptyEl) emptyEl.classList.remove("hidden");
      if (moreWrap) moreWrap.classList.add("hidden");
      return;
    }

    if (emptyEl) emptyEl.classList.add("hidden");

    const slice = state.filteredItems.slice(0, state.renderedCount);
    container.innerHTML = slice
      .map((item) => {
        const driveBadge = typeof window.getDriveTimeBadgeHtml === "function"
          ? window.getDriveTimeBadgeHtml(item)
          : "";
        return `
          <article class="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex flex-col justify-between gap-3">
            <div class="space-y-2">
              <div class="flex items-start justify-between gap-2">
                <h3 class="text-base font-bold text-slate-900 leading-snug">${escapeHtml(item.name)}</h3>
                <button type="button" onclick="window.__toggleFav('${escapeHtml(item.id)}')" class="text-lg shrink-0">
                  <i class="${item.favorite ? "fa-solid fa-star text-amber-400" : "fa-regular fa-star text-slate-300 hover:text-amber-400"}"></i>
                </button>
              </div>
              ${item.area || item.address ? `
                <div class="text-xs text-slate-600">
                  <i class="fa-solid fa-location-dot text-sky-600 mr-1"></i>
                  ${item.area ? `<span class="font-bold mr-1">[${escapeHtml(item.area)}]</span>` : ""}
                  <span>${escapeHtml(item.address || "")}</span>
                </div>
              ` : ""}
              ${item.tel ? `<div class="text-xs text-slate-600"><i class="fa-solid fa-phone text-slate-400 mr-1"></i>${escapeHtml(item.tel)}</div>` : ""}
              ${driveBadge}
            </div>
            <div class="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
              <span class="text-[11px] text-slate-400">${escapeHtml(item.updatedAt || "")}</span>
              <div class="flex items-center gap-1.5">
                <button type="button" onclick="window.__openDetail('${escapeHtml(item.id)}')" class="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold">詳細</button>
                <button type="button" onclick="window.__editItem('${escapeHtml(item.id)}')" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:border-sky-500 text-xs font-bold text-slate-700">編集</button>
                <button type="button" onclick="window.__deleteItem('${escapeHtml(item.id)}')" class="px-2 py-1.5 rounded-lg text-xs text-rose-600 hover:bg-rose-50">削除</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    const remaining = state.filteredItems.length - slice.length;
    if (moreWrap && remEl) {
      if (remaining > 0) {
        remEl.textContent = String(remaining);
        moreWrap.classList.remove("hidden");
      } else {
        moreWrap.classList.add("hidden");
      }
    }
  }

  function openFacilityModal(editId = null) {
    state.editingId = editId || null;
    const form = document.getElementById("facilityForm");
    if (form) form.reset();
    document.getElementById("editFacilityId").value = state.editingId || "";
    document.getElementById("facilityModalTitle").textContent = state.editingId ? "事業所 編集" : "事業所 新規登録";

    if (state.editingId) {
      const item = state.allBucketItems.find((x) => x.id === state.editingId);
      if (item) {
        document.getElementById("f_name").value = item.name || "";
        document.getElementById("f_corp").value = item.corp || "";
        document.getElementById("f_area").value = item.area || "";
        document.getElementById("f_address").value = item.address || "";
        document.getElementById("f_tel").value = item.tel || "";
        document.getElementById("f_fax").value = item.fax || "";
        document.getElementById("f_hours").value = item.hours || "";
        document.getElementById("f_holidays").value = item.holidays || "";
        document.getElementById("f_memo").value = item.memo || "";

        const cd = item.customData || {};
        document.querySelectorAll("#schemaFormFields [data-cd-key]").forEach((el) => {
          const k = el.getAttribute("data-cd-key");
          if (k && cd[k] !== undefined && cd[k] !== null) {
            el.value = String(cd[k]);
          }
        });
        Object.keys(cd).forEach((k) => {
          if (Array.isArray(cd[k])) {
            document.querySelectorAll(`input[name="cd_${k}"]`).forEach((cb) => {
              cb.checked = cd[k].indexOf(cb.value) !== -1;
            });
          }
        });
      }
    }

    document.getElementById("facilityModal").classList.remove("hidden");
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    const name = document.getElementById("f_name").value.trim();
    if (!name) return;

    const existing = state.editingId
      ? state.allBucketItems.find((x) => x.id === state.editingId)
      : null;

    const customData = existing && existing.customData ? { ...existing.customData } : {};
    const fields = Array.isArray(SCHEMA.formFields) ? SCHEMA.formFields : [];

    fields.forEach((fld) => {
      if (fld.type === "checkboxes") {
        const checked = Array.from(document.querySelectorAll(`input[name="cd_${fld.key}"]:checked`)).map(
          (cb) => cb.value
        );
        customData[fld.key] = checked;
      } else if (fld.type === "minMaxManYen") {
        const minK = fld.minKey || `${fld.key}Min`;
        const maxK = fld.maxKey || `${fld.key}Max`;
        const minEl = document.querySelector(`[data-cd-key="${minK}"]`);
        const maxEl = document.querySelector(`[data-cd-key="${maxK}"]`);
        if (minEl) customData[minK] = minEl.value;
        if (maxEl) customData[maxK] = maxEl.value;
      } else if (fld.type !== "custom_schedule") {
        const el = document.querySelector(`[data-cd-key="${fld.key}"]`);
        if (el) customData[fld.key] = el.value;
      }
    });

    const record = normalizeItem({
      ...(existing || {}),
      id: state.editingId || `fac_${BUCKET}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      serviceType: SERVICE_ID,
      name,
      corp: document.getElementById("f_corp").value.trim(),
      area: document.getElementById("f_area").value.trim(),
      address: document.getElementById("f_address").value.trim(),
      tel: document.getElementById("f_tel").value.trim(),
      fax: document.getElementById("f_fax").value.trim(),
      hours: document.getElementById("f_hours").value.trim(),
      holidays: document.getElementById("f_holidays").value.trim(),
      memo: document.getElementById("f_memo").value.trim(),
      favorite: existing ? Boolean(existing.favorite) : false,
      updatedAt: new Date().toISOString().split("T")[0],
      customData
    });

    if (existing) {
      const idx = state.allBucketItems.findIndex((x) => x.id === existing.id);
      if (idx !== -1) state.allBucketItems[idx] = record;
    } else {
      state.allBucketItems.unshift(record);
    }

    document.getElementById("facilityModal").classList.add("hidden");
    runFilterAndRender(true);
    await saveBucketToCloud();
  }

  window.__toggleFav = async (id) => {
    const item = state.allBucketItems.find((x) => x.id === id);
    if (!item) return;
    item.favorite = !item.favorite;
    runFilterAndRender(false);
    await saveBucketToCloud();
  };

  window.__editItem = (id) => openFacilityModal(id);

  window.__deleteItem = async (id) => {
    if (!confirm("この事業所データを削除しますか？")) return;
    state.allBucketItems = state.allBucketItems.filter((x) => x.id !== id);
    runFilterAndRender(false);
    await saveBucketToCloud();
  };

  window.__openDetail = (id) => {
    const item = state.allBucketItems.find((x) => x.id === id);
    if (!item) return;
    document.getElementById("detailModalTitle").textContent = item.name || "事業所詳細";

    const cd = item.customData || {};
    const fields = Array.isArray(SCHEMA.formFields) ? SCHEMA.formFields : [];
    const customRows = fields
      .map((fld) => {
        const val = cd[fld.key];
        if (val === undefined || val === null || val === "" || (Array.isArray(val) && val.length === 0)) {
          return "";
        }
        const text = Array.isArray(val) ? val.join("、") : String(val);
        return `<div><span class="font-bold text-slate-700">${escapeHtml(fld.shortLabel || fld.label || fld.key)}：</span><span class="text-slate-800 whitespace-pre-line">${escapeHtml(text)}</span></div>`;
      })
      .filter(Boolean)
      .join("");

    document.getElementById("detailModalBody").innerHTML = `
      <div class="space-y-2">
        ${item.corp ? `<div><span class="font-bold text-slate-700">法人・備考：</span>${escapeHtml(item.corp)}</div>` : ""}
        ${item.address ? `<div><span class="font-bold text-slate-700">住所：</span>${escapeHtml(item.address)}</div>` : ""}
        ${item.tel ? `<div><span class="font-bold text-slate-700">電話：</span>${escapeHtml(item.tel)}</div>` : ""}
        ${item.fax ? `<div><span class="font-bold text-slate-700">FAX：</span>${escapeHtml(item.fax)}</div>` : ""}
        ${item.hours ? `<div><span class="font-bold text-slate-700">営業時間・診療時間：</span>${escapeHtml(item.hours)}</div>` : ""}
        ${item.holidays ? `<div><span class="font-bold text-slate-700">定休日・休診日：</span>${escapeHtml(item.holidays)}</div>` : ""}
      </div>
      ${customRows ? `<div class="pt-3 border-t border-slate-200 space-y-1.5">${customRows}</div>` : ""}
      ${item.memo ? `<div class="pt-3 border-t border-slate-200"><div class="font-bold text-slate-700 mb-1">メモ</div><div class="whitespace-pre-line text-slate-700">${escapeHtml(item.memo)}</div></div>` : ""}
    `;
    document.getElementById("detailModal").classList.remove("hidden");
  };

  function bindEvents() {
    document.getElementById("openNewFacilityBtn")?.addEventListener("click", () => openFacilityModal(null));
    document.getElementById("closeFacilityModalBtn")?.addEventListener("click", () => {
      document.getElementById("facilityModal").classList.add("hidden");
    });
    document.getElementById("cancelFacilityModalBtn")?.addEventListener("click", () => {
      document.getElementById("facilityModal").classList.add("hidden");
    });
    document.getElementById("facilityForm")?.addEventListener("submit", handleFormSubmit);

    document.getElementById("closeDetailModalBtn")?.addEventListener("click", () => {
      document.getElementById("detailModal").classList.add("hidden");
    });

    document.getElementById("searchInput")?.addEventListener("input", (e) => {
      const val = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.keyword = val;
        runFilterAndRender(true);
      }, SEARCH_DEBOUNCE_MS);
    });

    document.getElementById("areaInput")?.addEventListener("input", (e) => {
      state.area = e.target.value;
      runFilterAndRender(true);
    });

    document.getElementById("driveTimeSelect")?.addEventListener("change", (e) => {
      state.driveMaxMin = Number(e.target.value || 0);
      runFilterAndRender(true);
    });

    document.getElementById("sortSelect")?.addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      runFilterAndRender(false);
    });

    document.getElementById("loadMoreBtn")?.addEventListener("click", () => {
      state.renderedCount += RENDER_STEP;
      renderCards();
    });

    document.getElementById("resetFiltersBtn")?.addEventListener("click", () => {
      state.keyword = "";
      state.area = "";
      state.driveMaxMin = 0;
      state.activeFilters = {};
      const sIn = document.getElementById("searchInput");
      const aIn = document.getElementById("areaInput");
      const dSel = document.getElementById("driveTimeSelect");
      if (sIn) sIn.value = "";
      if (aIn) aIn.value = "";
      if (dSel) dSel.value = "0";
      document.querySelectorAll(".filter-chip").forEach((btn) => {
        btn.classList.remove("bg-sky-600", "text-white", "border-sky-600");
        btn.classList.add("bg-white", "text-slate-700");
      });
      runFilterAndRender(true);
    });

    document.querySelectorAll(".filter-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-filter-key");
        const val = btn.getAttribute("data-filter-val");
        if (!key || !val) return;
        const arr = state.activeFilters[key] || [];
        const idx = arr.indexOf(val);
        const nextActive = idx === -1;
        if (nextActive) arr.push(val);
        else arr.splice(idx, 1);
        state.activeFilters[key] = arr;

        btn.classList.toggle("bg-sky-600", nextActive);
        btn.classList.toggle("text-white", nextActive);
        btn.classList.toggle("border-sky-600", nextActive);
        btn.classList.toggle("bg-white", !nextActive);
        btn.classList.toggle("text-slate-700", !nextActive);
        runFilterAndRender(true);
      });
    });

    document.getElementById("openCsvBtn")?.addEventListener("click", () => {
      const rows = state.filteredItems;
      if (!rows.length) {
        alert("出力対象のデータがありません。");
        return;
      }
      const headers = ["ID", "事業所名", "法人・備考", "地区", "住所", "電話", "FAX", "営業時間", "定休日", "更新日"];
      const csvLines = [
        headers.join(","),
        ...rows.map((r) =>
          [r.id, r.name, r.corp, r.area, r.address, r.tel, r.fax, r.hours, r.holidays, r.updatedAt]
            .map((v) => `"${String(v || "").replace(/"/g, '""')}"`)
            .join(",")
        )
      ];
      const blob = new Blob(["\uFEFF" + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `carenavi_${SERVICE_ID}_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderShell();
    bindEvents();
    syncBucketFromCloud(false);
  });
})();
