// =========================================================================
// ケアナビ Pro 利用者宅からの車移動時間 計算＆絞り込みモジュール (drive_time.js)
// =========================================================================
(function () {
  const HOME_ADDR_KEY = "carenavi_user_home_address_v1";
  const CACHE_KEY = "carenavi_drive_time_cache_v1";
  let driveFilterRange = "all"; // "all" | "15" | "30"
  let driveCache = {};

  try {
    const saved = localStorage.getItem(CACHE_KEY);
    if (saved) driveCache = JSON.parse(saved);
  } catch (e) { driveCache = {}; }

  function normalizeAddr(s) {
    return String(s || "").replace(/[\s ]+/g, "").trim();
  }

  function getHomeAddress() {
    return (localStorage.getItem(HOME_ADDR_KEY) || "").trim();
  }

  function getCacheKey(homeAddr, destAddr) {
    return `${normalizeAddr(homeAddr)}__${normalizeAddr(destAddr)}`;
  }

  // GASのあらゆるレスポンス形式から「分（数値）」を抽出
  function extractMinutes(data) {
    if (!data || typeof data !== "object") return null;
    const raw =
      data.minutes ??
      data.durationMinutes ??
      data.driveMinutes ??
      data.time ??
      (data.result && (data.result.minutes ?? data.result.durationMinutes));

    if (typeof raw === "number" && !Number.isNaN(raw)) {
      return Math.max(1, Math.round(raw));
    }
    if (typeof raw === "string") {
      const m = raw.match(/(\d+(?:\.\d+)?)/);
      if (m) return Math.max(1, Math.round(Number(m[1])));
    }
    // 秒数（durationSeconds / durationValue）で返ってきた場合
    const sec = data.durationSeconds ?? data.durationValue ?? (data.result && data.result.durationSeconds);
    if (typeof sec === "number" && sec > 0) {
      return Math.max(1, Math.round(sec / 60));
    }
    return null;
  }

  window.getDriveMinutes = function (facility) {
    const home = getHomeAddress();
    const dest = (facility && facility.address || "").trim();
    if (!home || !dest) return null;
    const entry = driveCache[getCacheKey(home, dest)];
    return entry && typeof entry.minutes === "number" ? entry.minutes : null;
  };

  window.renderDriveTimeBadge = function (facility) {
    const mins = window.getDriveMinutes(facility);
    if (mins === null) return "";
    const color = mins <= 15
      ? "bg-emerald-50 text-emerald-800 border-emerald-300"
      : mins <= 30
        ? "bg-sky-50 text-sky-800 border-sky-300"
        : "bg-slate-100 text-slate-700 border-slate-300";
    return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold border ${color} inline-flex items-center gap-1">
      <i class="fa-solid fa-car-side"></i><span>約${mins}分</span>
    </span>`;
  };

  window.matchDriveTimeFilter = function (facility) {
    if (driveFilterRange === "all") return true;
    const mins = window.getDriveMinutes(facility);
    if (mins === null) return false;
    return mins <= Number(driveFilterRange);
  };

  window.resetDriveTimeFilter = function () {
    driveFilterRange = "all";
    updateRangeButtons();
  };

  function updateRangeButtons() {
    document.querySelectorAll(".dt-range-btn").forEach(btn => {
      const active = btn.dataset.range === driveFilterRange;
      btn.classList.toggle("bg-teal-600", active);
      btn.classList.toggle("text-white", active);
      btn.classList.toggle("border-teal-600", active);
      btn.classList.toggle("bg-white", !active);
      btn.classList.toggle("text-slate-700", !active);
    });
  }

  window.initDriveTimeWidget = function () {
    const slot = document.getElementById("driveTimePanelSlot") || document.getElementById("filterSidebar");
    if (!slot || document.getElementById("driveTimeWidgetBox")) return;

    const box = document.createElement("div");
    box.id = "driveTimeWidgetBox";
    box.className = "bg-sky-50/70 border border-sky-200 rounded-xl p-3 space-y-2.5";
    box.innerHTML = `
      <div class="flex items-center justify-between gap-1">
        <label class="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <i class="fa-solid fa-car-side text-sky-600"></i>
          <span>利用者宅からの車移動時間</span>
        </label>
        <span id="dtStatusLabel" class="text-[11px] font-bold text-sky-700"></span>
      </div>
      <div class="flex gap-1.5">
        <input type="text" id="dtHomeAddressInput" value="${escapeAttr(getHomeAddress())}"
          placeholder="利用者宅の住所（例：長崎市大浦町...）"
          class="flex-1 min-w-0 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs" />
        <button type="button" id="dtCalcBtn"
          class="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shrink-0">
          計算
        </button>
      </div>
      <div class="grid grid-cols-3 gap-1.5">
        <button type="button" data-range="all" class="dt-range-btn px-2 py-1.5 rounded-lg border border-teal-600 bg-teal-600 text-white text-xs font-bold">すべて</button>
        <button type="button" data-range="15" class="dt-range-btn px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-bold">15分以内</button>
        <button type="button" data-range="30" class="dt-range-btn px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-bold">30分以内</button>
      </div>
      <p id="dtDebugMsg" class="hidden text-[11px] text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-2 leading-snug"></p>
    `;

    if (slot.id === "driveTimePanelSlot") {
      slot.appendChild(box);
    } else {
      slot.insertBefore(box, slot.children[2] || null);
    }

    document.getElementById("dtHomeAddressInput").addEventListener("input", e => {
      localStorage.setItem(HOME_ADDR_KEY, e.target.value.trim());
    });

    document.getElementById("dtHomeAddressInput").addEventListener("change", e => {
      localStorage.setItem(HOME_ADDR_KEY, e.target.value.trim());
      if (typeof window.applyFilters === "function") window.applyFilters();
    });

    document.getElementById("dtCalcBtn").addEventListener("click", calculateAllDriveTimes);

    box.querySelectorAll(".dt-range-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        driveFilterRange = btn.dataset.range;
        updateRangeButtons();
        if (typeof window.applyFilters === "function") window.applyFilters();
      });
    });
  };

  async function calculateAllDriveTimes() {
    const input = document.getElementById("dtHomeAddressInput");
    const status = document.getElementById("dtStatusLabel");
    const debugEl = document.getElementById("dtDebugMsg");
    debugEl.classList.add("hidden");
    debugEl.textContent = "";

    const home = (input.value || "").trim();
    if (!home) {
      alert("利用者宅の住所を入力してください。");
      return;
    }
    localStorage.setItem(HOME_ADDR_KEY, home);

    const list = typeof window.getCategoryFacilities === "function"
      ? window.getCategoryFacilities()
      : (typeof window.getAllFacilities === "function" ? window.getAllFacilities() : []);

    const targets = list.filter(f => (f.address || "").trim());
    if (targets.length === 0) {
      status.textContent = "住所あり0件";
      debugEl.textContent = "表示中の事業所に「所在地（住所）」が登録されていません。編集画面から住所を入力してください。";
      debugEl.classList.remove("hidden");
      return;
    }

    const gasUrl = (window.CARENAVI_CONFIG && window.CARENAVI_CONFIG.GAS_API_URL) || window.GAS_URL;
    status.textContent = `計算中 (0/${targets.length})...`;

    let successCount = 0;
    let lastErrorReason = "";

    for (let i = 0; i < targets.length; i++) {
      const dest = targets[i].address.trim();
      const key = getCacheKey(home, dest);

      if (driveCache[key] && typeof driveCache[key].minutes === "number") {
        successCount++;
      } else {
        try {
          const url = `${gasUrl}?action=calcDriveTime&origin=${encodeURIComponent(home)}&destination=${encodeURIComponent(dest)}&t=${Date.now()}`;
          const res = await fetch(url, { cache: "no-store" });
          const data = await res.json();
          const mins = extractMinutes(data);

          if (mins !== null) {
            driveCache[key] = { minutes: mins, updatedAt: Date.now() };
            localStorage.setItem(CACHE_KEY, JSON.stringify(driveCache));
            successCount++;
          } else if (Array.isArray(data.facilities)) {
            lastErrorReason = "GASのdoGetに action=calcDriveTime の処理が未反映です（GASコードの更新・新バージョンデプロイが必要です）。";
          } else {
            lastErrorReason = data.message || data.error || `時間データ取得不可（応答: ${JSON.stringify(data).slice(0, 80)}）`;
          }
        } catch (e) {
          lastErrorReason = `通信エラー: ${e.message}`;
        }
      }

      status.textContent = `計算中 (${i + 1}/${targets.length})...`;
      if (typeof window.applyFilters === "function") window.applyFilters();
    }

    if (successCount > 0) {
      status.textContent = `完了 (${successCount}/${targets.length}件)`;
    } else {
      status.textContent = "取得0件";
      debugEl.textContent = lastErrorReason || "移動時間を取得できませんでした。住所表記を確認してください。";
      debugEl.classList.remove("hidden");
    }
  }

  function escapeAttr(s) {
    return String(s || "").replace(/"/g, "&quot;");
  }

  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => window.initDriveTimeWidget(), 50);
  });
})();