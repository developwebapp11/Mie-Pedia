'use strict';
/* MIE PEDIA v2.1.0 · net — komunikasi JSON ke GAS, sinkronisasi berversi, antrean offline */
let _syncing = false, _flushing = false, _syncTimer = null;

function gasReady() {
  return !!(window.CFG && CFG.GAS_URL && /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/.test(CFG.GAS_URL));
}
function needNet(e) {
  const m = String(e && e.message || e || 'Gagal terhubung ke server');
  if (/Failed to fetch|NetworkError|Load failed|AbortError|offline/i.test(m)) return 'Tidak ada koneksi internet. Coba lagi saat online.';
  return m;
}

async function call(action, data, opt) {
  opt = opt || {};
  if (!gasReady()) throw new Error('GAS_URL di js/config.js belum diisi.');
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), opt.timeout || 25000);
  try {
    const res = await fetch(CFG.GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, token: S.token || '', data: data || {} }),
      signal: ctrl.signal
    });
    const txt = await res.text();
    let j;
    try { j = JSON.parse(txt); } catch (_) { throw new Error('Respon server tidak valid. Pastikan Web App di-deploy ulang (Anyone).'); }
    if (!j.success) {
      if (j.code === 'SESI_HABIS') {
        toast('Sesi berakhir, silakan masuk kembali', 'bad');
        resetSession();
        showLogin();
      }
      throw new Error(j.message || 'Permintaan gagal');
    }
    return j;
  } finally {
    clearTimeout(to);
  }
}

async function pingServer() {
  if (!gasReady()) return null;
  try {
    const r = await fetch(CFG.GAS_URL, { method: 'GET' });
    const j = await r.json();
    if (j && j.success && j.data) {
      if (Array.isArray(j.data.branches) && j.data.branches.length) {
        S.branches = j.data.branches;
        saveState();
      }
      return j.data;
    }
  } catch (_) {}
  return null;
}

function applySync(d) {
  if (!d) return;
  if (d.vers) S.vers = Object.assign({}, S.vers, d.vers);
  if (d.hari) S.hari = d.hari;
  if (d.cfg) S.cfg = Object.assign({}, S.cfg, d.cfg);
  if (d.branches) S.branches = d.branches;
  if (d.menu) S.menu = d.menu.map(m => Object.assign({}, m, {
    opsi: typeof m.opsi === 'string' ? safeParseArr(m.opsi) : (m.opsi || []),
    resep: typeof m.resep === 'string' ? safeParseArr(m.resep) : (m.resep || [])
  }));
  if (d.bahan) S.bahan = d.bahan;
  if (d.suppliers) S.suppliers = d.suppliers;
  if (d.purchases) S.purchases = d.purchases;
  if (d.expenses) S.expenses = d.expenses;
  if (d.assets) S.assets = d.assets;
  if (d.rents) S.rents = d.rents;
  if (d.distribution) S.distribution = d.distribution;
  if (d.shifts) {
    S.shifts = d.shifts;
    if (S.shift) {
      const hit = S.shifts.find(x => x.id_shift === S.shift.id_shift);
      if (hit) S.shift = hit.status === 'TUTUP' ? null : hit;
    }
  }
  if (d.users) S.users = d.users;
  if (d.trx) {
    S.trxRow = d.trx.row || S.trxRow;
    if (d.trx.reset) {
      const pending = S.trx.filter(x => x._local);
      const map = new Map();
      (d.trx.rows || []).forEach(r => map.set(r.id_transaksi, r));
      pending.forEach(p => { if (!map.has(p.id_transaksi)) map.set(p.id_transaksi, p); });
      S.trx = Array.from(map.values());
    } else if (d.trx.rows && d.trx.rows.length) {
      const map = new Map(S.trx.map(x => [x.id_transaksi, x]));
      d.trx.rows.forEach(r => map.set(r.id_transaksi, r));
      S.trx = Array.from(map.values());
    }
    (d.trx.voids || []).forEach(v => {
      const hit = S.trx.find(x => x.id_transaksi === v.id_transaksi);
      if (hit) Object.assign(hit, v);
    });
  }
  if (d.logs) {
    S.logRow = d.logs.row || S.logRow;
    if (d.logs.reset) S.logs = d.logs.rows || [];
    else if (d.logs.rows && d.logs.rows.length) S.logs = S.logs.concat(d.logs.rows).slice(-500);
  }
  S.lastSync = Date.now();
  saveState();
}
function safeParseArr(s) { try { const v = JSON.parse(s || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; } }

async function syncNow() {
  if (!S.token || _syncing) return;
  _syncing = true;
  updateStatusUI('Menyinkronkan…', 'warn');
  try {
    await flushQueue();
    const r = await call('sync', { vers: S.vers, trxRow: S.trxRow, logRow: S.logRow, hari: S.hari });
    applySync(r.data);
    updateStatusUI('Tersinkron · ' + nowStr().substr(11, 5), 'ok');
    refreshLivePage();
  } catch (e) {
    updateStatusUI(navigator.onLine ? 'Gagal sinkron' : 'Mode offline', 'bad');
  } finally {
    _syncing = false;
    updateBadges();
  }
}

function enqueue(action, data, label) {
  Q.push({ id: uid('Q'), action, data, label: label || action, ts: nowStr(), state: 'WAIT', err: '' });
  saveState();
  updateBadges();
  if (navigator.onLine) flushQueue();
}

async function flushQueue() {
  if (_flushing || !S.token || !navigator.onLine) return;
  const wait = Q.filter(x => x.state === 'WAIT');
  if (!wait.length) return;
  _flushing = true;
  try {
    for (const item of wait) {
      try {
        await call(item.action, item.data, { timeout: 30000 });
        Q = Q.filter(x => x.id !== item.id);
        if (item.action === 'trx.save') {
          const hit = S.trx.find(t => t.id_transaksi === item.data.id_transaksi);
          if (hit) delete hit._local;
        }
        saveState();
      } catch (e) {
        const msg = String(e && e.message || e);
        if (/Failed to fetch|NetworkError|Load failed|AbortError/i.test(msg)) break;
        item.state = 'REVIEW';
        item.err = msg;
        saveState();
      }
    }
  } finally {
    _flushing = false;
    updateBadges();
  }
}

function updateStatusUI(text, cls) {
  const el = $('#stSync');
  if (el) { el.className = 'stsync ' + (cls || 'ok'); el.querySelector('span').textContent = text; }
  const np = $('#netPill');
  if (np) { np.classList.toggle('off', !navigator.onLine); np.querySelector('span').textContent = navigator.onLine ? 'Online' : 'Offline'; }
}

function startSyncLoop() {
  clearInterval(_syncTimer);
  _syncTimer = setInterval(() => { if (S.token && navigator.onLine) syncNow(); }, (CFG && CFG.SYNC_MS) || 45000);
}
window.addEventListener('online', () => { updateStatusUI('Kembali online…', 'warn'); if (S.token) syncNow(); });
window.addEventListener('offline', () => { updateStatusUI('Mode offline (data tersimpan di perangkat)', 'bad'); });
