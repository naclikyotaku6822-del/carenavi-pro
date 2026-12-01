/**
 * ケアナビPro 共通モジュール：利用者宅からの車所要時間（15分・30分）絞り込み
 */
(function () {
  const ORIGIN_KEY = 'carenavi_client_origin_v1';
  const CACHE_KEY = 'carenavi_drive_cache_v1';

  let clientOrigin = localStorage.getItem(ORIGIN_KEY) || '';
  let driveFilterLimit = null; // null | 15 | 30
  let driveCache = {}; // { "originAddr": { "fac_id": { minutes: 12, distanceText: "4.2 km" } } }

  try {
    driveCache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
  } catch (e) {
    driveCache = {};
  }

  function normalizeOrigin(addr) {
    return String(addr || '').trim().replace(/\s+/g, ' ');
  }

  function escapeText(s) {
    if (typeof escapeHtml === 'function') return escapeHtml(s);
    return s == null ? '' : String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  window.CareNaviDrive = {
    getOrigin: () => clientOrigin,
    getLimit: () => driveFilterLimit,
    getInfo: (facilityId) => {
      if (!clientOrigin || !driveCache[clientOrigin]) return null;
      return driveCache[clientOrigin][facilityId] || null;
    },
    // 絞り込み判定用：対象なら true
    matchesFilter: (facilityId) => {
      if (!driveFilterLimit || !clientOrigin) return true;
      const info = window.CareNaviDrive.getInfo(facilityId);
      if (!info || typeof info.minutes !== 'number') return false;
      return info.minutes <= driveFilterLimit;
    },
    // カード表示用バッジHTML
    renderBadgeHTML: (facilityId) => {
      const info = window.CareNaviDrive.getInfo(facilityId);
      if (!info || typeof info.minutes !== 'number') return '';
      const isNear = info.minutes <= 15;
      const cls = isNear
        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
        : info.minutes <= 30
          ? 'bg-sky-50 text-sky-800 border-sky-300'
          : 'bg-slate-100 text-slate-600 border-slate-200';
      return `<span class="px-2 py-0.5 rounded border ${cls} text-xs font-bold inline-flex items-center gap-1" title="利用者宅からの車での所要時間目安">
        <i class="fa-solid fa-car-side"></i><span>車 約${info.minutes}分</span><span class="text-[10px] opacity-75">(${escapeText(info.distanceText || '')})</span>
      </span>`;
    },
    reset: () => {
      driveFilterLimit = null;
      updateLimitButtonsUI();
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    injectDriveFilterUI();
    injectDistanceSortOption();
  });

  function injectDriveFilterUI() {
    const favToggle = document.getElementById('favoriteOnlyToggle');
    if (!favToggle) return;
    const favWrapper = favToggle.closest('div');
    if (!favWrapper) return;

    const panel = document.createElement('div');
    panel.className = 'p-3 rounded-xl bg-sky-50/70 border border-sky-200/90 space-y-2.5';
    panel.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold text-sky-950 flex items-center gap-1.5">
          <i class="fa-solid fa-car text-sky-600"></i><span>利用者宅からの車移動時間</span>
        </span>
        <button type="button" id="driveClearBtn" class="text-[11px] font-semibold text-slate-500 hover:text-rose-600 ${clientOrigin ? '' : 'hidden'}">住所クリア</button>
      </div>
      <div class="flex gap-1.5">
        <input type="text" id="clientOriginInput" value="${escapeText(clientOrigin)}" placeholder="例：長崎市浜町1-1 / 大浦町"
          class="flex-1 min-w-0 px-2.5 py-1.5 bg-white border border-sky-300 rounded-lg text-xs outline-none focus:border-sky-600" />
        <button type="button" id="calcDriveTimeBtn"
          class="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shrink-0 shadow-2xs flex items-center gap-1">
          <i class="fa-solid fa-route"></i><span>計測</span>
        </button>
      </div>
      <div class="grid grid-cols-3 gap-1.5 pt-0.5">
        <button type="button" data-drive-limit="15" class="drive-limit-btn py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-sky-50">15分以内</button>
        <button type="button" data-drive-limit="30" class="drive-limit-btn py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-sky-50">30分以内</button>
        <button type="button" data-drive-limit="all" class="drive-limit-btn py-1.5 rounded-lg border border-sky-600 bg-sky-600 text-white text-xs font-bold">すべて</button>
      </div>
      <p id="driveStatusText" class="text-[11px] text-slate-600 leading-snug">
        ${clientOrigin ? `基準地：<b>${escapeText(clientOrigin)}</b>` : '※住所を入力し「計測」を押すと表示中事業所の車移動時間を算出します'}
      </p>
    `;
    favWrapper.insertAdjacentElement('afterend', panel);

    document.getElementById('calcDriveTimeBtn').addEventListener('click', () => executeDriveCalculation(true));
    document.getElementById('clientOriginInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        executeDriveCalculation(true);
      }
    });
    document.getElementById('driveClearBtn').addEventListener('click', () => {
      clientOrigin = '';
      driveFilterLimit = null;
      localStorage.removeItem(ORIGIN_KEY);
      document.getElementById('clientOriginInput').value = '';
      document.getElementById('driveClearBtn').classList.add('hidden');
      document.getElementById('driveStatusText').textContent = '※住所を入力し「計測」を押すと表示中事業所の車移動時間を算出します';
      updateLimitButtonsUI();
      if (typeof applyFilters === 'function') applyFilters();
    });

    document.querySelectorAll('.drive-limit-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const val = btn.dataset.driveLimit;
        if (val === 'all') {
          driveFilterLimit = null;
          updateLimitButtonsUI();
          if (typeof applyFilters === 'function') applyFilters();
          return;
        }

        const typedAddr = normalizeOrigin(document.getElementById('clientOriginInput').value);
        if (!typedAddr) {
          if (typeof showToast === 'function') showToast('先に利用者宅の住所を入力してください');
          document.getElementById('clientOriginInput').focus();
          return;
        }

        driveFilterLimit = Number(val);
        updateLimitButtonsUI();

        const hasCacheForAddr = Boolean(driveCache[typedAddr] && Object.keys(driveCache[typedAddr]).length > 0);
        if (clientOrigin !== typedAddr || !hasCacheForAddr) {
          await executeDriveCalculation(false);
        } else if (typeof applyFilters === 'function') {
          applyFilters();
        }
      });
    });
  }

  function injectDistanceSortOption() {
    const sortSelect = document.getElementById('sortSelect');
    if (!sortSelect || sortSelect.querySelector('option[value="driveTime"]')) return;
    const opt = document.createElement('option');
    opt.value = 'driveTime';
    opt.textContent = '利用者宅から近い順（車）';
    sortSelect.insertBefore(opt, sortSelect.firstChild.nextSibling);
  }

  function updateLimitButtonsUI() {
    document.querySelectorAll('.drive-limit-btn').forEach(btn => {
      const val = btn.dataset.driveLimit;
      const isActive = (val === 'all' && driveFilterLimit === null) || (Number(val) === driveFilterLimit);
      btn.className = isActive
        ? 'drive-limit-btn py-1.5 rounded-lg border border-sky-600 bg-sky-600 text-white text-xs font-bold shadow-2xs'
        : 'drive-limit-btn py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-sky-50';
    });
  }

  async function executeDriveCalculation(showCompleteToast = true) {
    const inputEl = document.getElementById('clientOriginInput');
    const addr = normalizeOrigin(inputEl.value);
    if (!addr) {
      if (typeof showToast === 'function') showToast('利用者宅の住所を入力してください');
      return;
    }
    if (!GAS_URL) {
      if (typeof showToast === 'function') showToast('GASのURLがconfig.jsに設定されていません');
      return;
    }

    clientOrigin = addr;
    inputEl.value = addr;
    localStorage.setItem(ORIGIN_KEY, clientOrigin);
    document.getElementById('driveClearBtn').classList.remove('hidden');

    if (!driveCache[clientOrigin]) driveCache[clientOrigin] = {};

    const pageList = typeof getCategoryFacilities === 'function' ? getCategoryFacilities() : facilities;
    const uncachedTargets = pageList
      .filter(f => f.address && f.address.trim() && !driveCache[clientOrigin][f.id])
      .map(f => ({ id: f.id, address: f.address.trim() }));

    const btn = document.getElementById('calcDriveTimeBtn');
    const statusEl = document.getElementById('driveStatusText');

    if (uncachedTargets.length === 0) {
      const cachedCount = Object.keys(driveCache[clientOrigin]).length;
      statusEl.innerHTML = `基準地：<b>${escapeText(clientOrigin)}</b>（${cachedCount}件計測済）`;
      if (typeof applyFilters === 'function') applyFilters();
      return;
    }

    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>計測中</span>';

    const CHUNK_SIZE = 25;
    let processed = 0;

    try {
      for (let i = 0; i < uncachedTargets.length; i += CHUNK_SIZE) {
        const chunk = uncachedTargets.slice(i, i + CHUNK_SIZE);
        statusEl.textContent = `ルート計算中...（${processed} / ${uncachedTargets.length}件）`;

        const res = await fetch(GAS_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'calcDriveTime',
            origin: clientOrigin,
            targets: chunk
          })
        });
        const data = await res.json();
        if (data.status === 'ok' && data.results) {
          Object.assign(driveCache[clientOrigin], data.results);
          localStorage.setItem(CACHE_KEY, JSON.stringify(driveCache));
        } else {
          throw new Error(data.message || 'GAS応答エラー');
        }
        processed += chunk.length;
        if (typeof applyFilters === 'function') applyFilters();
      }

      const totalCached = Object.keys(driveCache[clientOrigin]).length;
      statusEl.innerHTML = `基準地：<b>${escapeText(clientOrigin)}</b>（${totalCached}件計測済）`;
      if (typeof applyFilters === 'function') applyFilters();
      if (showCompleteToast && typeof showToast === 'function') {
        showToast('所要時間の計測が完了しました', 'success');
      }
    } catch (err) {
      statusEl.textContent = `計測エラー：${err.message || '通信に失敗しました'}`;
      if (typeof showToast === 'function') showToast('ルート計算に失敗しました');
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-route"></i><span>計測</span>';
    }
  }
})();
