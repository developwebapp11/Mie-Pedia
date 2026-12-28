'use strict';
/* MIE PEDIA v2.1.0 · store — state lokal, IndexedDB cache, antrean offline, helper cabang */
const PAGES = {}, ACT = {}, INP = {}, CHG = {};
const TIPE = ['Dine In', 'Take Away', 'Online'];
const METODE = ['Tunai', 'QRIS', 'Debit', 'Transfer'];

const DEFAULT_STATE = () => ({
  token: '',
  user: null,
  cabang: 'SBW',        // Cabang aktif sesi login ('SBW' atau 'SDR')
  dashCabang: 'ALL',    // Filter cabang di dashboard Owner ('ALL', 'SBW', 'SDR')
  shift: null,
  page: 'dashboard',
  cfg: {
    namaUsaha: 'Mie Pedia', alamat: 'Sri Bhawono, Lampung Timur', telp: '', pajak_persen: 0,
    kertas: '58', footer: 'Terima kasih sudah makan di Mie Pedia!', blokir_stok: 0,
    diskon_maks_kasir: 10, shift_list: 'Pagi,Sore',
    kategori_menu: 'Mie,Minuman,Topping,Camilan',
    kategori_biaya: 'Gaji,Listrik & Air,Gas,Sewa,Kemasan,Transport,Kirim Bahan Cabang,Lain-lain',
    jumlah_meja: 12
  },
  branches: (window.CFG && CFG.BRANCHES) ? CFG.BRANCHES.slice() : [],
  menu: [],
  bahan: [],
  suppliers: [],
  purchases: [],
  expenses: [],
  assets: [],
  rents: [],
  distribution: [],
  shifts: [],
  users: [],
  trx: [],
  logs: [],
  vers: {},
  trxRow: 0,
  logRow: 0,
  hari: '',
  lastSync: 0,
  seq: { d: '', n: 0 }
});

let S = DEFAULT_STATE();
let Q = []; // Antrean offline [{id, action, data, ts, state:'WAIT'|'REVIEW', err:''}]

const cfg = () => S.cfg || DEFAULT_STATE().cfg;
const isOwner = () => !!(S.user && S.user.role === 'Owner');
const branches = () => (S.branches && S.branches.length ? S.branches : (CFG.BRANCHES || []));
const branchOf = id => branches().find(b => b.id_cabang === id) || branches()[0] || { id_cabang: 'SBW', nama: 'Mie Pedia Sri Bhawono', tipe: 'INDUK', alamat: '', telp: '', jumlah_meja: 12, aktif: true };
const curBranch = () => S.cabang || (S.shift && S.shift.cabang) || 'SBW';
const curBranchObj = () => branchOf(curBranch());
const isInduk = () => isOwner() || String(curBranchObj().tipe).toUpperCase() === 'INDUK';
const isCabangKasir = () => !isOwner() && String(curBranchObj().tipe).toUpperCase() !== 'INDUK';
const branchLabel = id => id === 'ALL' ? 'Gabungan (Semua Cabang)' : branchOf(id).nama;

/* ---------- IndexedDB minimal kv ---------- */
const kv = (() => {
  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      try {
        const req = indexedDB.open('miepedia_v2', 1);
        req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv'); };
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
      } catch (e) { rej(e); }
    });
    return dbp;
  }
  return {
    async get(k) {
      try {
        const db = await open();
        return await new Promise((res, rej) => { const r = db.transaction('kv', 'readonly').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      } catch (e) { try { const v = localStorage.getItem('mp2_' + k); return v ? JSON.parse(v) : null; } catch (_) { return null; } }
    },
    async set(k, v) {
      try {
        const db = await open();
        await new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
      } catch (e) { try { localStorage.setItem('mp2_' + k, JSON.stringify(v)); } catch (_) {} }
    },
    async del(k) {
      try {
        const db = await open();
        await new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
      } catch (e) { try { localStorage.removeItem('mp2_' + k); } catch (_) {} }
    }
  };
})();

let _saveTimer = null;
function saveState() {
  clearTimeout(_saveTimer);
  _saveTimer = setTimeout(() => { kv.set('state', S); kv.set('queue', Q); }, 120);
}
async function loadState() {
  const st = await kv.get('state');
  const q = await kv.get('queue');
  if (st && typeof st === 'object') S = Object.assign(DEFAULT_STATE(), st);
  if (Array.isArray(q)) Q = q;
}
function resetSession() {
  const keepCfg = S.cfg, keepBranches = S.branches;
  S = DEFAULT_STATE();
  S.cfg = keepCfg; S.branches = keepBranches;
  kv.set('state', S);
}
function nextOrderNo() {
  const t = todayStr();
  if (!S.seq || S.seq.d !== t) S.seq = { d: t, n: 0 };
  S.seq.n++;
  saveState();
  return curBranch() + '-' + String(S.seq.n).padStart(3, '0');
}
