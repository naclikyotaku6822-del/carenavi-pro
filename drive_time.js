// =========================================================================
// ケアナビ Pro 自動車移動時間計算・距離絞り込みウィジェット (drive_time.js)
// ※ 絞り込みパネル内配置対応・GAS ?action=calcDriveTime 連携・15分/30分絞り込み
// =========================================================================
(function () {
  const ORIGIN_STORAGE_KEY = "carenavi_drive_origin_v1";
  const CACHE_STORAGE_KEY = "carenavi_drive_cache_v1";

  window.__driveCache = window.__driveCache || {};
  let activeMaxMinutes = null; // null | 15 | 30

  try {
    const savedCache = localStorage.getItem(CACHE_STORAGE_KEY);
    if (savedCache) {
      window.__driveCache = JSON.parse(savedCache) || {};
    }
  } catch (e) {
    window.__driveCache = {};
  }

  function saveDriveCache() {
    try {
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(window.__driveCache));
    } catch (e) {}
  }

  function getCacheKey(origin, destination) {
    return `${String(origin).trim()}__TO__${String(destination).trim()}`;
  }

  window.initDriveTimeWidget = function () {
    const mount = document.getElementById("driveTimeMount");
    if (!mount) return;

    const savedOrigin = localStorage.getItem(ORIGIN_STORAGE_KEY) || "";

    mount.innerHTML = `
      <div class="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3 space-y-2.5">
        <div class="flex items-center justify-between gap-1">
          <label class="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
            <i class="fa-solid fa-car-side text-indigo-600"></i>
            <span>車での移動時間（利用者宅から）</span>
          </label>
          <span id="driveCalcStatus" class="text-[10px] font-bold text-indigo-700"></span>
        </div>

        <div class="space-y-1.5">
          <input type="text" id="driveOriginInput" value="${escapeHtml(savedOrigin)}"
            placeholder="利用者宅の住所（例：長崎市茂里町1-1）"
            class="w-full px-2.5 py-2 bg-white border border-indigo-200 rounded-lg text-xs focus:border-indigo-500 outline-none" />
          <div class="flex items-center gap-1.5">
            <button type="button" id="calcDriveTimeBtn"
              class="flex-1 py-1.5 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1">
              <i class="fa-solid fa-route"></i><span>移動時間を計算</span>
            </button>
            <button type="button" id="clearDriveTimeBtn"
              class="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 text-xs font-medium">
              クリア
            </button>
          </div>
        </div>

        <div class="space-y-1.5 pt-0.5 border-t border-indigo-200/70">
          <div class="text-[11px] font-bold text-slate-700">移動時間で絞り込み:</div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-max-min="15"
              class="drive-min-chip px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-indigo-100 text-xs font-bold text-slate-700">
              車15分以内
            </button>
            <button type="button" data-max-min="30"
              class="drive-min-chip px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-indigo-100 text-xs font-bold text-slate-700">
              車30分以内
            </button>
          </div>
        </div>
      </div>
    `;

    const originInput = document.getElementById("driveOriginInput");
    document.getElementById("calcDriveTimeBtn").onclick = () => runBatchDriveCalc(originInput.value);
    originInput.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        runBatchDriveCalc(originInput.value);
      }
    });

    document.getElementById("clearDriveTimeBtn").onclick = () => {
      originInput.value = "";
      localStorage.removeItem(ORIGIN_STORAGE_KEY);
      activeMaxMinutes = null;
      document.querySelectorAll(".drive-min-chip").forEach(b => {
        b.classList.remove("bg-indigo-600", "text-white", "border-indigo-600");
        b.classList.add("bg-white", "text-slate-700", "border-slate-200");
      });
      const list = typeof window.getCategoryFacilities === "function" ? window.getCategoryFacilities() : [];
      list.forEach(item => { delete window.__driveCache[item.id]; });
      document.getElementById("driveCalcStatus").textContent = "";
      if (typeof window.applyFilters === "function") window.applyFilters();
    };

    document.querySelectorAll(".drive-min-chip").forEach(btn => {
      btn.onclick = () => {
        const min = Number(btn.dataset.maxMin);
        activeMaxMinutes = activeMaxMinutes === min ? null : min;
        document.querySelectorAll(".drive-min-chip").forEach(b => {
          const isSelected = Number(b.dataset.maxMin) === activeMaxMinutes;
          b.classList.toggle("bg-indigo-600", isSelected);
          b.classList.toggle("text-white", isSelected);
          b.classList.toggle("border-indigo-600", isSelected);
          b.classList.toggle("bg-white", !isSelected);
          b.classList.toggle("text-slate-700", !isSelected);
          b.classList.toggle("border-slate-200", !isSelected);
        });
        if (typeof window.applyFilters === "function") window.applyFilters();
      };
    });

    // リセットボタン押下時にも移動時間フィルタを解除できるようフックを公開
    window.__resetDriveFilterState = function () {
      activeMaxMinutes = null;
      document.querySelectorAll(".drive-min-chip").forEach(b => {
        b.classList.remove("bg-indigo-600", "text-white", "border-indigo-600");
        b.classList.add("bg-white", "text-slate-700", "border-slate-200");
      });
    };

    if (typeof window.getFilteredTargetFacilities === "function" && !window.__driveFilterWrapped) {
      const origFn = window.getFilteredTargetFacilities;
      window.getFilteredTargetFacilities = function () {
        const base = origFn();
        if (!activeMaxMinutes) return base;
        return base.filter(item => {
          const info = window.__driveCache?.[item.id];
          return info && typeof info.durationMin === "number" && info.durationMin <= activeMaxMinutes;
        });
      };
      window.__driveFilterWrapped = true;
    }

    if (savedOrigin) {
      restoreCachedTimesForOrigin(savedOrigin);
    }
  };

  function restoreCachedTimesForOrigin(origin) {
    const cleanOrigin = String(origin || "").trim();
    if (!cleanOrigin) return;
    const list = typeof window.getCategoryFacilities === "function" ? window.getCategoryFacilities() : [];
    let restored = 0;

    list.forEach(item => {
      if (!item || !item.address) return;
      const ck = getCacheKey(cleanOrigin, item.address);
      if (window.__driveCache[ck]) {
        window.__driveCache[item.id] = window.__driveCache[ck];
        restored++;
      }
    });

    if (restored > 0) {
      const statusEl = document.getElementById("driveCalcStatus");
      if (statusEl) statusEl.textContent = `計算済 ${restored}件`;
      if (typeof window.applyFilters === "function") window.applyFilters();
    }
  }

  async function runBatchDriveCalc(rawOrigin) {
    const CFG = window.CARENAVI_CONFIG || {};
    const origin = String(rawOrigin || "").trim();
    const statusEl = document.getElementById("driveCalcStatus");

    if (!origin) {
      if (statusEl) statusEl.textContent = "住所を入力してください";
      return;
    }
    if (!CFG.GAS_API_URL) {
      if (statusEl) statusEl.textContent = "API未設定";
      return;
    }

    localStorage.setItem(ORIGIN_STORAGE_KEY, origin);

    const targets = typeof window.getFilteredTargetFacilities === "function"
      ? window.getFilteredTargetFacilities()
      : (typeof window.getCategoryFacilities === "function" ? window.getCategoryFacilities() : []);

    const validTargets = targets.filter(item => item && String(item.address || "").trim());
    if (validTargets.length === 0) {
      if (statusEl) statusEl.textContent = "対象住所なし";
      return;
    }

    let done = 0;
    const total = validTargets.length;
    const CONCURRENCY = 4;
    let cursor = 0;

    async function worker() {
      while (cursor < validTargets.length) {
        const idx = cursor++;
        const item = validTargets[idx];
        const dest = String(item.address).trim();
        const ck = getCacheKey(origin, dest);

        if (window.__driveCache[ck]) {
          window.__driveCache[item.id] = window.__driveCache[ck];
          done++;
          if (statusEl) statusEl.textContent = `${done}/${total}件`;
          continue;
        }

        try {
          const url = `${CFG.GAS_API_URL}?action=calcDriveTime&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(dest)}`;
          const res = await fetch(url);
          const data = await res.json();
          if (data.status === "ok" && typeof data.durationSec === "number") {
            const info = {
              durationSec: data.durationSec,
              durationMin: Math.max(1, Math.round(data.durationSec / 60)),
              durationText: data.durationText || "",
              distanceKm: data.distanceKm || 0
            };
            window.__driveCache[ck] = info;
            window.__driveCache[item.id] = info;
          }
        } catch (err) {
          console.warn("移動時間計算エラー:", dest, err);
        } finally {
          done++;
          if (statusEl) statusEl.textContent = `${done}/${total}件`;
        }
      }
    }

    const workers = [];
    for (let i = 0; i < Math.min(CONCURRENCY, validTargets.length); i++) {
      workers.push(worker());
    }
    await Promise.all(workers);

    saveDriveCache();
    if (statusEl) statusEl.textContent = `完了(${done}件)`;

    const sortEl = document.getElementById("sortSelect");
    if (sortEl && sortEl.value === "updated") {
      sortEl.value = "drive";
    }
    if (typeof window.applyFilters === "function") {
      window.applyFilters();
    }
  }

  function escapeHtml(s) {
    return s == null ? "" : String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
})();
