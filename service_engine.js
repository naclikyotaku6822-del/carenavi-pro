// =========================================================================
// ケアナビ Pro サービス種別専用ページ共通エンジン (service_engine.js)
// =========================================================================
(function () {
  const CFG = window.CARENAVI_CONFIG;
  let allFacilities = [];
  let filterState = {
    keyword: "",
    favoriteOnly: false,
    mainAreas: [],
    customFilters: {}
  };

  document.addEventListener("DOMContentLoaded", async () => {
    const schema = window.PAGE_SCHEMA;
    if (!schema) return;

    renderPageShell(schema);
    loadLocalCache();
    initSidebarFilters(schema);
    initFormFields(schema);
    applyFilters();

    if (typeof window.initDriveTimeWidget === "function") {
      window.initDriveTimeWidget();
    }

    if (CFG.GAS_API_URL) {
      await syncFromCloud(false);
    }
  });

  function getServiceFacilities() {
    const schema = window.PAGE_SCHEMA;
    return allFacilities.filter(f => {
      const resolved = CFG.resolveService(f.serviceType);
      return resolved.sub.id === schema.serviceId;
    });
  }

  // drive_time.js 連携用フック
  window.getCategoryFacilities = getServiceFacilities;
  window.getAllFacilities = () => allFacilities;
  window.applyFilters = applyFilters;

  function loadLocalCache() {
    try {
      const f2 = localStorage.getItem(CFG.STORAGE_KEY);
      const f1 = localStorage.getItem(CFG.LEGACY_STORAGE_KEY);
      const merged = [];
      if (f2) merged.push(...JSON.parse(f2));
      if (f1) JSON.parse(f1).forEach(x => { if (!merged.some(m => m.id === x.id)) merged.push(x); });
      allFacilities = merged;
    } catch (e) { allFacilities = []; }
  }

  async function syncFromCloud(manual = false) {
    setSyncBadge("loading", "同期中...");
    try {
      const res = await fetch(`${CFG.GAS_API_URL}?t=${Date.now()}`, { cache: "no-store" });
      const data = await res.json();
      if (data.status === "ok" || data.status === "success") {
        if (Array.isArray(data.facilities)) {
          allFacilities = data.facilities;
          localStorage.setItem(CFG.STORAGE_KEY, JSON.stringify(allFacilities));
        }
        applyFilters();
        setSyncBadge("ok", "クラウド同期済");
        if (manual) showToast("最新データを取得しました");
      }
    } catch (e) {
      setSyncBadge("error", "オフライン");
    }
  }

  async function saveToCloud() {
    localStorage.setItem(CFG.STORAGE_KEY, JSON.stringify(allFacilities));
    if (!CFG.GAS_API_URL) return;
    setSyncBadge("loading", "保存中...");
    try {
      await fetch(CFG.GAS_API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ facilities: allFacilities })
      });
      setSyncBadge("ok", "クラウド保存済");
    } catch (e) {
      setSyncBadge("error", "保存エラー");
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

  function renderPageShell(schema) {
    const resolved = CFG.resolveService(schema.serviceId);
    const major = resolved.major;
    const sub = resolved.sub;

    const siblingTabs = major.services.map(s => {
      const active = s.id === sub.id;
      return `<a href="${s.page}" class="px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${active ? `${major.badgeBg} text-white shadow-2xs` : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'}">${escapeHtml(s.name)}</a>`;
    }).join("");

    document.getElementById("appRoot").innerHTML = `
      <header class="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-xs">
        <div class="max-w-[1600px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <a href="index.html" class="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 shrink-0">
              <i class="fa-solid fa-arrow-left"></i><span>トップへ</span>
            </a>
            <div class="w-9 h-9 rounded-xl ${major.badgeBg} text-white flex items-center justify-center shrink-0">
              <i class="fa-solid ${sub.icon}"></i>
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="text-xs font-bold ${major.colorText}">${escapeHtml(major.title)}</span>
                <span class="text-slate-300">/</span>
                <h1 class="font-bold text-slate-900 text-base sm:text-lg truncate">${escapeHtml(sub.name)}</h1>
              </div>
              <p class="hidden md:block text-xs text-slate-500 truncate">${escapeHtml(sub.desc)}</p>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button type="button" id="syncBtn" class="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-600 flex items-center gap-1.5">
              <i id="syncStatusIcon" class="fa-solid fa-cloud text-slate-400"></i>
              <span id="syncStatusText" class="hidden md:inline">確認中...</span>
            </button>
            <button type="button" id="openNewBtn" class="px-3.5 py-2 rounded-lg ${major.badgeBg} hover:opacity-90 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-xs">
              <i class="fa-solid fa-plus"></i><span>${escapeHtml(sub.name)}を新規登録</span>
            </button>
          </div>
        </div>

        <div class="bg-slate-50 border-t border-slate-200/80 px-3 sm:px-6 py-2 overflow-x-auto">
          <div class="max-w-[1600px] mx-auto flex items-center gap-1.5">
            <span class="text-[11px] font-bold text-slate-400 mr-1 shrink-0">${escapeHtml(major.title)}内切替:</span>
            ${siblingTabs}
          </div>
        </div>
      </header>

      <div class="max-w-[1600px] mx-auto flex flex-col lg:flex-row min-h-[calc(100vh-6rem)]">
        <aside id="filterSidebar" class="w-full lg:w-80 xl:w-[350px] bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 space-y-4 shrink-0">
          <div class="flex items-center justify-between border-b border-slate-200 pb-2.5">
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

          <!-- 利用者宅からの車移動時間パネル（drive_time.js が自動で描画） -->
          <div id="driveTimePanelSlot"></div>

          <div class="bg-amber-50/70 border border-amber-200 rounded-xl p-3">
            <label class="flex items-center justify-between cursor-pointer">
              <span class="text-xs font-bold text-slate-800"><i class="fa-solid fa-star text-amber-500 mr-1"></i>お気に入りのみ表示</span>
              <input type="checkbox" id="favoriteOnlyToggle" class="rounded text-amber-500 w-4 h-4">
            </label>
          </div>

          <div id="customFiltersContainer" class="space-y-4"></div>

          <!-- 主担当エリア絞り込み（複数選択可・OR検索） -->
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
            <label class="text-xs font-bold text-slate-800 flex items-center justify-between">
              <span class="flex items-center gap-1.5"><i class="fa-solid fa-map-location-dot ${major.colorText}"></i><span>主担当エリア</span></span>
              <span class="text-[10px] text-slate-400">複数選択可（いずれか一致）</span>
            </label>
            <div id="mainAreaFilters" class="grid grid-cols-2 gap-1.5"></div>
          </div>
        </aside>

        <main class="flex-1 p-4 sm:p-6 min-w-0">
          <div class="bg-white rounded-xl border border-slate-200 p-3.5 mb-4 flex items-center justify-between">
            <div class="flex items-baseline gap-1.5">
              <span id="resultCount" class="text-2xl font-bold ${major.colorText} font-mono">0</span>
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

          <div id="facilityContainer" class="grid grid-cols-1 xl:grid-cols-2 gap-4"></div>
          <div id="emptyState" class="hidden bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <p class="font-bold text-slate-800 mb-1">該当する「${escapeHtml(sub.name)}」の事業所がありません</p>
            <p class="text-xs text-slate-500 mb-4">絞り込みを解除するか、右上の新規登録ボタンから追加してください。</p>
          </div>
        </main>
      </div>

      <!-- 新規登録・編集モーダル -->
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
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">主担当エリア</label>
                <select id="formArea" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"></select>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">営業時間</label>
                <input type="text" id="formHours" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div class="sm:col-span-2">
                <label class="block text-xs font-bold text-slate-700 mb-1">所在地（住所 ※車移動時間の計算に使用）</label>
                <input type="text" id="formAddress" placeholder="例：長崎市〇〇町1-2-3" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div class="sm:col-span-2">
                <label class="block text-xs font-bold text-slate-700 mb-1">対応エリア（記述）</label>
                <input type="text" id="formAreaText" placeholder="例：長崎市全域（外海・琴海除く）、長与町・時津町" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">定休日</label>
                <input type="text" id="formHolidays" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </div>
            </div>

            <div id="customFormFieldsContainer" class="space-y-4 pt-2 border-t border-slate-200"></div>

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
      <div id="toastContainer" class="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none"></div>
    `;

    document.getElementById("syncBtn").onclick = () => syncFromCloud(true);
    document.getElementById("openNewBtn").onclick = () => openFormModal();
    document.getElementById("closeFormBtn").onclick = () => document.getElementById("formModal").classList.add("hidden");
    document.getElementById("cancelFormBtn").onclick = () => document.getElementById("formModal").classList.add("hidden");
    document.getElementById("searchInput").oninput = e => { filterState.keyword = e.target.value; applyFilters(); };
    document.getElementById("favoriteOnlyToggle").onchange = e => { filterState.favoriteOnly = e.target.checked; applyFilters(); };
    document.getElementById("sortSelect").onchange = () => applyFilters();
    document.getElementById("resetFilterBtn").onclick = resetAllFilters;
    document.getElementById("facilityForm").onsubmit = saveFacility;
  }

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
          <label class="text-xs font-bold text-slate-800">${escapeHtml(group.label)}</label>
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

    // 主担当エリアチップ初期化（複数選択可）
    const areaBox = document.getElementById("mainAreaFilters");
    areaBox.innerHTML = CFG.AREAS.slice(0, 19).map(a => `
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
    document.getElementById("formArea").innerHTML = CFG.AREAS.slice(0, 19).map(a => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join("");

    const container = document.getElementById("customFormFieldsContainer");
    container.innerHTML = (schema.formFields || []).map(field => {
      if (field.type === "checkboxes") {
        return `
          <div>
            <label class="block text-xs font-bold text-slate-800 mb-1.5">${escapeHtml(field.label)}</label>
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
            <label class="block text-xs font-bold text-slate-800 mb-1">${escapeHtml(field.label)}</label>
            <select data-custom-input="${escapeHtml(field.key)}" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white">
              <option value="">選択してください</option>
              ${field.options.map(opt => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`).join("")}
            </select>
          </div>
        `;
      }
      return `
        <div>
          <label class="block text-xs font-bold text-slate-800 mb-1">${escapeHtml(field.label)}</label>
          <input type="text" data-custom-input="${escapeHtml(field.key)}" placeholder="${escapeHtml(field.placeholder || '')}" class="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
        </div>
      `;
    }).join("");
  }

  function applyFilters() {
    const schema = window.PAGE_SCHEMA;
    const baseList = getServiceFacilities();
    const kw = filterState.keyword.trim().toLowerCase();

    const filtered = baseList.filter(item => {
      if (filterState.favoriteOnly && !item.favorite) return false;

      // 主担当エリア絞り込み（複数選択可・OR検索）
      if (filterState.mainAreas.length > 0 && !filterState.mainAreas.includes(item.area)) {
        return false;
      }

      const customData = item.customData || {};
      for (const group of (schema.filterGroups || [])) {
        const selected = filterState.customFilters[group.key] || [];
        if (selected.length === 0) continue;
        const itemVals = Array.isArray(customData[group.key]) ? customData[group.key] : (customData[group.key] ? [customData[group.key]] : []);
        const fallbackVals = [...itemVals, ...(item.medicalCares || []), ...(item.additions || [])];
        if (group.mode === "AND") {
          if (!selected.every(v => fallbackVals.includes(v))) return false;
        } else {
          if (!selected.some(v => fallbackVals.includes(v))) return false;
        }
      }

      if (typeof window.matchDriveTimeFilter === "function" && !window.matchDriveTimeFilter(item)) return false;

      if (kw) {
        const blob = [item.name, item.corp, item.phone, item.phone2, item.fax, item.address, item.area, item.areaText, item.contact, item.memo, JSON.stringify(customData)].join(" ").toLowerCase();
        if (!kw.split(/\s+/).every(k => blob.includes(k))) return false;
      }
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

    const container = document.getElementById("facilityContainer");
    const empty = document.getElementById("emptyState");
    if (filtered.length === 0) {
      container.innerHTML = "";
      empty.classList.remove("hidden");
      return;
    }
    empty.classList.add("hidden");
    container.innerHTML = filtered.map(item => renderCard(item, schema)).join("");
  }

  function renderCard(item, schema) {
    const resolved = CFG.resolveService(schema.serviceId);
    const customData = item.customData || {};
    const badges = [];
    (schema.formFields || []).forEach(f => {
      const val = customData[f.key];
      if (Array.isArray(val)) val.forEach(v => badges.push(v));
      else if (val) badges.push(`${f.shortLabel || f.label}: ${val}`);
    });

    const driveBadgeHtml = typeof window.renderDriveTimeBadge === "function"
      ? window.renderDriveTimeBadge(item)
      : "";

    return `
      <article class="bg-white rounded-2xl border border-slate-200 hover:border-teal-400 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden">
        <div>
          <div class="h-1.5 w-full ${resolved.sub.bar}"></div>
          <div class="p-4 sm:p-5">
            <div class="flex items-start justify-between gap-2 mb-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="px-2.5 py-0.5 rounded-md text-xs font-bold border ${resolved.sub.badge}">${escapeHtml(resolved.sub.name)}</span>
                ${item.area ? `<span class="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">${escapeHtml(item.area)}</span>` : ""}
                ${driveBadgeHtml}
              </div>
              <button type="button" onclick="window.__toggleFav('${item.id}')" class="text-lg">
                <i class="${item.favorite ? 'fa-solid fa-star text-amber-400' : 'fa-regular fa-star text-slate-300'}"></i>
              </button>
            </div>
            <h3 class="text-base sm:text-lg font-bold text-slate-900 mb-0.5">${escapeHtml(item.name)}</h3>
            <div class="text-xs text-slate-500 mb-3">${escapeHtml(item.corp || "")} ${item.code ? `<span class="font-mono ml-2">${escapeHtml(item.code)}</span>` : ""}</div>

            <div class="bg-slate-50 rounded-xl p-2.5 border border-slate-200/80 mb-3 text-xs grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <div>TEL1: <strong class="font-mono text-sm text-teal-700">${escapeHtml(item.phone)}</strong></div>
              ${item.phone2 ? `<div>TEL2: <strong class="font-mono text-sm text-teal-700">${escapeHtml(item.phone2)}</strong></div>` : ""}
              <div>FAX: <strong class="font-mono text-sm text-slate-700">${escapeHtml(item.fax || "-")}</strong></div>
              <div class="text-slate-600">窓口: ${escapeHtml(item.contact || "未設定")}</div>
              <div class="sm:col-span-2 text-slate-600 truncate"><i class="fa-solid fa-location-dot text-slate-400 mr-1"></i>${escapeHtml(item.address || "住所未登録")}</div>
              ${item.areaText ? `<div class="sm:col-span-2 text-slate-600">対応エリア: ${escapeHtml(item.areaText)}</div>` : ""}
              ${item.hours ? `<div class="sm:col-span-2 text-slate-600">営業: ${escapeHtml(item.hours)}</div>` : ""}
            </div>

            ${badges.length ? `<div class="flex flex-wrap gap-1 mb-3">${badges.map(b => `<span class="px-2 py-0.5 rounded text-[11px] font-medium bg-teal-50 text-teal-800 border border-teal-200">${escapeHtml(b)}</span>`).join("")}</div>` : ""}
            ${item.memo ? `<div class="bg-amber-50/80 border border-amber-200 rounded-lg px-3 py-2 text-xs text-slate-700">${escapeHtml(item.memo)}</div>` : ""}
          </div>
        </div>
        <div class="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <span class="text-[11px] text-slate-400">更新: ${escapeHtml(item.updatedAt || "-")}</span>
          <div class="flex items-center gap-2">
            <button type="button" onclick="window.__deleteFac('${item.id}')" class="px-2.5 py-1 rounded text-xs text-rose-600 hover:bg-rose-50">削除</button>
            <button type="button" onclick="window.__editFac('${item.id}')" class="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:border-teal-500">編集する</button>
          </div>
        </div>
      </article>
    `;
  }

  function openFormModal(editId = null) {
    const schema = window.PAGE_SCHEMA;
    document.getElementById("facilityForm").reset();
    document.getElementById("formId").value = editId || "";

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
      document.getElementById("formArea").value = item.area || CFG.AREAS[0];
      document.getElementById("formAddress").value = item.address || "";
      document.getElementById("formAreaText").value = item.areaText || (Array.isArray(item.areas) && item.areas.length > 1 ? item.areas.join("、") : "");
      document.getElementById("formHours").value = item.hours || "";
      document.getElementById("formHolidays").value = item.holidays || "";
      document.getElementById("formMemo").value = item.memo || "";

      const customData = item.customData || {};
      (schema.formFields || []).forEach(field => {
        if (field.type === "checkboxes") {
          const vals = Array.isArray(customData[field.key]) ? customData[field.key] : (customData[field.key] ? [customData[field.key]] : []);
          document.querySelectorAll(`input[data-custom-field="${field.key}"]`).forEach(c => c.checked = vals.includes(c.value));
        } else {
          const el = document.querySelector(`[data-custom-input="${field.key}"]`);
          if (el) el.value = customData[field.key] || "";
        }
      });
    } else {
      document.getElementById("formModalTitle").textContent = `${CFG.resolveService(schema.serviceId).sub.name} 新規登録`;
    }
    document.getElementById("formModal").classList.remove("hidden");
  }

  async function saveFacility(e) {
    e.preventDefault();
    const schema = window.PAGE_SCHEMA;
    const id = document.getElementById("formId").value;
    const mainArea = document.getElementById("formArea").value;
    const areaText = document.getElementById("formAreaText").value.trim();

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
      id: id || "fac_" + Date.now(),
      serviceType: schema.serviceId,
      name: document.getElementById("formName").value.trim(),
      corp: document.getElementById("formCorp").value.trim(),
      code: document.getElementById("formCode").value.trim(),
      phone: document.getElementById("formPhone").value.trim(),
      phone2: document.getElementById("formPhone2").value.trim(),
      fax: document.getElementById("formFax").value.trim(),
      contact: document.getElementById("formContact").value.trim(),
      area: mainArea,
      areas: [mainArea],
      areaText: areaText,
      address: document.getElementById("formAddress").value.trim(),
      hours: document.getElementById("formHours").value.trim(),
      holidays: document.getElementById("formHolidays").value.trim(),
      memo: document.getElementById("formMemo").value.trim(),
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

    document.getElementById("formModal").classList.add("hidden");
    applyFilters();
    await saveToCloud();
    showToast("保存しました");
  }

  function resetAllFilters() {
    filterState = { keyword: "", favoriteOnly: false, mainAreas: [], customFilters: {} };
    document.getElementById("searchInput").value = "";
    document.getElementById("favoriteOnlyToggle").checked = false;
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
    await saveToCloud();
  };
  window.__editFac = id => openFormModal(id);
  window.__deleteFac = async id => {
    if (!confirm("この事業所を削除しますか？")) return;
    allFacilities = allFacilities.filter(x => x.id !== id);
    applyFilters();
    await saveToCloud();
    showToast("削除しました");
  };

  function showToast(msg) {
    const el = document.createElement("div");
    el.className = "bg-teal-800 text-white px-4 py-3 rounded-xl shadow-lg text-xs sm:text-sm font-medium";
    el.textContent = msg;
    document.getElementById("toastContainer").appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }

  function escapeHtml(s) {
    return s == null ? "" : String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
})();
