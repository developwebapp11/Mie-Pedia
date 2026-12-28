'use strict';
/* MIE PEDIA v2.1.0 · shell — boot, login multi-cabang, navigasi, dashboard, tutup shift, antrean */

const NAV_DEF = [
  { id: 'dashboard', ic: '📊', lbl: 'Dashboard', allow: () => isOwner() || isInduk() },
  { id: 'pos', ic: '🧾', lbl: 'Kasir', allow: () => true },
  { id: 'riwayat', ic: '🕒', lbl: 'Riwayat', allow: () => true },
  { id: 'menu', ic: '🍜', lbl: 'Menu & Resep', allow: () => isOwner() },
  { id: 'stok', ic: '📦', lbl: 'Dapur & Stok', allow: () => isOwner() || isInduk() },
  { id: 'biaya', ic: '💸', lbl: 'Biaya', allow: () => isOwner() || isInduk() },
  { id: 'toko', ic: '🏢', lbl: 'Manajemen Toko', allow: () => isOwner() || isInduk() },
  { id: 'laporan', ic: '📈', lbl: 'Laporan', allow: () => isOwner() },
  { id: 'pengaturan', ic: '⚙️', lbl: 'Pengaturan', allow: () => isOwner() }
];

async function boot() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  bindGlobalEvents();
  bindMoneyInputs(document);
  await loadState();
  updateThemeIcon();
  updateStatusUI(navigator.onLine ? 'Online' : 'Mode offline', navigator.onLine ? 'ok' : 'bad');
  $('#boot').classList.add('hidden');
  if (S.token && S.user) {
    showApp();
    startSyncLoop();
    if (navigator.onLine) syncNow();
  } else {
    showLogin();
    pingServer().then(() => fillLoginSelects());
  }
}

function fillLoginSelects() {
  const bSel = $('#lgCabang');
  if (bSel) {
    const list = branches().filter(b => b.aktif !== false);
    bSel.innerHTML = list.map(b => '<option value="' + esc(b.id_cabang) + '">' + esc(b.nama) + (String(b.tipe).toUpperCase() === 'INDUK' ? ' (Induk · Dapur Utama)' : ' (Cabang · Kasir)') + '</option>').join('');
    if (S.cabang && list.some(b => b.id_cabang === S.cabang)) bSel.value = S.cabang;
  }
  const sSel = $('#lgShift');
  if (sSel) {
    const shs = String(cfg().shift_list || (CFG.SHIFT_LIST || ['Pagi', 'Sore']).join(',')).split(',').map(x => x.trim()).filter(Boolean);
    sSel.innerHTML = shs.map(x => '<option>' + esc(x) + '</option>').join('');
  }
  if ($('#lgCfg')) $('#lgCfg').classList.toggle('hidden', gasReady());
}

function showLogin() {
  $('#app').classList.add('hidden');
  $('#login').classList.remove('hidden');
  fillLoginSelects();
  updateStatusUI(navigator.onLine ? 'Online' : 'Offline', navigator.onLine ? 'ok' : 'bad');
}

function showApp() {
  $('#login').classList.add('hidden');
  $('#app').classList.remove('hidden');
  renderChrome();
  const allowed = NAV_DEF.filter(n => n.allow());
  const defPage = isCabangKasir() ? 'pos' : (allowed.some(n => n.id === S.page) ? S.page : allowed[0].id);
  go(defPage);
  updateBadges();
}

function renderChrome() {
  const br = curBranchObj();
  const isIn = String(br.tipe).toUpperCase() === 'INDUK';
  $('#sSia').textContent = cfg().namaUsaha || 'Mie Pedia';
  $('#sBranchBox').innerHTML =
    '<div class="bname">' + (isIn ? '🏠' : '🏪') + ' ' + esc(br.nama) + '</div>' +
    '<div class="brole">' + (isOwner() ? 'Owner · Akses Semua Cabang' : (isIn ? 'Induk · Dapur Utama & Kasir' : 'Cabang · Khusus Penjualan (Kasir)')) + '</div>';

  $('#uName').textContent = S.user ? S.user.nama : '—';
  $('#uSub').textContent = S.user ? (S.user.role + ' · ' + S.user.username) : '—';
  $('#uAv').textContent = (S.user && (S.user.nama || S.user.username) || 'MP').slice(0, 2).toUpperCase();

  const bp = $('#branchPill');
  bp.classList.remove('hidden', 'induk', 'cabang');
  bp.classList.add(isIn ? 'induk' : 'cabang');
  bp.querySelector('span').textContent = isIn ? 'Sri Bhawono (Induk)' : br.nama.replace(/^Mie Pedia\s+/i, '') + ' (Cabang)';

  const sp = $('#shiftPill');
  if (S.shift) {
    sp.classList.remove('hidden');
    sp.querySelector('span').textContent = 'Shift ' + S.shift.shift;
  } else {
    sp.classList.add('hidden');
  }

  const items = NAV_DEF.filter(n => n.allow());
  $('#nav').innerHTML = items.map(n => '<button class="ni" data-act="go" data-p="' + n.id + '"><span class="ic">' + n.ic + '</span><span>' + n.lbl + '</span></button>').join('');
  const quick = items.slice(0, 5);
  $('#bnav').innerHTML = quick.map(n => '<button data-act="go" data-p="' + n.id + '"><span class="ic">' + n.ic + '</span><span>' + n.lbl + '</span></button>').join('');
}

function go(page) {
  const item = NAV_DEF.find(n => n.id === page && n.allow());
  if (!item) page = isCabangKasir() ? 'pos' : 'dashboard';
  S.page = page;
  saveState();
  $$('.pg').forEach(p => p.classList.toggle('on', p.id === 'pg-' + page));
  $$('#nav .ni, #bnav button').forEach(b => b.classList.toggle('on', b.dataset.p === page));
  const mod = PAGES[page];
  $('#pTitle').textContent = (mod && mod.title) || page;
  $('#pSub').textContent = curBranchObj().nama + (isCabangKasir() ? ' · Mode Kasir Cabang' : (isOwner() ? ' · Panel Owner Multi-Cabang' : ' · Induk Dapur Utama'));
  document.body.classList.remove('nav-open');
  if (mod && mod.render) mod.render();
}

function refreshLivePage() {
  renderChrome();
  const mod = PAGES[S.page];
  if (mod && mod.live && mod.render) mod.render();
}

function updateBadges() {
  const qn = Q.length;
  const qb = $('#qBadge');
  if (qb) { qb.textContent = qn; qb.classList.toggle('hidden', !qn); }
  const al = alerts();
  const bn = $('#bellN');
  if (bn) { bn.textContent = al.length; bn.classList.toggle('hidden', !al.length); }
}

function updateThemeIcon() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  const b = $('#btnTheme');
  if (b) b.textContent = dark ? '☀️' : '🌙';
}

/* ---------- Dashboard (Multi-Cabang: Rekap Masing-Masing & Gabungan) ---------- */
PAGES.dashboard = {
  title: 'Dashboard', live: true,
  render() {
    const hari = todayStr();
    const todayTrx = S.trx.filter(t => String(t.tanggal_waktu).substr(0, 10) === hari);
    const viewCab = isOwner() ? (S.dashCabang || 'ALL') : curBranch();
    const filtered = viewCab === 'ALL' ? todayTrx : todayTrx.filter(t => (t.cabang || 'SBW') === viewCab);
    const a = aggLocal(filtered);
    const allAgg = aggLocal(todayTrx);
    const biayaHari = S.expenses.filter(e => e.status !== 'BATAL' && e.tanggal === hari && (viewCab === 'ALL' || (e.cabang || 'SBW') === viewCab)).reduce((s, e) => s + num(e.jumlah), 0);
    const al = alerts();
    const topM = Object.values(a.byMenu).sort((x, y) => y.qty - x.qty).slice(0, 6);

    const brTabs = isOwner()
      ? '<div class="tabs"><button class="tab' + (viewCab === 'ALL' ? ' on' : '') + '" data-act="dashCab" data-c="ALL">🌐 Gabungan (Semua)</button>' +
        branches().map(b => '<button class="tab' + (viewCab === b.id_cabang ? ' on' : '') + '" data-act="dashCab" data-c="' + esc(b.id_cabang) + '">' + (b.tipe === 'INDUK' ? '🏠 ' : '🏪 ') + esc(b.nama) + '</button>').join('') + '</div>'
      : '';

    const perCabHTML = isOwner() && viewCab === 'ALL'
      ? '<div class="card mb"><h3>Rekap Hari Ini Per Cabang &amp; Gabungan</h3><div class="tw"><table class="tbl"><thead><tr><th>Cabang</th><th>Tipe</th><th class="r">Pesanan</th><th class="r">Omzet</th><th class="r">HPP</th><th class="r">Laba Kotor</th></tr></thead><tbody>' +
        branches().map(b => {
          const c = allAgg.byCabang[b.id_cabang] || { n: 0, omzet: 0, hpp: 0, laba: 0 };
          return '<tr class="click" data-act="dashCab" data-c="' + esc(b.id_cabang) + '"><td><b>' + esc(b.nama) + '</b></td><td><span class="chip ' + (b.tipe === 'INDUK' ? 'pri' : 'info') + '">' + esc(b.tipe) + '</span></td><td class="r">' + c.n + '</td><td class="r b">' + rp(c.omzet) + '</td><td class="r">' + rp(c.hpp) + '</td><td class="r" style="color:var(--ok)">' + rp(c.laba) + '</td></tr>';
        }).join('') +
        '<tr class="totrow"><td colspan="2">TOTAL GABUNGAN</td><td class="r">' + allAgg.n + '</td><td class="r">' + rp(allAgg.omzet) + '</td><td class="r">' + rp(allAgg.hpp) + '</td><td class="r">' + rp(allAgg.laba) + '</td></tr></tbody></table></div></div>'
      : '';

    const lowStok = S.bahan.filter(b => bahanStatus(b) !== 'ok').slice(0, 6);

    $('#pg-dashboard').innerHTML = brTabs +
      '<div class="row wrap mb"><div class="sm muted">Ringkasan hari ini (' + tglIndo(hari) + ') · <b>' + esc(branchLabel(viewCab)) + '</b></div><span class="sp"></span><button class="btn pri" data-act="go" data-p="pos">🧾 Buka Kasir</button>' + (isOwner() ? '<button class="btn" data-act="go" data-p="toko">🏢 Manajemen Toko</button><button class="btn" data-act="go" data-p="laporan">📈 Laporan Lengkap</button>' : '') + '</div>' +
      '<div class="kpis">' +
        '<div class="kpi pri"><div class="l">Penjualan Hari Ini</div><div class="v">' + rp(a.omzet) + '</div></div>' +
        '<div class="kpi"><div class="l">Pesanan Sukses</div><div class="v">' + a.n + '</div></div>' +
        (isOwner() ? '<div class="kpi"><div class="l">Laba Kotor</div><div class="v" style="color:var(--ok)">' + rp(a.laba) + '</div></div><div class="kpi"><div class="l">Biaya Hari Ini</div><div class="v">' + rp(biayaHari) + '</div></div>'
          : '<div class="kpi"><div class="l">Tunai Masuk</div><div class="v">' + rp(a.byMetode.Tunai || 0) + '</div></div><div class="kpi"><div class="l">Non-Tunai</div><div class="v">' + rp(a.total - (a.byMetode.Tunai || 0)) + '</div></div>') +
      '</div>' +
      perCabHTML +
      '<div class="two">' +
        '<div class="card"><h3>Menu Terlaris Hari Ini</h3>' +
          (topM.length ? '<div class="list">' + topM.map(m => '<div class="it"><div class="sp"><b>' + esc(m.nama) + '</b><div class="xs muted">' + fq(m.qty) + ' porsi</div></div><b>' + rp(m.omzet) + '</b></div>').join('') + '</div>' : '<div class="muted sm">Belum ada penjualan hari ini.</div>') +
        '</div>' +
        '<div class="card"><h3>Stok Dapur Utama (Sri Bhawono)</h3>' +
          (lowStok.length ? '<div class="list">' + lowStok.map(b => '<div class="it"><div class="sp"><b>' + esc(b.nama) + '</b><div class="xs muted">Min ' + fq(b.stok_min) + ' ' + esc(b.satuan) + '</div></div><span class="chip ' + (bahanStatus(b) === 'habis' ? 'bad' : 'warn') + '">' + fq(b.stok) + ' ' + esc(b.satuan) + '</span></div>').join('') + '</div>' : '<div class="okbox">✓ Semua stok bahan dapur utama dalam kondisi aman.</div>') +
          (al.length ? '<div class="hint mt">' + al.length + ' pemberitahuan aktif — klik ikon 🔔 di kanan atas.</div>' : '') +
        '</div>' +
      '</div>';
  }
};
ACT.dashCab = el => { S.dashCabang = el.dataset.c; PAGES.dashboard.render(); };

/* ---------- Global Actions & Events ---------- */
function bindGlobalEvents() {
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = ACT[el.dataset.act];
    if (fn) fn(el, e);
  });
  document.addEventListener('input', e => {
    const el = e.target.closest('[data-in]');
    if (el && INP[el.dataset.in]) INP[el.dataset.in](el, e);
  });
  document.addEventListener('change', e => {
    const el = e.target.closest('[data-ch]');
    if (el && CHG[el.dataset.ch]) CHG[el.dataset.ch](el, e);
  });

  $('#lgEye').onclick = () => { const i = $('#lgPass'); i.type = i.type === 'password' ? 'text' : 'password'; };
  $('#lgView').onchange = () => {
    const v = $('#lgView').checked;
    $('#lgCash').disabled = v;
    $('#lgShift').disabled = v;
    $('#lgBtn').textContent = v ? '🔓 MASUK (LIHAT LAPORAN)' : '🔓 MASUK & BUKA SHIFT';
  };
  $('#loginForm').onsubmit = async e => {
    e.preventDefault();
    const err = $('#lgErr'); err.classList.add('hidden');
    const btn = $('#lgBtn'); btn.disabled = true;
    try {
      const cabang = $('#lgCabang').value || 'SBW';
      const buka = !$('#lgView').checked;
      const r = await call('auth.login', {
        username: $('#lgUser').value.trim(),
        pin: $('#lgPass').value,
        cabang,
        shift: $('#lgShift').value,
        modal: num($('#lgCash').value),
        buka,
        id_shift: uid('SHF')
      });
      S.token = r.data.token;
      S.user = r.data.user;
      S.cabang = r.data.cabang || cabang;
      S.shift = r.data.shift || null;
      applySync(r.data.sync);
      $('#lgPass').value = '';
      showApp();
      startSyncLoop();
      toast(r.message || 'Selamat datang!', 'ok');
      if (r.data.mustChange) ACT.pin();
    } catch (x) {
      err.textContent = needNet(x);
      err.classList.remove('hidden');
    }
    btn.disabled = false;
  };
  $('#lgDarurat').onclick = e => {
    e.preventDefault();
    const m = openModal({
      title: 'Akses Darurat Owner',
      body: '<div class="note mb">Gunakan nama pengguna &amp; kata sandi darurat yang tercetak di Log Apps Script saat setup.</div><div class="fld"><label>Nama pengguna</label><input class="in" id="drU" value="darurat"></div><div class="fld"><label>Kata sandi darurat</label><input class="in" id="drP" type="password"></div><div id="drErr" class="err hidden"></div>',
      foot: '<button class="btn" data-x>Batal</button><button class="btn pri" id="drOk">Masuk</button>'
    });
    $('#drOk', m.el).onclick = async () => {
      try {
        const r = await call('auth.darurat', { username: $('#drU', m.el).value.trim(), password: $('#drP', m.el).value });
        S.token = r.data.token; S.user = r.data.user; S.cabang = r.data.cabang || 'SBW'; S.shift = null;
        applySync(r.data.sync); m.close(); showApp(); startSyncLoop(); toast('Masuk dengan akses darurat', 'ok');
      } catch (x) { const er = $('#drErr', m.el); er.textContent = needNet(x); er.classList.remove('hidden'); }
    };
  };
}

ACT.go = el => go(el.dataset.p);
ACT.burger = () => document.body.classList.toggle('nav-open');
ACT.theme = () => {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('mp_theme', next); } catch (_) {}
  updateThemeIcon();
};

ACT.pin = () => {
  const m = openModal({
    title: 'Ganti PIN',
    body: '<div class="fld"><label>PIN Lama</label><input class="in" id="pL" type="password"></div><div class="fld"><label>PIN Baru (min. 6 karakter)</label><input class="in" id="pB" type="password"></div><div class="fld"><label>Ulangi PIN Baru</label><input class="in" id="pB2" type="password"></div><div id="pErr" class="err hidden"></div>',
    foot: '<button class="btn" data-x>Batal</button><button class="btn pri" id="pOk">Simpan PIN</button>'
  });
  $('#pOk', m.el).onclick = async () => {
    const l = $('#pL', m.el).value, b = $('#pB', m.el).value, b2 = $('#pB2', m.el).value;
    if (b !== b2) { $('#pErr', m.el).textContent = 'Konfirmasi PIN baru tidak cocok.'; $('#pErr', m.el).classList.remove('hidden'); return; }
    try {
      const r = await call('pin.ganti', { lama: l, baru: b });
      S.token = r.data.token; saveState(); m.close(); toast('PIN berhasil diganti', 'ok');
    } catch (x) { $('#pErr', m.el).textContent = needNet(x); $('#pErr', m.el).classList.remove('hidden'); }
  };
};

ACT.bell = () => {
  const al = alerts();
  openModal({
    title: 'Pemberitahuan (' + al.length + ')',
    body: al.length ? '<div class="list">' + al.map(a => '<div class="it"><span>' + a.ic + '</span><span class="sp sm">' + esc(a.x) + '</span><span class="chip ' + a.t + '">' + (a.t === 'bad' ? 'Penting' : 'Perhatian') + '</span></div>').join('') + '</div>' : '<div class="okbox">Tidak ada pemberitahuan. Semua berjalan normal.</div>',
    foot: '<button class="btn pri" data-x>Tutup</button>'
  });
};

ACT.queue = () => {
  const m = openModal({
    title: 'Antrean Pengiriman (' + Q.length + ')',
    body: Q.length
      ? '<div class="list">' + Q.map(q => '<div class="it"><div class="sp"><b>' + esc(q.label) + '</b><div class="xs muted">' + esc(q.ts) + (q.err ? ' · <span style="color:var(--bad)">' + esc(q.err) + '</span>' : '') + '</div></div><span class="chip ' + (q.state === 'REVIEW' ? 'bad' : 'warn') + '">' + esc(q.state) + '</span></div>').join('') + '</div>'
      : '<div class="okbox">✓ Semua data sudah terkirim ke server.</div>',
    foot: '<button class="btn" data-x>Tutup</button>' + (Q.length ? '<button class="btn pri" id="qSend">Kirim ulang sekarang</button>' : '<button class="btn" id="qSync">Sinkronkan</button>')
  });
  const qs = $('#qSend', m.el);
  if (qs) qs.onclick = async () => { Q.forEach(x => { x.state = 'WAIT'; x.err = ''; }); saveState(); m.close(); await syncNow(); };
  const qy = $('#qSync', m.el);
  if (qy) qy.onclick = async () => { m.close(); await syncNow(); };
};

ACT.logout = async () => {
  if (!S.shift) {
    const ok = await confirmDlg('Keluar dari aplikasi sekarang?', { title: 'Keluar', ok: 'Keluar' });
    if (!ok) return;
    resetSession(); showLogin(); return;
  }
  const sh = S.shift;
  const list = S.trx.filter(t => t.shift_id === sh.id_shift && t.status !== 'VOID');
  const tunai = list.filter(t => t.metode_bayar === 'Tunai').reduce((s, t) => s + num(t.total), 0);
  const biaya = S.expenses.filter(e => e.shift_id === sh.id_shift && e.sumber === 'Kas Laci' && e.status !== 'BATAL').reduce((s, e) => s + num(e.jumlah), 0);
  const beli = S.purchases.filter(p => p.shift_id === sh.id_shift && p.sumber === 'Kas Laci' && p.status !== 'BATAL').reduce((s, p) => s + num(p.dibayar), 0);
  const est = num(sh.modal_awal) + tunai - biaya - beli;

  const m = openModal({
    title: 'Tutup Shift — ' + branchLabel(sh.cabang || curBranch()),
    body: '<div class="list mb">' +
      '<div class="it"><span class="sp">Shift</span><b>' + esc(sh.shift) + ' (' + esc(sh.nama) + ')</b></div>' +
      '<div class="it"><span class="sp">Modal awal</span><b>' + rp(sh.modal_awal) + '</b></div>' +
      '<div class="it"><span class="sp">+ Penjualan tunai (' + list.filter(t => t.metode_bayar === 'Tunai').length + ' trx)</span><b>' + rp(tunai) + '</b></div>' +
      (biaya ? '<div class="it"><span class="sp">− Biaya dari kas</span><b>' + rp(biaya) + '</b></div>' : '') +
      (beli ? '<div class="it"><span class="sp">− Belanja dari kas</span><b>' + rp(beli) + '</b></div>' : '') +
      '<div class="it"><span class="sp"><b>Kas seharusnya</b></span><b style="color:var(--primary)">' + rp(est) + '</b></div>' +
    '</div>' +
    '<div class="fld"><label>Uang fisik di laci (Rp) <span class="req">*</span></label><input class="in m" id="shFisik" data-money inputmode="numeric" placeholder="Hitung uang tunai di laci"></div>' +
    '<div class="fld"><label>Catatan shift (opsional)</label><input class="in" id="shCat" placeholder="mis. uang pecahan kecil habis"></div>' +
    '<div id="shErr" class="err hidden"></div>',
    foot: '<button class="btn" data-x>Batal</button><button class="btn" id="shOutOnly">Keluar tanpa tutup shift</button><button class="btn pri" id="shOk">Tutup Shift &amp; Keluar</button>'
  });
  $('#shOutOnly', m.el).onclick = () => { m.close(); resetSession(); showLogin(); };
  $('#shOk', m.el).onclick = async () => {
    const raw = $('#shFisik', m.el).value;
    if (!raw.trim()) { $('#shErr', m.el).textContent = 'Isi jumlah uang fisik di laci.'; $('#shErr', m.el).classList.remove('hidden'); return; }
    const payload = { id_shift: sh.id_shift, kas_fisik: num(raw), catatan: $('#shCat', m.el).value.trim(), selesai: nowStr() };
    try {
      await flushQueue();
      await call('shift.close', payload, { timeout: 30000 });
      m.close(); toast('Shift ditutup & laporan terkirim', 'ok'); resetSession(); showLogin();
    } catch (x) {
      if (!navigator.onLine) {
        enqueue('shift.close', payload, 'Tutup shift ' + sh.shift);
        m.close(); toast('Tutup shift masuk antrean offline', 'ok'); resetSession(); showLogin();
      } else {
        $('#shErr', m.el).textContent = needNet(x); $('#shErr', m.el).classList.remove('hidden');
      }
    }
  };
};
