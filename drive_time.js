// =========================================================================
// ケアナビ Pro Google Maps 車移動時間計算・絞り込みモジュール (drive_time.js)
// =========================================================================
(function () {
  const CFG = window.CARENAVI_CONFIG || window.CARE_NAVI_CONFIG || {};
  const ORIGIN_STORAGE_KEY = "carenavi_client_origin_v1";
  const CACHE_STORAGE_KEY = "carenavi_drive_cache_v1";

  let originAddress = localStorage.getItem(ORIGIN_STORAGE_KEY) || "";
  let maxMinutesFilter = "all"; // "all" | "15" | "30"
  let driveCache = loadDriveCache();
  let isCalculating = false;

  function loadDriveCache() {
    try {
      const raw = localStorage.getItem(CACHE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveDriveCache() {
    try {
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(driveCache));
    } catch (e) {
      console.warn("移動時間キャッシュ保存エラー:", e);
    }
  }

  function normalizeAddrKey(addr) {
    return String(addr || "")
      .replace(/[！-～]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
      .replace(/[\s ]/g, "")
      .trim();
  }

  function buildCacheKey(origin, dest) {
    return `${normalizeAddrKey(origin)}=>${normalizeAddrKey(dest)}`;
  }

  // 指定事業所の車移動時間（分）を取得（未計算時は null）
  window.getDriveMinutes = function (item) {
    if (!originAddress || !item || !item.address) return null;
    const key = buildCacheKey(originAddress, item.address);
    const entry = driveCache[key];
    if (!entry || typeof entry.minutes !== "number") return null;
    return entry.minutes;
  };

  // 絞り込み判定（15分以内 / 30分以内）
  window.matchDriveTimeFilter = function (item) {
    if (maxMinutesFilter === "all") return true;
    const limit = parseInt(maxMinutesFilter, 10);
    if (isNaN(limit)) return true;
    const mins = window.getDriveMinutes(item);
    if (mins === null) return false;
    return mins <= limit;
  };

  // カード内の移動時間バッジHTML
  window.renderDriveTimeBadge = function (item) {
    if (!originAddress || !item || !item.address) return "";
    const key = buildCacheKey(originAddress, item.address);
    const entry = driveCache[key];
    if (!entry || typeof entry.minutes !== "number") return "";

    const mins = entry.minutes;
    const distText = entry.distanceText ? ` / ${escapeHtml(entry.distanceText)}` : "";
    let colorClass = "bg-slate-100 text-slate-700 border-slate-300";
    if (mins <= 15) {
      colorClass = "bg-emerald-50 text-emerald-800 border-emerald-300";
    } else if (mins <= 30) {
      colorClass = "bg-sky-50 text-sky-800 border-sky-300";
    } else {
      colorClass = "bg-amber-50 text-amber-800 border-amber-300";
    }

    return `<span class="px-2 py-0.5 rounded text-[11px] font-bold border ${colorClass} inline-flex items-center gap-1" title="利用者宅からの車移動目安">
      <i class="fa-solid fa-car text-[10px]"></i><span>約${mins}分${distText}</span>
    </span>`;
  };

  // 現在の絞り込み条件（主担当エリア等）に合致する事業所リストを取得
  function getTargetListForCalculation() {
    if (typeof window.getFilteredTargetFacilities === "function") {
      return window.getFilteredTargetFacilities();
    }
    if (typeof window.getCategoryFacilities === "function") {
      return window.getCategoryFacilities();
    }
    return [];
  }

  // 計算対象件数プレビューの更新
  window.updateDriveTargetPreview = function () {
    const infoEl = document.getElementById("driveTargetPreview");
    if (!infoEl) return;

    const targets = getTargetListForCalculation();
    const withAddr = targets.filter(item => item && String(item.address || "").trim() !== "");

    if (!originAddress) {
      infoEl.innerHTML = `現在の絞り込み該当: <strong>${targets.length}</strong> 件（住所あり ${withAddr.length} 件）`;
      return;
    }

    const uncached = withAddr.filter(item => {
      const key = buildCacheKey(originAddress, item.address);
      return !driveCache[key] || typeof driveCache[key].minutes !== "number";
    });

    infoEl.innerHTML = `現在の絞り込み該当: <strong>${targets.length}</strong> 件（うち未計算: <strong class="text-teal-700">${uncached.length}</strong> 件）`;
  };

  // サイドバー内のパネル初期化
  window.initDriveTimeWidget = function () {
    const slot = document.getElementById("driveTimePanelSlot");
    if (!slot) return;

    slot.innerHTML = `
      <div class="bg-sky-50/70 border border-sky-200 rounded-xl p-3 space-y-2.5">
        <div class="flex items-center justify-between">
          <label class="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <i class="fa-solid fa-car text-sky-600"></i>
            <span>利用者宅からの車移動時間</span>
          </label>
          ${originAddress ? `<button type="button" id="clearOriginAddrBtn" class="text-[10px] text-rose-600 hover:underline font-bold">住所クリア</button>` : ""}
        </div>

        <div class="space-y-1.5">
          <input type="text" id="clientOriginInput" value="${escapeHtml(originAddress)}"
            placeholder="利用者宅の住所を入力（例：長崎市〇〇町1-2）"
            class="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs" />

          <div id="driveTargetPreview" class="text-[11px] text-slate-600 bg-white/80 border border-sky-100 rounded-lg px-2 py-1"></div>

          <button type="button" id="calcDriveTimeBtn"
            class="w-full py-1.5 px-3 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition">
            <i class="fa-solid fa-route"></i>
            <span id="calcDriveTimeBtnLabel">絞り込み中の事業所の移動時間を計算</span>
          </button>
        </div>

        <div id="driveCalcProgressBox" class="hidden text-[11px] text-sky-900 bg-white border border-sky-200 rounded-lg px-2.5 py-1.5 font-medium"></div>

        <div class="pt-1 border-t border-sky-200/70">
          <div class="text-[11px] font-bold text-slate-700 mb-1">移動時間で絞り込み</div>
          <div class="grid grid-cols-3 gap-1">
            <button type="button" data-drive-limit="all"
              class="drive-limit-btn py-1 rounded-lg border text-xs font-bold transition ${maxMinutesFilter === 'all' ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-slate-700 border-slate-200'}">
              すべて
            </button>
            <button type="button" data-drive-limit="15"
              class="drive-limit-btn py-1 rounded-lg border text-xs font-bold transition ${maxMinutesFilter === '15' ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-slate-700 border-slate-200'}">
              15分以内
            </button>
            <button type="button" data-drive-limit="30"
              class="drive-limit-btn py-1 rounded-lg border text-xs font-bold transition ${maxMinutesFilter === '30' ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-slate-700 border-slate-200'}">
              30分以内
            </button>
          </div>
        </div>
      </div>
    `;

    const originInput = document.getElementById("clientOriginInput");
    const calcBtn = document.getElementById("calcDriveTimeBtn");
    const clearBtn = document.getElementById("clearOriginAddrBtn");

    originInput.addEventListener("change", () => {
      originAddress = originInput.value.trim();
      localStorage.setItem(ORIGIN_STORAGE_KEY, originAddress);
      window.updateDriveTargetPreview();
      if (typeof window.applyFilters === "function") window.applyFilters();
    });

    if (clearBtn) {
      clearBtn.onclick = () => {
        originAddress = "";
        originInput.value = "";
        localStorage.removeItem(ORIGIN_STORAGE_KEY);
        maxMinutesFilter = "all";
        window.initDriveTimeWidget();
        if (typeof window.applyFilters === "function") window.applyFilters();
      };
    }

    calcBtn.onclick = async () => {
      originAddress = originInput.value.trim();
      if (!originAddress) {
        alert("利用者宅の住所を入力してください。");
        originInput.focus();
        return;
      }
      localStorage.setItem(ORIGIN_STORAGE_KEY, originAddress);
      await calculateDriveTimesForFiltered();
    };

    slot.querySelectorAll(".drive-limit-btn").forEach(btn => {
      btn.onclick = () => {
        const val = btn.dataset.driveLimit;
        if (val !== "all" && !originAddress) {
          alert("先に利用者宅の住所を入力し、移動時間を計算してください。");
          originInput.focus();
          return;
        }
        maxMinutesFilter = val;
        slot.querySelectorAll(".drive-limit-btn").forEach(b => {
          const active = b.dataset.driveLimit === maxMinutesFilter;
          b.classList.toggle("bg-sky-600", active);
          b.classList.toggle("text-white", active);
          b.classList.toggle("border-sky-600", active);
          b.classList.toggle("bg-white", !active);
          b.classList.toggle("text-slate-700", !active);
          b.classList.toggle("border-slate-200", !active);
        });
        if (typeof window.applyFilters === "function") window.applyFilters();
      };
    });

    window.updateDriveTargetPreview();
  };

  window.resetDriveTimeFilter = function () {
    maxMinutesFilter = "all";
    const slot = document.getElementById("driveTimePanelSlot");
    if (!slot) return;
    slot.querySelectorAll(".drive-limit-btn").forEach(b => {
      const active = b.dataset.driveLimit === "all";
      b.classList.toggle("bg-sky-600", active);
      b.classList.toggle("text-white", active);
      b.classList.toggle("border-sky-600", active);
      b.classList.toggle("bg-white", !active);
      b.classList.toggle("text-slate-700", !active);
      b.classList.toggle("border-slate-200", !active);
    });
    window.updateDriveTargetPreview();
  };

  // 絞り込み該当事業所のうち未計算の住所のみをバッチ送信して計算
  async function calculateDriveTimesForFiltered() {
    if (isCalculating) return;
    const gasUrl = CFG.GAS_API_URL || window.GAS_URL;
    if (!gasUrl) {
      alert("GASの接続URLが設定されていません。");
      return;
    }

    const targets = getTargetListForCalculation();
    const withAddr = targets.filter(item => item && String(item.address || "").trim() !== "");

    if (!withAddr.length) {
      alert("現在の絞り込み条件に該当する（住所登録済みの）事業所がありません。");
      return;
    }

    // 重複住所をまとめつつ、未計算の住所だけを抽出
    const uncachedAddrSet = new Set();
    withAddr.forEach(item => {
      const dest = String(item.address).trim();
      const key = buildCacheKey(originAddress, dest);
      if (!driveCache[key] || typeof driveCache[key].minutes !== "number") {
        uncachedAddrSet.add(dest);
      }
    });

    const uncachedDestinations = Array.from(uncachedAddrSet);
    const progressBox = document.getElementById("driveCalcProgressBox");
    const calcBtn = document.getElementById("calcDriveTimeBtn");

    if (uncachedDestinations.length === 0) {
      if (progressBox) {
        progressBox.textContent = `絞り込み該当 ${withAddr.length} 件はすべて計算済みです。`;
        progressBox.classList.remove("hidden");
      }
      if (typeof window.applyFilters === "function") window.applyFilters();
      return;
    }

    isCalculating = true;
    if (calcBtn) calcBtn.disabled = true;
    if (progressBox) {
      progressBox.classList.remove("hidden");
      progressBox.textContent = `絞り込み該当の未計算 ${uncachedDestinations.length} 件を計算中...`;
    }

    const BATCH_SIZE = 15;
    let processed = 0;

    try {
      for (let i = 0; i < uncachedDestinations.length; i += BATCH_SIZE) {
        const batch = uncachedDestinations.slice(i, i + BATCH_SIZE);
        if (progressBox) {
          progressBox.textContent = `計算中... (${processed} / ${uncachedDestinations.length} 件完了)`;
        }

        const res = await fetch(gasUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: "calcDriveTime",
            origin: originAddress,
            destinations: batch
          })
        });

        const data = await res.json();
        const results = data.results || data.data || [];

        if (Array.isArray(results)) {
          results.forEach((r, idx) => {
            const destAddr = r.destination || batch[idx];
            if (!destAddr) return;
            const mins = typeof r.minutes === "number"
              ? r.minutes
              : (typeof r.durationSeconds === "number" ? Math.round(r.durationSeconds / 60) : null);

            if (mins !== null && !isNaN(mins)) {
              const key = buildCacheKey(originAddress, destAddr);
              driveCache[key] = {
                minutes: mins,
                distanceText: r.distanceText || "",
                updatedAt: Date.now()
              };
            }
          });
        } else if (results && typeof results === "object") {
          Object.keys(results).forEach(destAddr => {
            const r = results[destAddr];
            const mins = typeof r === "number" ? r : (r && typeof r.minutes === "number" ? r.minutes : null);
            if (mins !== null && !isNaN(mins)) {
              const key = buildCacheKey(originAddress, destAddr);
              driveCache[key] = {
                minutes: mins,
                distanceText: (r && r.distanceText) || "",
                updatedAt: Date.now()
              };
            }
          });
        }

        processed += batch.length;
        saveDriveCache();
        if (typeof window.applyFilters === "function") window.applyFilters();
      }

      if (progressBox) {
        progressBox.textContent = `計算完了（絞り込み該当 ${withAddr.length} 件の移動時間を反映しました）`;
      }
      const sortSel = document.getElementById("sortSelect");
      if (sortSel && sortSel.value !== "driveTime") {
        sortSel.value = "driveTime";
        if (typeof window.applyFilters === "function") window.applyFilters();
      }
    } catch (err) {
      console.error("移動時間計算エラー:", err);
      if (progressBox) {
        progressBox.textContent = "通信エラーが発生しました。時間を置いて再度お試しください。";
      }
    } finally {
      isCalculating = false;
      if (calcBtn) calcBtn.disabled = false;
      window.updateDriveTargetPreview();
    }
  }

  function escapeHtml(s) {
    return s == null ? "" : String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
})();
