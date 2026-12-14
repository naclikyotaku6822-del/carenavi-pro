// =========================================================================
// ケアナビ Pro 自動車移動時間計算モジュール (drive_time.js) 高速化・安定版
// ※ 出発地住所から各事業所までの車移動時間を計算・キャッシュ・絞り込み/ソート連携
//    ＋ calcDriveTimeBatch（10件バッチ）対応＆単一計算フォールバック
//    ＋ 進捗表示の間引きによるUI負荷軽減
// =========================================================================

(function () {
  "use strict";

  const CFG = window.CARENAVI_CONFIG || {};
  const CACHE_STORAGE_KEY = "carenavi_drive_time_cache_v2";
  const ORIGIN_STORAGE_KEY = "carenavi_drive_origin_v1";
  const BATCH_SIZE = 10;

  let originAddress = "";
  let driveCache = {};
  let isCalculating = false;

  function loadCache() {
    try {
      const raw = localStorage.getItem(CACHE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          driveCache = parsed;
        }
      }
    } catch (_) {}

    try {
      const savedOrigin = localStorage.getItem(ORIGIN_STORAGE_KEY);
      if (savedOrigin) {
        originAddress = String(savedOrigin).trim();
      }
    } catch (_) {}
  }

  function saveCache() {
    try {
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(driveCache));
    } catch (_) {}
  }

  function makeRouteKey(origin, destination) {
    return `${String(origin || "").trim()}|||${String(destination || "").trim()}`;
  }

  function getDestinationAddress(item) {
    if (!item || typeof item !== "object") return "";
    return String(item.address || "").trim();
  }

  function parseMinutesFromResult(res) {
    if (!res || res.status !== "ok") return null;
    if (typeof res.durationSec === "number" && !Number.isNaN(res.durationSec)) {
      return Math.max(1, Math.round(res.durationSec / 60));
    }
    const text = String(res.durationText || "");
    const hourMatch = text.match(/(\d+)\s*時間/);
    const minMatch = text.match(/(\d+)\s*分/);
    const hours = hourMatch ? Number(hourMatch[1]) : 0;
    const mins = minMatch ? Number(minMatch[1]) : 0;
    const total = hours * 60 + mins;
    return total > 0 ? total : null;
  }

  function getCachedDriveInfo(item) {
    const dest = getDestinationAddress(item);
    if (!originAddress || !dest) return null;
    const key = makeRouteKey(originAddress, dest);
    return driveCache[key] || null;
  }

  function getCachedDriveMinutes(item) {
    const info = getCachedDriveInfo(item);
    if (!info || typeof info.minutes !== "number") return null;
    return info.minutes;
  }
  window.getCachedDriveMinutes = getCachedDriveMinutes;

  function getDriveTimeBadgeHtml(item) {
    const dest = getDestinationAddress(item);
    if (!dest) return "";
    const info = getCachedDriveInfo(item);
    if (!info || typeof info.minutes !== "number") {
      return `
        <div class="text-[11px] text-slate-400 flex items-center gap-1">
          <i class="fa-solid fa-car"></i>
          <span>車移動時間：未計算</span>
        </div>
      `;
    }
    const distLabel = typeof info.distanceKm === "number" ? `（約${info.distanceKm}km）` : "";
    return `
      <div class="text-[11px] text-sky-700 font-bold flex items-center gap-1">
        <i class="fa-solid fa-car text-sky-600"></i>
        <span>車 約${info.minutes}分${distLabel}</span>
      </div>
    `;
  }
  window.getDriveTimeBadgeHtml = getDriveTimeBadgeHtml;

  async function fetchSingleDriveTime(origin, destination) {
    if (!CFG.GAS_API_URL) {
      throw new Error("GAS_API_URL が未設定です");
    }
    const url = `${CFG.GAS_API_URL}?action=calcDriveTime&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&t=${Date.now()}`;
    const res = await fetch(url, { cache: "no-store" });
    return await res.json();
  }

  async function fetchBatchDriveTime(origin, batchItems) {
    if (!CFG.GAS_API_URL) {
      throw new Error("GAS_API_URL が未設定です");
    }
    const res = await fetch(CFG.GAS_API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "calcDriveTimeBatch",
        origin,
        items: batchItems.map((it) => ({
          id: it.id,
          destination: it.destination
        }))
      })
    });
    return await res.json();
  }

  async function calculateDriveTimesForItems(items, customOrigin = null) {
    if (isCalculating) return;
    const targetOrigin = customOrigin !== null
      ? String(customOrigin || "").trim()
      : originAddress;

    if (!targetOrigin) {
      alert("出発地となる住所を入力してください。");
      return;
    }

    originAddress = targetOrigin;
    try {
      localStorage.setItem(ORIGIN_STORAGE_KEY, originAddress);
    } catch (_) {}

    const list = Array.isArray(items) ? items : [];
    const pending = [];
    const seenDest = new Set();

    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      const dest = getDestinationAddress(it);
      if (!dest) continue;
      const key = makeRouteKey(originAddress, dest);
      if (driveCache[key] && typeof driveCache[key].minutes === "number") continue;
      if (seenDest.has(dest)) continue;
      seenDest.add(dest);
      pending.push({
        id: String(it.id || dest),
        destination: dest,
        cacheKey: key
      });
    }

    const statusEl = document.getElementById("driveCalcStatus");
    if (pending.length === 0) {
      if (statusEl) statusEl.textContent = "移動時間：キャッシュ反映済";
      return;
    }

    isCalculating = true;
    let completed = 0;

    try {
      for (let i = 0; i < pending.length; i += BATCH_SIZE) {
        const chunk = pending.slice(i, i + BATCH_SIZE);
        if (statusEl) {
          statusEl.textContent = `移動時間計算中... (${completed} / ${pending.length})`;
        }

        let batchOk = false;
        try {
          const batchResp = await fetchBatchDriveTime(originAddress, chunk);
          if (batchResp && batchResp.status === "ok" && batchResp.results) {
            chunk.forEach((entry) => {
              const r = batchResp.results[entry.id];
              const mins = parseMinutesFromResult(r);
              if (mins !== null) {
                driveCache[entry.cacheKey] = {
                  minutes: mins,
                  distanceKm: typeof r.distanceKm === "number" ? r.distanceKm : null,
                  updatedAt: Date.now()
                };
              }
            });
            batchOk = true;
          }
        } catch (_) {
          batchOk = false;
        }

        if (!batchOk) {
          for (let j = 0; j < chunk.length; j++) {
            const entry = chunk[j];
            try {
              const singleResp = await fetchSingleDriveTime(originAddress, entry.destination);
              const mins = parseMinutesFromResult(singleResp);
              if (mins !== null) {
                driveCache[entry.cacheKey] = {
                  minutes: mins,
                  distanceKm: typeof singleResp.distanceKm === "number" ? singleResp.distanceKm : null,
                  updatedAt: Date.now()
                };
              }
            } catch (_) {}
          }
        }

        completed += chunk.length;
        saveCache();
      }

      if (statusEl) {
        statusEl.textContent = `移動時間計算完了（${pending.length}件処理）`;
      }
    } finally {
      isCalculating = false;
      saveCache();
    }
  }
  window.calculateDriveTimesForItems = calculateDriveTimesForItems;

  function injectOriginControlIfNeeded() {
    const driveSelect = document.getElementById("driveTimeSelect");
    if (!driveSelect || document.getElementById("driveOriginBox")) return;

    const wrapper = document.createElement("div");
    wrapper.id = "driveOriginBox";
    wrapper.className = "mt-2 space-y-1.5 bg-sky-50/70 border border-sky-200 rounded-xl p-2.5";
    wrapper.innerHTML = `
      <label class="block text-[11px] font-bold text-sky-950">出発地住所（車移動時間計算用）</label>
      <div class="flex gap-1.5">
        <input type="text" id="driveOriginInput" value="${originAddress.replace(/"/g, "&quot;")}"
          placeholder="例：長崎市〇〇町..." class="flex-1 min-w-0 px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs" />
        <button type="button" id="calcDriveTimesBtn"
          class="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shrink-0">
          計算
        </button>
      </div>
    `;

    driveSelect.parentElement.parentElement.insertAdjacentElement("afterend", wrapper);

    document.getElementById("calcDriveTimesBtn")?.addEventListener("click", async () => {
      const inp = document.getElementById("driveOriginInput");
      const addr = inp ? inp.value.trim() : "";
      const list = typeof window.getCategoryFacilities === "function"
        ? window.getCategoryFacilities()
        : [];
      await calculateDriveTimesForItems(list, addr);
      document.getElementById("sortSelect")?.dispatchEvent(new Event("change"));
    });
  }

  loadCache();
  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(injectOriginControlIfNeeded, 80);
  });
})();
