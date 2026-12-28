'use strict';
/* MIE PEDIA v2.1.0 · toko — Manajemen Toko: Inventaris & Penyusutan Aset, Sewa Gedung, Transport & Distribusi */
const TK = { tab: 'ringkas', cab: 'ALL' };

const ASET_KAT = ['Peralatan Dapur', 'Furnitur & Meja', 'Elektronik & Kasir', 'Gerobak & Booth', 'Kendaraan', 'Renovasi Bangunan', 'Lainnya'];
const DIST_JENIS = ['Distribusi ke Cabang', 'BBM / Bensin', 'Belanja Pasar', 'Servis Kendaraan', 'Kurir / Ongkir', 'Lainnya'];

function calcAssetDep(a, refYmd) {
  refYmd = refYmd || todayStr();
  const harga = num(a.harga_beli), res = Math.min(harga, num(a.nilai_residu)), umur = Math.max(1, num(a.umur_bulan));
  const perBulan = (harga - res) / umur;
  const d0 = new Date((a.tgl_beli || refYmd) + 'T00:00:00'), d1 = new Date(refYmd + 'T00:00:00');
  const bulanPakai = Math.max(0, Math.min(umur, Math.floor((d1 - d0) / (30.4375 * 864e5))));
  const akum = Math.round(Math.min(harga - res, perBulan * bulanPakai));
  return { perBulan: Math.round(perBulan), bulanPakai, sisaBulan: Math.max(0, umur - bulanPakai), akum, nilaiBuku: Math.max(res, harga - akum), habis: bulanPakai >= umur };
}
function calcRentInfo(r) {
  const d0 = new Date(r.mulai + 'T00:00:00'), d1 = new Date(r.selesai + 'T00:00:00'), now = new Date(todayStr() + 'T00:00:00');
  const hariTotal = Math.max(1, Math.round((d1 - d0) / 864e5));
  const sisaHari = Math.round((d1 - now) / 864e5);
  const perBulan = Math.round((num(r.nilai_kontrak) / hariTotal) * 30.4375);
  return { hariTotal, sisaHari, perBulan, aktifSekarang: todayStr() >= r.mulai && todayStr() <= r.selesai };
}

PAGES.toko = {
  title: 'Manajemen Toko', live: true,
  render() {
    if (!isInduk()) {
      $('#pg-toko').innerHTML = '<div class="empty"><div class="big">🏢</div>Manajemen Toko hanya tersedia untuk Owner &amp; Induk (Sri Bhawono).</div>';
      return;
    }
    const T = isOwner()
      ? [['ringkas', '📊 Ringkasan'], ['aset', '🪑 Inventaris & Penyusutan'], ['sewa', '🏠 Sewa Gedung'], ['dist', '🚚 Transport & Distribusi']]
      : [['dist', '🚚 Transport & Distribusi']];
    if (!T.some(t => t[0] === TK.tab)) TK.tab = T[0][0];

    const cabSel = isOwner()
      ? '<select class="sel" style="max-width:240px" data-ch="tkCab"><option value="ALL">Semua Cabang (Gabungan)</option>' + branches().map(b => '<option value="' + esc(b.id_cabang) + '"' + (TK.cab === b.id_cabang ? ' selected' : '') + '>' + esc(b.nama) + '</option>').join('') + '</select>'
      : '';

    $('#pg-toko').innerHTML =
      '<div class="row wrap mb"><div class="tabs" style="margin:0;border:0;padding:0;flex:1">' + T.map(t => '<button class="tab' + (TK.tab === t[0] ? ' on' : '') + '" data-act="tkTab" data-k="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' + cabSel + '</div>' +
      '<div id="tkBody"></div>';
    ({ ringkas: tabTkRingkas, aset: tabTkAset, sewa: tabTkSewa, dist: tabTkDist }[TK.tab])();
  }
};
ACT.tkTab = el => { TK.tab = el.dataset.k; PAGES.toko.render(); };
CHG.tkCab = el => { TK.cab = el.value; PAGES.toko.render(); };

/* ---------- 1. Ringkasan Manajemen Toko ---------- */
function tabTkRingkas() {
  const fCab = x => TK.cab === 'ALL' || (x.cabang || 'SBW') === TK.cab;
  const assets = (S.assets || []).filter(fCab);
  const rents = (S.rents || []).filter(fCab);
  const bln = todayStr().substr(0, 7);
  const distBln = (S.distribution || []).filter(d => fCab(d) && String(d.tanggal).substr(0, 7) === bln);

  let totPerolehan = 0, totBuku = 0, totAkum = 0, depBulan = 0;
  assets.forEach(a => {
    const d = calcAssetDep(a);
    totPerolehan += num(a.harga_beli); totBuku += d.nilaiBuku; totAkum += d.akum;
    if (!d.habis) depBulan += d.perBulan;
  });
  let sewaBulan = 0, sewaKontrak = 0;
  rents.forEach(r => { const ri = calcRentInfo(r); sewaKontrak += num(r.nilai_kontrak); if (ri.aktifSekarang) sewaBulan += ri.perBulan; });
  const totDistBln = distBln.reduce((s, d) => s + num(d.biaya), 0);

  const perCabRows = branches().map(b => {
    const aL = (S.assets || []).filter(x => (x.cabang || 'SBW') === b.id_cabang);
    const rL = (S.rents || []).filter(x => (x.cabang || 'SBW') === b.id_cabang);
    const dL = (S.distribution || []).filter(x => (x.cabang || 'SDR') === b.id_cabang && String(x.tanggal).substr(0, 7) === bln);
    const nBuku = aL.reduce((s, x) => s + calcAssetDep(x).nilaiBuku, 0);
    const depB = aL.reduce((s, x) => { const c = calcAssetDep(x); return s + (c.habis ? 0 : c.perBulan); }, 0);
    const swB = rL.reduce((s, x) => { const c = calcRentInfo(x); return s + (c.aktifSekarang ? c.perBulan : 0); }, 0);
    const dstB = dL.reduce((s, x) => s + num(x.biaya), 0);
    return '<tr><td><b>' + esc(b.nama) + '</b></td><td><span class="chip ' + (b.tipe === 'INDUK' ? 'pri' : 'info') + '">' + esc(b.tipe) + '</span></td><td class="r">' + aL.length + ' unit</td><td class="r">' + rp(nBuku) + '</td><td class="r">' + rp(depB) + '</td><td class="r">' + rp(swB) + '</td><td class="r">' + rp(dstB) + '</td><td class="r b">' + rp(depB + swB + dstB) + '</td></tr>';
  }).join('');

  $('#tkBody').innerHTML =
    '<div class="kpis">' +
      '<div class="kpi pri"><div class="l">Nilai Buku Aset Saat Ini</div><div class="v">' + rp(totBuku) + '</div></div>' +
      '<div class="kpi"><div class="l">Total Harga Perolehan Aset</div><div class="v">' + rp(totPerolehan) + '</div></div>' +
      '<div class="kpi"><div class="l">Akumulasi Penyusutan</div><div class="v" style="color:var(--warn)">' + rp(totAkum) + '</div></div>' +
      '<div class="kpi"><div class="l">Beban Penyusutan / Bulan</div><div class="v">' + rp(depBulan) + '</div></div>' +
      '<div class="kpi"><div class="l">Beban Sewa Gedung / Bulan</div><div class="v">' + rp(sewaBulan) + '</div></div>' +
      '<div class="kpi"><div class="l">Transport &amp; Distribusi (Bln Ini)</div><div class="v">' + rp(totDistBln) + '</div></div>' +
      '<div class="kpi"><div class="l">Total Beban Tetap + Distribusi / Bln</div><div class="v" style="color:var(--bad)">' + rp(depBulan + sewaBulan + totDistBln) + '</div></div>' +
      '<div class="kpi"><div class="l">Total Nilai Kontrak Sewa</div><div class="v">' + rp(sewaKontrak) + '</div></div>' +
    '</div>' +
    '<div class="card"><h3>Rekap Manajemen Toko Per Cabang (Estimasi Bulanan)</h3><div class="tw"><table class="tbl"><thead><tr><th>Cabang</th><th>Tipe</th><th class="r">Aset</th><th class="r">Nilai Buku</th><th class="r">Penyusutan/Bln</th><th class="r">Sewa/Bln</th><th class="r">Distribusi Bln Ini</th><th class="r">Total Beban/Bln</th></tr></thead><tbody>' +
      perCabRows +
      '<tr class="totrow"><td colspan="3">TOTAL GABUNGAN</td><td class="r">' + rp(totBuku) + '</td><td class="r">' + rp(depBulan) + '</td><td class="r">' + rp(sewaBulan) + '</td><td class="r">' + rp(totDistBln) + '</td><td class="r">' + rp(depBulan + sewaBulan + totDistBln) + '</td></tr>' +
    '</tbody></table></div><div class="hint mt">Metode penyusutan: <b>Garis Lurus (Straight-Line)</b> = (Harga Perolehan − Nilai Residu) ÷ Umur Ekonomis (bulan). Beban ini otomatis masuk ke Laporan Laba Bersih Lengkap.</div></div>';
}

/* ---------- 2. Inventaris & Penyusutan Aset ---------- */
function tabTkAset() {
  const list = (S.assets || []).filter(a => TK.cab === 'ALL' || (a.cabang || 'SBW') === TK.cab);
  $('#tkBody').innerHTML =
    '<div class="row wrap mb"><button class="btn pri" data-act="astForm" data-id="">＋ Tambah Inventaris / Aset</button><span class="sp"></span><span class="chip">' + list.length + ' item inventaris</span></div>' +
    (list.length
      ? '<div class="card" style="padding:0"><div class="tw"><table class="tbl"><thead><tr><th>Aset / Inventaris</th><th>Cabang</th><th>Tgl Beli</th><th class="r">Perolehan</th><th class="r">Umur</th><th class="r">Susut / Bln</th><th class="r">Akum. Susut</th><th class="r">Nilai Buku</th><th>Kondisi</th><th></th></tr></thead><tbody>' +
        list.map(a => {
          const d = calcAssetDep(a);
          const kCls = a.kondisi === 'Baik' ? 'ok' : (a.kondisi === 'Rusak' ? 'bad' : 'warn');
          return '<tr><td><b>' + esc(a.nama) + '</b> <span class="xs muted">×' + num(a.qty) + '</span><div class="xs muted">' + esc(a.kategori) + (a.catatan ? ' · ' + esc(a.catatan) : '') + '</div></td>' +
            '<td><span class="chip ' + ((a.cabang || 'SBW') === 'SBW' ? 'pri' : 'info') + '">' + esc(a.cabang || 'SBW') + '</span></td>' +
            '<td class="sm">' + tglIndo(a.tgl_beli) + '</td>' +
            '<td class="r">' + rp(a.harga_beli) + '</td>' +
            '<td class="r sm">' + d.bulanPakai + '/' + num(a.umur_bulan) + ' bln</td>' +
            '<td class="r">' + (d.habis ? '<span class="muted">Lunas susut</span>' : rp(d.perBulan)) + '</td>' +
            '<td class="r" style="color:var(--warn)">' + rp(d.akum) + '</td>' +
            '<td class="r b">' + rp(d.nilaiBuku) + '</td>' +
            '<td><span class="chip ' + kCls + '">' + esc(a.kondisi) + '</span></td>' +
            '<td class="r"><button class="btn sm" data-act="astForm" data-id="' + esc(a.id_aset) + '">Ubah</button></td></tr>';
        }).join('') +
        '</tbody></table></div></div>'
      : '<div class="empty"><div class="big">🪑</div>Belum ada data inventaris toko. Tambahkan kompor, freezer, meja, kursi, mesin kasir, dll.</div>');
}

ACT.astForm = el => {
  const a = (S.assets || []).find(x => x.id_aset === el.dataset.id) || null;
  const md = openModal({
    title: a ? 'Ubah Inventaris: ' + a.nama : 'Tambah Inventaris / Aset Toko', wide: true,
    body:
      '<div class="grid2"><div class="fld"><label>Nama aset / inventaris <span class="req">*</span></label><input class="in" id="aN" value="' + esc(a ? a.nama : '') + '" placeholder="mis. Kompor High Pressure 2 Tungku"></div>' +
      '<div class="fld"><label>Lokasi Cabang</label><select class="sel" id="aC">' + branches().map(b => '<option value="' + esc(b.id_cabang) + '"' + (a && a.cabang === b.id_cabang ? ' selected' : '') + '>' + esc(b.nama) + '</option>').join('') + '<option value="ALL"' + (a && a.cabang === 'ALL' ? ' selected' : '') + '>Umum / Bersama</option></select></div></div>' +
      '<div class="grid3"><div class="fld"><label>Kategori</label><select class="sel" id="aK">' + ASET_KAT.map(k => '<option' + (a && a.kategori === k ? ' selected' : '') + '>' + k + '</option>').join('') + '</select></div>' +
      '<div class="fld"><label>Tanggal perolehan</label><input type="date" class="in" id="aT" value="' + esc(a ? a.tgl_beli : todayStr()) + '"></div>' +
      '<div class="fld"><label>Jumlah (unit)</label><input class="in m" id="aQ" inputmode="numeric" value="' + (a ? num(a.qty) : 1) + '"></div></div>' +
      '<div class="grid3"><div class="fld"><label>Total Harga Perolehan (Rp) <span class="req">*</span></label><input class="in m" id="aH" data-money inputmode="numeric" value="' + (a ? rpn(a.harga_beli) : '') + '"></div>' +
      '<div class="fld"><label>Nilai Residu / Sisa (Rp)</label><input class="in m" id="aR" data-money inputmode="numeric" value="' + (a ? rpn(a.nilai_residu) : '0') + '"><span class="hint">Perkiraan nilai jual di akhir umur.</span></div>' +
      '<div class="fld"><label>Umur Ekonomis (bulan)</label><input class="in m" id="aU" inputmode="numeric" value="' + (a ? num(a.umur_bulan) : 36) + '"><span class="hint">Mis. 36 bln (3 thn), 60 bln (5 thn).</span></div></div>' +
      '<div class="grid2"><div class="fld"><label>Kondisi</label><select class="sel" id="aKd">' + ['Baik', 'Perlu Servis', 'Rusak'].map(x => '<option' + (a && a.kondisi === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></div>' +
      '<div class="fld"><label>Catatan</label><input class="in" id="aCt" value="' + esc(a ? a.catatan : '') + '" placeholder="merk, garansi, dll"></div></div>' +
      '<div class="note" id="aPrev">Perkiraan penyusutan: —</div><div id="aErr" class="err hidden mt"></div>',
    foot: (a ? '<button class="btn dng" id="aDel">Hapus</button>' : '') + '<button class="btn" data-x>Batal</button><button class="btn pri" id="aOk">Simpan Aset</button>'
  });
  const prev = () => {
    const h = num($('#aH', md.el).value), r = num($('#aR', md.el).value), u = Math.max(1, num($('#aU', md.el).value));
    const bln = Math.round(Math.max(0, h - r) / u);
    $('#aPrev', md.el).innerHTML = '📉 Perkiraan penyusutan garis lurus: <b>' + rp(bln) + ' / bulan</b> (' + rp(bln * 12) + ' / tahun)';
  };
  ['#aH', '#aR', '#aU'].forEach(s => { $(s, md.el).oninput = prev; }); prev();
  if (a && $('#aDel', md.el)) {
    $('#aDel', md.el).onclick = async () => {
      if (!(await confirmDlg('Hapus aset "' + a.nama + '"?', { danger: true, ok: 'Hapus' }))) return;
      try { await call('asset.delete', { id_aset: a.id_aset }); S.vers.Assets = -1; md.close(); toast('Aset dihapus', 'ok'); await syncNow(); }
      catch (x) { $('#aErr', md.el).textContent = needNet(x); $('#aErr', md.el).classList.remove('hidden'); }
    };
  }
  $('#aOk', md.el).onclick = async () => {
    try {
      await call('asset.save', { id_aset: a ? a.id_aset : '', cabang: $('#aC', md.el).value, nama: $('#aN', md.el).value.trim(), kategori: $('#aK', md.el).value, tgl_beli: $('#aT', md.el).value, qty: num($('#aQ', md.el).value), harga_beli: num($('#aH', md.el).value), nilai_residu: num($('#aR', md.el).value), umur_bulan: num($('#aU', md.el).value), kondisi: $('#aKd', md.el).value, catatan: $('#aCt', md.el).value.trim() });
      S.vers.Assets = -1; md.close(); toast('Inventaris/aset tersimpan', 'ok'); await syncNow();
    } catch (x) { $('#aErr', md.el).textContent = needNet(x); $('#aErr', md.el).classList.remove('hidden'); }
  };
};

/* ---------- 3. Sewa Gedung / Tempat Usaha ---------- */
function tabTkSewa() {
  const list = (S.rents || []).filter(r => TK.cab === 'ALL' || (r.cabang || 'SBW') === TK.cab);
  $('#tkBody').innerHTML =
    '<div class="row wrap mb"><button class="btn pri" data-act="swForm" data-id="">＋ Tambah Kontrak Sewa Gedung</button></div>' +
    (list.length
      ? '<div class="card" style="padding:0"><div class="tw"><table class="tbl"><thead><tr><th>Lokasi / Kontrak</th><th>Cabang</th><th>Periode Sewa</th><th class="r">Nilai Kontrak</th><th class="r">Beban / Bln</th><th>Sisa Masa</th><th>Bayar</th><th></th></tr></thead><tbody>' +
        list.map(r => {
          const ri = calcRentInfo(r);
          const sCls = ri.sisaHari < 0 ? 'bad' : ri.sisaHari <= 30 ? 'warn' : 'ok';
          return '<tr><td><b>' + esc(r.nama) + '</b><div class="xs muted">Pemilik: ' + esc(r.pemilik || '—') + (r.telp ? ' · ' + esc(r.telp) : '') + '</div></td>' +
            '<td><span class="chip ' + ((r.cabang || 'SBW') === 'SBW' ? 'pri' : 'info') + '">' + esc(r.cabang || 'SBW') + '</span></td>' +
            '<td class="sm">' + tglIndo(r.mulai) + ' – ' + tglIndo(r.selesai) + '</td>' +
            '<td class="r b">' + rp(r.nilai_kontrak) + '</td>' +
            '<td class="r">' + rp(ri.perBulan) + '</td>' +
            '<td><span class="chip ' + sCls + '">' + (ri.sisaHari < 0 ? 'Berakhir' : ri.sisaHari + ' hari lagi') + '</span></td>' +
            '<td><span class="chip ' + (r.status === 'LUNAS' ? 'ok' : 'warn') + '">' + esc(r.status) + '</span></td>' +
            '<td class="r"><button class="btn sm" data-act="swForm" data-id="' + esc(r.id_sewa) + '">Ubah</button></td></tr>';
        }).join('') +
        '</tbody></table></div></div>'
      : '<div class="empty"><div class="big">🏠</div>Belum ada data kontrak sewa gedung/ruko.</div>');
}

ACT.swForm = el => {
  const r = (S.rents || []).find(x => x.id_sewa === el.dataset.id) || null;
  const md = openModal({
    title: r ? 'Ubah Sewa Gedung: ' + r.nama : 'Tambah Kontrak Sewa Gedung', wide: true,
    body:
      '<div class="grid2"><div class="fld"><label>Nama lokasi / gedung <span class="req">*</span></label><input class="in" id="swN" value="' + esc(r ? r.nama : '') + '" placeholder="mis. Ruko Mie Pedia Sidorejo"></div>' +
      '<div class="fld"><label>Cabang</label><select class="sel" id="swC">' + branches().map(b => '<option value="' + esc(b.id_cabang) + '"' + (r && r.cabang === b.id_cabang ? ' selected' : '') + '>' + esc(b.nama) + '</option>').join('') + '</select></div></div>' +
      '<div class="grid2"><div class="fld"><label>Nama pemilik gedung</label><input class="in" id="swP" value="' + esc(r ? r.pemilik : '') + '"></div><div class="fld"><label>No. Telp / WA pemilik</label><input class="in" id="swT" value="' + esc(r ? r.telp : '') + '"></div></div>' +
      '<div class="grid2"><div class="fld"><label>Tanggal mulai <span class="req">*</span></label><input type="date" class="in" id="swM" value="' + esc(r ? r.mulai : todayStr()) + '"></div><div class="fld"><label>Tanggal berakhir <span class="req">*</span></label><input type="date" class="in" id="swS" value="' + esc(r ? r.selesai : addDaysStr(todayStr(), 365)) + '"></div></div>' +
      '<div class="grid2"><div class="fld"><label>Total nilai kontrak (Rp) <span class="req">*</span></label><input class="in m" id="swV" data-money inputmode="numeric" value="' + (r ? rpn(r.nilai_kontrak) : '') + '"></div><div class="fld"><label>Sudah dibayar (Rp)</label><input class="in m" id="swB" data-money inputmode="numeric" value="' + (r ? rpn(r.dibayar) : '') + '"></div></div>' +
      '<div class="fld"><label>Catatan kontrak</label><input class="in" id="swCt" value="' + esc(r ? r.catatan : '') + '" placeholder="mis. termasuk air sumur, tidak termasuk listrik"></div>' +
      '<div id="swErr" class="err hidden"></div>',
    foot: (r ? '<button class="btn dng" id="swDel">Hapus</button>' : '') + '<button class="btn" data-x>Batal</button><button class="btn pri" id="swOk">Simpan Sewa</button>'
  });
  if (r && $('#swDel', md.el)) {
    $('#swDel', md.el).onclick = async () => {
      if (!(await confirmDlg('Hapus kontrak sewa "' + r.nama + '"?', { danger: true, ok: 'Hapus' }))) return;
      try { await call('rent.delete', { id_sewa: r.id_sewa }); S.vers.Rents = -1; md.close(); toast('Sewa dihapus', 'ok'); await syncNow(); }
      catch (x) { $('#swErr', md.el).textContent = needNet(x); $('#swErr', md.el).classList.remove('hidden'); }
    };
  }
  $('#swOk', md.el).onclick = async () => {
    try {
      const val = num($('#swV', md.el).value);
      const byrRaw = $('#swB', md.el).value.trim();
      await call('rent.save', { id_sewa: r ? r.id_sewa : '', cabang: $('#swC', md.el).value, nama: $('#swN', md.el).value.trim(), pemilik: $('#swP', md.el).value.trim(), telp: $('#swT', md.el).value.trim(), mulai: $('#swM', md.el).value, selesai: $('#swS', md.el).value, nilai_kontrak: val, dibayar: byrRaw === '' ? val : num(byrRaw), catatan: $('#swCt', md.el).value.trim() });
      S.vers.Rents = -1; md.close(); toast('Data sewa gedung tersimpan', 'ok'); await syncNow();
    } catch (x) { $('#swErr', md.el).textContent = needNet(x); $('#swErr', md.el).classList.remove('hidden'); }
  };
};

/* ---------- 4. Transportasi & Distribusi ---------- */
function tabTkDist() {
  const list = (S.distribution || []).filter(d => TK.cab === 'ALL' || (d.cabang || 'SDR') === TK.cab).slice().reverse();
  const tot = list.reduce((s, d) => s + num(d.biaya), 0);
  $('#tkBody').innerHTML =
    '<div class="row wrap mb"><button class="btn pri" data-act="dsForm">＋ Catat Transport / Distribusi</button><span class="sp"></span><span class="chip">Total tercatat: ' + rp(tot) + '</span></div>' +
    (list.length
      ? '<div class="card" style="padding:0"><div class="tw"><table class="tbl"><thead><tr><th>Tanggal</th><th>Beban Cabang</th><th>Rute &amp; Jenis</th><th class="r">Jarak</th><th>Petugas</th><th class="r">Biaya</th><th></th></tr></thead><tbody>' +
        list.map(d => '<tr><td class="sm">' + tglIndo(d.tanggal) + '</td><td><span class="chip ' + ((d.cabang || 'SDR') === 'SBW' ? 'pri' : 'info') + '">' + esc(d.cabang || 'SDR') + '</span></td><td><b>' + esc(d.rute) + '</b><div class="xs muted">' + esc(d.jenis) + (d.catatan ? ' · ' + esc(d.catatan) : '') + '</div></td><td class="r sm">' + (num(d.jarak_km) ? fq(d.jarak_km) + ' km' : '—') + '</td><td class="sm">' + esc(d.petugas) + '</td><td class="r b">' + rp(d.biaya) + '</td><td class="r">' + (isOwner() ? '<button class="btn sm dng" data-act="dsDel" data-id="' + esc(d.id_dist) + '">Hapus</button>' : '') + '</td></tr>').join('') +
        '</tbody></table></div></div>'
      : '<div class="empty"><div class="big">🚚</div>Belum ada catatan biaya transportasi &amp; distribusi bahan ke cabang.</div>');
}

ACT.dsForm = () => {
  const md = openModal({
    title: 'Catat Transportasi & Distribusi Bahan',
    body:
      '<div class="grid2"><div class="fld"><label>Tanggal</label><input type="date" class="in" id="dsT" value="' + todayStr() + '"></div>' +
      '<div class="fld"><label>Beban Cabang</label><select class="sel" id="dsC">' + branches().map(b => '<option value="' + esc(b.id_cabang) + '"' + (b.id_cabang === 'SDR' ? ' selected' : '') + '>' + esc(b.nama) + '</option>').join('') + '<option value="ALL">Umum / Gabungan</option></select></div></div>' +
      '<div class="grid2"><div class="fld"><label>Jenis biaya</label><select class="sel" id="dsJ">' + DIST_JENIS.map(j => '<option>' + j + '</option>').join('') + '</select></div>' +
      '<div class="fld"><label>Rute / Tujuan</label><input class="in" id="dsR" value="Sri Bhawono → Sidorejo"></div></div>' +
      '<div class="grid3"><div class="fld"><label>Biaya (Rp) <span class="req">*</span></label><input class="in m" id="dsB" data-money inputmode="numeric" placeholder="0"></div>' +
      '<div class="fld"><label>Jarak (km)</label><input class="in m" id="dsK" inputmode="decimal" placeholder="opsional"></div>' +
      '<div class="fld"><label>Petugas / Driver</label><input class="in" id="dsP" value="' + esc(S.user ? S.user.nama : '') + '"></div></div>' +
      '<div class="fld"><label>Catatan (bahan yg dikirim, BBM, dll)</label><input class="in" id="dsCt" placeholder="mis. Kirim 10kg mie basah + bumbu + bensin"></div>' +
      '<div id="dsErr" class="err hidden"></div>',
    foot: '<button class="btn" data-x>Batal</button><button class="btn pri" id="dsOk">Simpan</button>'
  });
  $('#dsOk', md.el).onclick = async () => {
    try {
      await call('dist.save', { id_dist: uid('DST'), tanggal: $('#dsT', md.el).value, cabang: $('#dsC', md.el).value, jenis: $('#dsJ', md.el).value, rute: $('#dsR', md.el).value.trim(), biaya: num($('#dsB', md.el).value), jarak_km: num($('#dsK', md.el).value), petugas: $('#dsP', md.el).value.trim(), catatan: $('#dsCt', md.el).value.trim() });
      S.vers.Distribution = -1; md.close(); toast('Biaya transport/distribusi tercatat', 'ok'); await syncNow();
    } catch (x) { $('#dsErr', md.el).textContent = needNet(x); $('#dsErr', md.el).classList.remove('hidden'); }
  };
};
ACT.dsDel = async el => {
  if (!(await confirmDlg('Batalkan catatan transport/distribusi ini?', { danger: true, ok: 'Batalkan' }))) return;
  try { await call('dist.delete', { id_dist: el.dataset.id }); S.vers.Distribution = -1; toast('Catatan dibatalkan', 'ok'); await syncNow(); }
  catch (x) { toast(needNet(x), 'bad'); }
};
