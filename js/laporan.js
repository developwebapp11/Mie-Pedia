'use strict';
/* MIE PEDIA v2.1.0 · laporan — Rekap Masing-Masing Cabang + Gabungan + Beban Manajemen Toko (Sewa, Distribusi, Penyusutan) */
const LP = { cabang: 'ALL', preset: 'today', from: '', to: '', data: null, rows: null, rowsTotal: 0, q: '', met: 'all', tipe: 'all', page: 0, sort: 'qty', loading: false };

function lpRange(p) {
  const t = todayStr(), mon = t.substr(0, 7) + '-01';
  if (p === 'today') return [t, t];
  if (p === 'yesterday') return [addDaysStr(t, -1), addDaysStr(t, -1)];
  if (p === '7d') return [addDaysStr(t, -6), t];
  if (p === '30d') return [addDaysStr(t, -29), t];
  if (p === 'month') return [mon, t];
  if (p === 'lastmonth') { const e = addDaysStr(mon, -1); return [e.substr(0, 7) + '-01', e]; }
  return [LP.from || t, LP.to || t];
}

PAGES.laporan = {
  title: 'Laporan', live: false,
  render() {
    const P = [['today', 'Hari ini'], ['yesterday', 'Kemarin'], ['7d', '7 hari'], ['30d', '30 hari'], ['month', 'Bulan ini'], ['lastmonth', 'Bulan lalu'], ['custom', 'Pilih tanggal']];
    const [f, t] = lpRange(LP.preset);
    const cabTabs =
      '<div class="tabs mb">' +
        '<button class="tab' + (LP.cabang === 'ALL' ? ' on' : '') + '" data-act="lpCab" data-c="ALL">🌐 Rekap Gabungan (Semua)</button>' +
        branches().map(b => '<button class="tab' + (LP.cabang === b.id_cabang ? ' on' : '') + '" data-act="lpCab" data-c="' + esc(b.id_cabang) + '">' + (b.tipe === 'INDUK' ? '🏠 ' : '🏪 ') + esc(b.nama) + '</button>').join('') +
      '</div>';

    $('#pg-laporan').innerHTML =
      '<div class="card mb no-print">' + cabTabs +
        '<div class="tabs">' + P.map(x => '<button class="tab' + (LP.preset === x[0] ? ' on' : '') + '" data-act="lpPreset" data-k="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>' +
        '<div class="row wrap">' +
          '<input type="date" class="in" style="max-width:165px" id="lpF" value="' + f + '"' + (LP.preset === 'custom' ? '' : ' disabled') + '>' +
          '<span>–</span>' +
          '<input type="date" class="in" style="max-width:165px" id="lpT" value="' + t + '"' + (LP.preset === 'custom' ? '' : ' disabled') + '>' +
          '<button class="btn pri" data-act="lpGo">Tampilkan</button>' +
          '<span class="sp"></span>' +
          '<button class="btn" data-act="lpCSV">⬇ CSV</button>' +
          '<button class="btn" data-act="lpPrint">🖨️ Cetak / PDF</button>' +
          '<button class="btn" data-act="lpMail">✉️ Kirim ke email</button>' +
        '</div>' +
      '</div><div id="lpOut"></div>';
    if (LP.data) this.out(); else lpLoad();
  },
  out() {
    const d = LP.data; if (!d) return;
    const a = d.agg, days = Object.keys(a.byDay).sort();
    const tk = d.toko || { nilaiAset: 0, nilaiBuku: 0, penyusutanBulanan: 0, penyusutanPeriode: 0, sewaBulanan: 0, sewaPeriode: 0, distribusiPeriode: 0, distribusiN: 0, distByJenis: {} };
    const bebanToko = num(tk.sewaPeriode) + num(tk.distribusiPeriode) + num(tk.penyusutanPeriode);
    const bersihOp = a.laba - d.biaya.total;
    const bersih = bersihOp - bebanToko;
    const prev = d.prev.omzet, tren = prev > 0 ? Math.round((a.omzet - prev) / prev * 100) : null;
    const mx = Math.max(1, ...days.map(k => a.byDay[k].omzet)), jams = Object.keys(a.byJam).sort(), mj = Math.max(1, ...jams.map(k => a.byJam[k].omzet));
    const menus = Object.keys(a.byMenu).map(k => a.byMenu[k]).sort((x, y) => LP.sort === 'qty' ? y.qty - x.qty : LP.sort === 'omzet' ? y.omzet - x.omzet : (y.omzet - y.hpp) - (x.omzet - x.hpp));
    const hb = m => {
      const ks = Object.keys(m || {}).sort((x, y) => (m[y].omzet != null ? m[y].omzet : m[y]) - (m[x].omzet != null ? m[x].omzet : m[x]));
      const mxx = Math.max(1, ...ks.map(k => m[k].omzet != null ? m[k].omzet : m[k]));
      return ks.length ? ks.map(k => { const v = m[k].omzet != null ? m[k].omzet : m[k]; return '<div class="hb"><span class="t ell">' + esc(k) + '</span><div class="tr"><i style="width:' + v / mxx * 100 + '%"></i></div><span class="n">' + rp(v) + '</span></div>'; }).join('') : '<div class="muted sm">Tidak ada data.</div>';
    };

    const totOmzetAll = (d.perCabang || []).reduce((s, c) => s + num(c.omzet), 0) || 1;
    const perCabCard = d.cabang === 'ALL' && d.perCabang && d.perCabang.length
      ? '<div class="card mb"><h3>Rekap Masing-Masing Cabang &amp; Gabungan (Termasuk Sewa, Distribusi &amp; Penyusutan)</h3><div class="tw"><table class="tbl"><thead><tr><th>Cabang</th><th>Tipe</th><th class="r">Trx</th><th class="r">Penjualan</th><th class="r">HPP</th><th class="r">Biaya Op</th><th class="r">Sewa</th><th class="r">Distribusi</th><th class="r">Susut</th><th class="r">Laba Bersih</th></tr></thead><tbody>' +
        d.perCabang.map(c => {
          const pct = Math.round(num(c.omzet) / totOmzetAll * 100);
          return '<tr class="click" data-act="lpCab" data-c="' + esc(c.id_cabang) + '"><td><b>' + esc(c.nama) + '</b> <span class="xs muted">(' + pct + '%)</span></td><td><span class="chip ' + (c.tipe === 'INDUK' ? 'pri' : 'info') + '">' + esc(c.tipe) + '</span></td><td class="r">' + c.n + '</td><td class="r b">' + rp(c.omzet) + '</td><td class="r">' + rp(c.hpp) + '</td><td class="r">' + rp(c.biaya) + '</td><td class="r">' + rp(c.sewa || 0) + '</td><td class="r">' + rp(c.distribusi || 0) + '</td><td class="r">' + rp(c.penyusutan || 0) + '</td><td class="r b" style="color:' + (c.bersih < 0 ? 'var(--bad)' : 'var(--ok)') + '">' + rp(c.bersih) + '</td></tr>';
        }).join('') +
        (d.biayaUmum ? '<tr><td colspan="5" class="muted sm">Biaya Umum / Gabungan (lintas cabang)</td><td class="r">' + rp(d.biayaUmum) + '</td><td colspan="3"></td><td class="r muted">−' + rp(d.biayaUmum) + '</td></tr>' : '') +
        '<tr class="totrow"><td colspan="2">TOTAL GABUNGAN</td><td class="r">' + a.n + '</td><td class="r">' + rp(a.omzet) + '</td><td class="r">' + rp(a.hpp) + '</td><td class="r">' + rp(d.biaya.total) + '</td><td class="r">' + rp(tk.sewaPeriode) + '</td><td class="r">' + rp(tk.distribusiPeriode) + '</td><td class="r">' + rp(tk.penyusutanPeriode) + '</td><td class="r">' + rp(bersih) + '</td></tr>' +
        '</tbody></table></div></div>'
      : '';

    $('#lpOut').innerHTML =
      '<div class="rpt-print"><div class="row wrap mb"><h3 style="margin:0">' + esc(d.nama_cabang || branchLabel(LP.cabang)) + ' — ' + tglIndo(d.from) + (d.from !== d.to ? ' s.d. ' + tglIndo(d.to) : '') + '</h3>' + (d._cache ? '<span class="chip warn no-print">tersimpan di perangkat</span>' : '') + '</div>' +
      '<div class="kpis">' +
        '<div class="kpi pri"><div class="l">Penjualan' + (tren === null ? '' : ' · ' + (tren >= 0 ? '▲' : '▼') + Math.abs(tren) + '%') + '</div><div class="v">' + rp(a.omzet) + '</div></div>' +
        '<div class="kpi"><div class="l">HPP bahan</div><div class="v">' + rp(a.hpp) + '</div></div>' +
        '<div class="kpi"><div class="l">Laba kotor</div><div class="v" style="color:var(--ok)">' + rp(a.laba) + '</div></div>' +
        '<div class="kpi"><div class="l">Biaya operasional</div><div class="v">' + rp(d.biaya.total) + '</div></div>' +
        '<div class="kpi"><div class="l">Beban Toko (Sewa+Dist+Susut)</div><div class="v" style="color:var(--warn)">' + rp(bebanToko) + '</div></div>' +
        '<div class="kpi"><div class="l">Laba Bersih Lengkap</div><div class="v" style="color:' + (bersih < 0 ? 'var(--bad)' : 'var(--ok)') + '">' + rp(bersih) + '</div></div>' +
        '<div class="kpi"><div class="l">Pesanan</div><div class="v">' + a.n + (a.voids ? ' <span class="xs muted">+' + a.voids + ' void</span>' : '') + '</div></div>' +
        '<div class="kpi"><div class="l">Rata-rata / pesanan</div><div class="v">' + rp(a.n ? a.omzet / a.n : 0) + '</div></div>' +
      '</div>' +
      perCabCard +
      '<div class="two">' +
        '<div class="card"><h3>' + (days.length > 1 ? 'Penjualan per hari' : 'Penjualan per jam') + '</h3>' + (days.length > 1 ? '<div class="bars">' + days.map(k => '<div class="bar"><b>' + (days.length <= 15 ? Math.round(a.byDay[k].omzet / 1000) + 'rb' : '') + '</b><i style="height:' + Math.max(3, a.byDay[k].omzet / mx * 100) + '%"></i><span>' + (days.length <= 15 ? k.substr(8, 2) + '/' + k.substr(5, 2) : '') + '</span></div>').join('') + '</div>' : jams.length ? '<div class="bars">' + jams.map(k => '<div class="bar"><b>' + Math.round(a.byJam[k].omzet / 1000) + 'rb</b><i style="height:' + Math.max(3, a.byJam[k].omzet / mj * 100) + '%"></i><span>' + k + '</span></div>').join('') + '</div>' : '<div class="empty" style="padding:24px">Belum ada penjualan.</div>') + '</div>' +
        '<div class="card"><h3>Per metode bayar</h3>' + hb(a.byMetode) + '<h3 style="margin-top:14px">Per tipe pesanan</h3>' + hb(a.byTipe) + '<h3 style="margin-top:14px">Per kasir</h3>' + hb(a.byKasir) + '</div>' +
      '</div>' +
      '<div class="card mb"><div class="row wrap mb"><h3 style="margin:0">Performa menu</h3><span class="sp"></span><div class="seg no-print" style="max-width:300px">' + [['qty', 'Porsi'], ['omzet', 'Omzet'], ['laba', 'Laba']].map(x => '<button class="' + (LP.sort === x[0] ? 'on' : '') + '" data-act="lpSort" data-k="' + x[0] + '">' + x[1] + '</button>').join('') + '</div></div>' + (menus.length ? '<div class="tw"><table class="tbl"><thead><tr><th>#</th><th>Menu</th><th class="r">Porsi</th><th class="r">Omzet</th><th class="r">HPP</th><th class="r">Laba</th><th class="r">Margin</th></tr></thead><tbody>' + menus.slice(0, 50).map((m, i) => { const lb = m.omzet - m.hpp, pc = m.omzet ? Math.round(lb / m.omzet * 100) : 0; return '<tr><td class="muted">' + (i + 1) + '</td><td><b>' + esc(m.nama) + '</b></td><td class="r">' + fq(m.qty) + '</td><td class="r">' + rp(m.omzet) + '</td><td class="r">' + rp(m.hpp) + '</td><td class="r b">' + rp(lb) + '</td><td class="r"><span class="chip ' + (pc >= 40 ? 'ok' : pc >= 20 ? 'warn' : 'bad') + '">' + pc + '%</span></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="muted sm">Belum ada penjualan pada periode ini.</div>') + '</div>' +
      '<div class="two">' +
        '<div class="card"><h3>Manajemen Toko (Aset, Sewa &amp; Distribusi)</h3><div class="list">' +
          '<div class="it"><span class="sp">Nilai buku aset saat ini <span class="xs muted">(perolehan ' + rp(tk.nilaiAset) + ')</span></span><b>' + rp(tk.nilaiBuku) + '</b></div>' +
          '<div class="it"><span class="sp">Beban penyusutan periode ini <span class="xs muted">(' + rp(tk.penyusutanBulanan) + '/bln)</span></span><b>' + rp(tk.penyusutanPeriode) + '</b></div>' +
          '<div class="it"><span class="sp">Amortisasi sewa gedung periode ini <span class="xs muted">(' + rp(tk.sewaBulanan) + '/bln)</span></span><b>' + rp(tk.sewaPeriode) + '</b></div>' +
          '<div class="it"><span class="sp">Transport &amp; distribusi (' + (tk.distribusiN || 0) + ' perjalanan)</span><b>' + rp(tk.distribusiPeriode) + '</b></div>' +
          '<div class="it"><span class="sp"><b>Total Beban Manajemen Toko</b></span><b style="color:var(--warn)">' + rp(bebanToko) + '</b></div>' +
        '</div>' + (Object.keys(tk.distByJenis || {}).length ? '<h3 style="margin-top:12px">Rincian Transport &amp; Distribusi</h3>' + hb(tk.distByJenis) : '') + '</div>' +
        '<div class="card"><h3>Biaya Operasional &amp; Kas Dapur Utama</h3>' + hb(d.biaya.byKat) + '<div class="list mt">' +
          '<div class="it"><span class="sp">Belanja bahan dapur utama</span><b>' + rp(d.belanja.total) + '</b></div>' +
          '<div class="it"><span class="sp">Hutang supplier (semua)</span><b style="color:' + (d.hutang.total ? 'var(--warn)' : 'inherit') + '">' + rp(d.hutang.total) + '</b></div>' +
          '<div class="it"><span class="sp">Shift ditutup (' + d.shifts.length + ') · Total selisih kas</span><b style="color:' + (d.shifts.reduce((s, x) => s + x.selisih, 0) === 0 ? 'var(--ok)' : 'var(--bad)') + '">' + rp(d.shifts.reduce((s, x) => s + x.selisih, 0)) + '</b></div>' +
        '</div>' + (d.shifts.filter(x => x.selisih).length ? '<div class="hint mt">Shift dengan selisih: ' + d.shifts.filter(x => x.selisih).map(x => esc(tglIndo(x.tgl).slice(0, -5) + ' [' + x.cabang + '] ' + x.nama + ' (' + rp(x.selisih) + ')')).join(' · ') + '</div>' : '') + '</div>' +
      '</div></div>' +
      '<div class="card no-print"><div class="row wrap mb"><h3 style="margin:0">Daftar transaksi</h3><span class="sp"></span>' + (LP.rows ? '' : '<button class="btn" data-act="lpTrx">Muat daftar transaksi</button>') + '</div><div id="lpTx">' + (LP.rows ? lpTxHTML() : '<div class="muted sm">Muat untuk mencari &amp; memfilter pesanan pada periode ini.</div>') + '</div></div>';
  }
};

async function lpLoad() {
  const [f, t] = lpRange(LP.preset); LP.from = f; LP.to = t; LP.rows = null;
  $('#lpOut').innerHTML = '<div class="sk" style="height:120px;margin-bottom:12px"></div><div class="sk" style="height:220px"></div>';
  const key = 'rpt:' + LP.cabang + ':' + f + ':' + t;
  try {
    const r = await call('report.get', { from: f, to: t, cabang: LP.cabang }, { timeout: 60000 });
    LP.data = r.data; kv.set(key, r.data);
  } catch (e) {
    const c = await kv.get(key);
    if (c) { c._cache = true; LP.data = c; toast('Offline — menampilkan data tersimpan di perangkat', 'bad'); }
    else { LP.data = null; $('#lpOut').innerHTML = '<div class="empty"><div class="big">📡</div>' + esc(needNet(e)) + '</div>'; return; }
  }
  PAGES.laporan.out();
}

ACT.lpCab = el => { LP.cabang = el.dataset.c; LP.data = null; LP.rows = null; PAGES.laporan.render(); };
ACT.lpPreset = el => { LP.preset = el.dataset.k; LP.data = null; PAGES.laporan.render(); };
ACT.lpGo = () => { if (LP.preset === 'custom') { LP.from = $('#lpF').value; LP.to = $('#lpT').value; if (!LP.from || !LP.to || LP.from > LP.to) return toast('Rentang tanggal tidak valid', 'bad'); } lpLoad(); };
ACT.lpSort = el => { LP.sort = el.dataset.k; PAGES.laporan.out(); };
ACT.lpTrx = async () => {
  try { const r = await call('trx.range', { from: LP.from, to: LP.to, cabang: LP.cabang }, { timeout: 60000 }); LP.rows = r.data.rows; LP.rowsTotal = r.data.total; LP.page = 0; PAGES.laporan.out(); }
  catch (e) { toast(needNet(e), 'bad'); }
};
function lpFiltered() {
  const q = LP.q.toLowerCase();
  return (LP.rows || []).filter(t => (LP.met === 'all' || t.metode_bayar === LP.met) && (LP.tipe === 'all' || t.tipe === LP.tipe) && (!q || [t.no_pesanan, t.cabang, t.meja, t.pelanggan, t.telp, t.kasir, ...(t.items || []).map(i => i.nama)].join(' ').toLowerCase().includes(q))).sort((a, b) => String(b.tanggal_waktu).localeCompare(String(a.tanggal_waktu)));
}
function lpTxHTML() {
  const l = lpFiltered(), per = 50, pages = Math.max(1, Math.ceil(l.length / per)); LP.page = Math.min(LP.page, pages - 1);
  return '<div class="row wrap mb"><input class="in" style="flex:1;min-width:150px" data-in="lpQ" placeholder="🔍 Cari no, pelanggan, menu, kasir…" value="' + esc(LP.q) + '"><select class="sel" style="max-width:140px" data-ch="lpMet"><option value="all">Semua bayar</option>' + METODE.map(x => '<option' + (LP.met === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select><select class="sel" style="max-width:140px" data-ch="lpTipe"><option value="all">Semua tipe</option>' + TIPE.map(x => '<option' + (LP.tipe === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></div><div class="sm muted mb">' + l.length + ' pesanan' + (LP.rowsTotal > LP.rows.length ? ' (dibatasi ' + LP.rows.length + ' terbaru dari ' + LP.rowsTotal + ')' : '') + '</div>' +
    (l.length ? '<div class="tw"><table class="tbl"><thead><tr><th>Waktu</th><th>No</th><th>Cabang</th><th>Pesanan</th><th>Kasir</th><th>Bayar</th><th class="r">Total</th></tr></thead><tbody>' + l.slice(LP.page * per, LP.page * per + per).map(t => '<tr class="click" data-act="trxOpen" data-id="' + esc(t.id_transaksi) + '"><td class="sm">' + esc(String(t.tanggal_waktu).substr(5, 11)) + '</td><td>#' + esc(t.no_pesanan) + '</td><td><span class="chip ' + ((t.cabang || 'SBW') === 'SBW' ? 'pri' : 'info') + '">' + esc(t.cabang || 'SBW') + '</span></td><td class="sm">' + esc((t.items || []).map(i => i.qty + '× ' + i.nama).join(', ')).slice(0, 55) + '</td><td class="sm">' + esc(t.kasir) + '</td><td class="sm">' + esc(t.metode_bayar) + '</td><td class="r b">' + rp(t.total) + (t.status === 'VOID' ? ' <span class="chip bad">VOID</span>' : '') + '</td></tr>').join('') + '</tbody></table></div><div class="row mt"><button class="btn sm" data-act="lpPg" data-d="-1"' + (LP.page ? '' : ' disabled') + '>‹</button><span class="sm muted">Hal ' + (LP.page + 1) + ' / ' + pages + '</span><button class="btn sm" data-act="lpPg" data-d="1"' + (LP.page < pages - 1 ? '' : ' disabled') + '>›</button></div>' : '<div class="empty">Tidak ada pesanan yang cocok.</div>');
}
const lpRedraw = () => { const b = $('#lpTx'); if (b) b.innerHTML = lpTxHTML(); };
INP.lpQ = el => { LP.q = el.value; LP.page = 0; lpRedraw(); const n = $('[data-in=lpQ]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
CHG.lpMet = el => { LP.met = el.value; LP.page = 0; lpRedraw(); };
CHG.lpTipe = el => { LP.tipe = el.value; LP.page = 0; lpRedraw(); };
ACT.lpPg = el => { LP.page += +el.dataset.d; lpRedraw(); };

ACT.lpCSV = () => {
  const d = LP.data; if (!d) return toast('Tampilkan laporan dulu', 'bad'); const a = d.agg;
  const tk = d.toko || { nilaiAset: 0, nilaiBuku: 0, penyusutanPeriode: 0, sewaPeriode: 0, distribusiPeriode: 0 };
  const bebanToko = num(tk.sewaPeriode) + num(tk.distribusiPeriode) + num(tk.penyusutanPeriode);
  const rows = [
    ['LAPORAN ' + (d.nama_cabang || cfg().namaUsaha)], ['Periode', d.from, d.to], [],
    ['Ringkasan'], ['Penjualan', a.omzet], ['HPP', a.hpp], ['Laba kotor', a.laba],
    ['Biaya operasional', d.biaya.total], ['Amortisasi sewa gedung', tk.sewaPeriode],
    ['Transport & distribusi', tk.distribusiPeriode], ['Penyusutan inventaris', tk.penyusutanPeriode],
    ['Laba bersih lengkap', a.laba - d.biaya.total - bebanToko], ['Nilai buku aset saat ini', tk.nilaiBuku], ['Pesanan', a.n]
  ];
  if (d.cabang === 'ALL' && d.perCabang) {
    rows.push([], ['Rekap Per Cabang', 'Tipe', 'Pesanan', 'Penjualan', 'HPP', 'Laba Kotor', 'Biaya Op', 'Sewa', 'Distribusi', 'Penyusutan', 'Laba Bersih']);
    d.perCabang.forEach(c => rows.push([c.nama, c.tipe, c.n, c.omzet, c.hpp, c.laba, c.biaya, c.sewa || 0, c.distribusi || 0, c.penyusutan || 0, c.bersih]));
  }
  rows.push([], ['Menu', 'Porsi', 'Omzet', 'HPP', 'Laba']);
  Object.keys(a.byMenu).map(k => a.byMenu[k]).sort((x, y) => y.qty - x.qty).forEach(m => rows.push([m.nama, m.qty, m.omzet, m.hpp, m.omzet - m.hpp]));
  rows.push([], ['Per hari', 'Pesanan', 'Penjualan', 'HPP']); Object.keys(a.byDay).sort().forEach(k => rows.push([k, a.byDay[k].n, a.byDay[k].omzet, a.byDay[k].hpp]));
  rows.push([], ['Biaya Operasional', 'Jumlah']); Object.keys(d.biaya.byKat).forEach(k => rows.push([k, d.biaya.byKat[k]]));
  if (LP.rows) {
    rows.push([], ['Waktu', 'No', 'Cabang', 'Kasir', 'Tipe', 'Meja', 'Pelanggan', 'Bayar', 'Subtotal', 'Diskon', 'Pajak', 'Total', 'HPP', 'Status', 'Pesanan']);
    LP.rows.forEach(t => rows.push([t.tanggal_waktu, t.no_pesanan, t.cabang || 'SBW', t.kasir, t.tipe, t.meja, t.pelanggan, t.metode_bayar, t.subtotal, t.diskon, t.pajak, t.total, t.hpp, t.status, (t.items || []).map(i => i.qty + 'x ' + i.nama).join('; ')]));
  }
  download('laporan-miepedia-' + LP.cabang.toLowerCase() + '-' + d.from + '_' + d.to + '.csv', toCSV(rows));
  toast(LP.rows ? 'CSV (ringkasan + transaksi) diunduh' : 'CSV ringkasan diunduh', 'ok');
};
ACT.lpPrint = () => { const o = $('#lpOut .rpt-print'); if (!o) return toast('Tampilkan laporan dulu', 'bad'); printHTML('<div class="rpt-print" style="font-family:system-ui,sans-serif;color:#000">' + o.innerHTML + '</div>'); };
ACT.lpMail = async () => {
  const jenis = LP.from === LP.to ? 'harian' : (LP.preset === 'lastmonth' || LP.preset === 'month' || LP.preset === '30d') ? 'bulanan' : 'mingguan';
  const ok = await confirmDlg('Kirim rekap ' + jenis + ' (' + branchLabel(LP.cabang) + ') ke email Owner sekarang?', { ok: 'Kirim' }); if (!ok) return;
  try { const r = await call('email.kirim', { jenis, cabang: LP.cabang }, { timeout: 60000 }); toast(r.message, 'ok'); } catch (e) { toast(needNet(e), 'bad'); }
};
