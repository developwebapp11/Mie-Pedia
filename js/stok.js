'use strict';
/* MIE PEDIA v2.0.0 · stok — Dapur Utama (Sri Bhawono Induk): Bahan, Belanja, Waste/Opname, Log Stok & Biaya Operasional */
const ST = { tab: 'bahan', q: '' };
const BY = { cab: 'ALL' };

PAGES.stok = {
  title: 'Dapur Utama & Stok', live: true,
  render() {
    if (!isInduk()) {
      $('#pg-stok').innerHTML = '<div class="empty"><div class="big">🏠</div>Pengelolaan bahan &amp; dapur utama hanya tersedia di <b>Mie Pedia Sri Bhawono (Induk)</b>.</div>';
      return;
    }
    const T = [['bahan', '📦 Stok Bahan'], ['beli', '🛒 Belanja'], ['log', '📜 Riwayat Stok']];
    $('#pg-stok').innerHTML =
      '<div class="note mb">🏠 <b>Dapur Utama: Mie Pedia Sri Bhawono (Induk)</b> — Semua penjualan dari Sri Bhawono &amp; Cabang Sidorejo otomatis memotong stok bahan di sini.</div>' +
      '<div class="tabs">' + T.map(t => '<button class="tab' + (ST.tab === t[0] ? ' on' : '') + '" data-act="stTab" data-k="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
      '<div id="stBody"></div>';
    ({ bahan: tabBahan, beli: tabBeli, log: tabLog }[ST.tab])();
  }
};
ACT.stTab = el => { ST.tab = el.dataset.k; PAGES.stok.render(); };

function tabBahan() {
  const q = ST.q.toLowerCase();
  const list = S.bahan.filter(b => !q || (b.nama + ' ' + b.kategori).toLowerCase().includes(q)).sort((a, b) => a.nama.localeCompare(b.nama));
  $('#stBody').innerHTML =
    '<div class="row wrap mb">' +
      '<input class="in" style="flex:1;min-width:160px" data-in="stQ" placeholder="🔍 Cari bahan…" value="' + esc(ST.q) + '">' +
      '<button class="btn" data-act="stWaste">🗑️ Catat Terbuang</button>' +
      (isOwner() ? '<button class="btn" data-act="stOpname">📋 Opname</button><button class="btn pri" data-act="bhnForm" data-id="">＋ Bahan</button>' : '') +
    '</div>' +
    (list.length
      ? '<div class="card" style="padding:0"><div class="tw"><table class="tbl"><thead><tr><th>Bahan</th><th>Kategori</th><th class="r">Stok</th><th class="r">Min</th>' + (isOwner() ? '<th class="r">Harga Beli</th>' : '') + '<th>Status</th><th></th></tr></thead><tbody>' +
        list.map(b => {
          const st = bahanStatus(b);
          return '<tr><td><b>' + esc(b.nama) + '</b><div class="xs muted">' + esc(b.supplier || '') + (b.exp_terdekat ? ' · ED ' + tglIndo(b.exp_terdekat) : '') + '</div></td>' +
            '<td class="sm">' + esc(b.kategori || '—') + '</td>' +
            '<td class="r b">' + fq(b.stok) + ' ' + esc(b.satuan) + '</td>' +
            '<td class="r sm muted">' + fq(b.stok_min) + '</td>' +
            (isOwner() ? '<td class="r sm">' + rp(b.harga_beli) + '</td>' : '') +
            '<td><span class="chip ' + (st === 'habis' ? 'bad' : st === 'tipis' ? 'warn' : 'ok') + '">' + (st === 'habis' ? 'Habis' : st === 'tipis' ? 'Menipis' : 'Aman') + '</span></td>' +
            '<td class="r">' + (isOwner() ? '<button class="btn sm" data-act="bhnForm" data-id="' + esc(b.id_bahan) + '">Ubah</button>' : '') + '</td></tr>';
        }).join('') +
        '</tbody></table></div></div>'
      : '<div class="empty"><div class="big">📦</div>Belum ada bahan dapur utama.</div>');
}
INP.stQ = el => { ST.q = el.value; tabBahan(); const n = $('[data-in=stQ]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };

ACT.bhnForm = el => {
  const b = bahanOf(el.dataset.id) || null;
  const md = openModal({
    title: b ? 'Ubah Bahan: ' + b.nama : 'Bahan Baru (Dapur Utama)',
    body:
      '<div class="grid2"><div class="fld"><label>Nama bahan <span class="req">*</span></label><input class="in" id="bN" value="' + esc(b ? b.nama : '') + '"></div><div class="fld"><label>Satuan <span class="req">*</span></label><input class="in" id="bS" value="' + esc(b ? b.satuan : '') + '" placeholder="kg / liter / pcs / pack"></div></div>' +
      '<div class="grid3"><div class="fld"><label>Kategori</label><input class="in" id="bK" value="' + esc(b ? b.kategori : '') + '" placeholder="Bahan utama / Bumbu"></div><div class="fld"><label>Stok minimum</label><input class="in m" id="bM" inputmode="decimal" value="' + (b ? b.stok_min : 0) + '"></div><div class="fld"><label>Harga beli / satuan (Rp)</label><input class="in m" id="bH" data-money inputmode="numeric" value="' + (b ? rpn(b.harga_beli) : '') + '"></div></div>' +
      (!b ? '<div class="fld"><label>Stok awal (opsional)</label><input class="in m" id="bAw" inputmode="decimal" value="0"></div>' : '') +
      '<div class="fld"><label>Supplier default</label><input class="in" id="bSup" value="' + esc(b ? b.supplier : '') + '"></div>' +
      '<div id="bErr" class="err hidden"></div>',
    foot: (b ? '<button class="btn dng" id="bDel">Hapus</button>' : '') + '<button class="btn" data-x>Batal</button><button class="btn pri" id="bOk">Simpan</button>'
  });
  if (b && $('#bDel', md.el)) {
    $('#bDel', md.el).onclick = async () => {
      if (!(await confirmDlg('Hapus bahan "' + b.nama + '"?', { danger: true, ok: 'Hapus' }))) return;
      try { await call('bahan.delete', { id_bahan: b.id_bahan }); S.vers.Bahan = -1; md.close(); toast('Bahan dihapus', 'ok'); await syncNow(); }
      catch (x) { $('#bErr', md.el).textContent = needNet(x); $('#bErr', md.el).classList.remove('hidden'); }
    };
  }
  $('#bOk', md.el).onclick = async () => {
    try {
      await call('bahan.save', {
        id_bahan: b ? b.id_bahan : '', nama: $('#bN', md.el).value.trim(), satuan: $('#bS', md.el).value.trim(),
        kategori: $('#bK', md.el).value.trim(), stok_min: num($('#bM', md.el).value), harga_beli: num($('#bH', md.el).value),
        stok_awal: !b ? num($('#bAw', md.el).value) : 0, supplier: $('#bSup', md.el).value.trim()
      });
      S.vers.Bahan = -1; md.close(); toast('Bahan tersimpan', 'ok'); await syncNow();
    } catch (x) { $('#bErr', md.el).textContent = needNet(x); $('#bErr', md.el).classList.remove('hidden'); }
  };
};

ACT.stWaste = () => {
  if (!S.bahan.length) return toast('Belum ada bahan', 'bad');
  const md = openModal({
    title: 'Catat Bahan Rusak / Terbuang (Waste)',
    body: '<div class="fld"><label>Bahan</label><select class="sel" id="wB">' + S.bahan.map(b => '<option value="' + esc(b.id_bahan) + '">' + esc(b.nama) + ' (sisa ' + fq(b.stok) + ' ' + esc(b.satuan) + ')</option>').join('') + '</select></div>' +
      '<div class="grid2"><div class="fld"><label>Jumlah terbuang</label><input class="in m" id="wQ" inputmode="decimal" placeholder="mis. 0.5"></div><div class="fld"><label>Alasan</label><select class="sel" id="wAl"><option>Basi / Kedaluwarsa</option><option>Rusak / Tumpah</option><option>Salah masak</option><option>Lainnya</option></select></div></div>' +
      '<div class="fld"><label>Catatan</label><input class="in" id="wCat"></div><div id="wErr" class="err hidden"></div>',
    foot: '<button class="btn" data-x>Batal</button><button class="btn pri" id="wOk">Simpan</button>'
  });
  $('#wOk', md.el).onclick = async () => {
    const payload = { opId: uid('OP'), ops: [{ type: 'WASTE', id_bahan: $('#wB', md.el).value, qty: num($('#wQ', md.el).value), alasan: $('#wAl', md.el).value, catatan: $('#wCat', md.el).value.trim() }] };
    try { await call('stock.ops', payload); S.vers.Bahan = -1; md.close(); toast('Waste tercatat', 'ok'); await syncNow(); }
    catch (x) { $('#wErr', md.el).textContent = needNet(x); $('#wErr', md.el).classList.remove('hidden'); }
  };
};

ACT.stOpname = () => {
  if (!S.bahan.length) return toast('Belum ada bahan', 'bad');
  const md = openModal({
    title: 'Stok Opname (Hitung Fisik Dapur Utama)',
    body: '<div class="fld"><label>Bahan</label><select class="sel" id="oB">' + S.bahan.map(b => '<option value="' + esc(b.id_bahan) + '">' + esc(b.nama) + ' (sistem: ' + fq(b.stok) + ' ' + esc(b.satuan) + ')</option>').join('') + '</select></div>' +
      '<div class="fld"><label>Jumlah stok fisik sebenarnya</label><input class="in m" id="oF" inputmode="decimal" placeholder="0"></div>' +
      '<div class="fld"><label>Alasan / Catatan</label><input class="in" id="oAl" value="Hitung fisik berkala"></div><div id="oErr" class="err hidden"></div>',
    foot: '<button class="btn" data-x>Batal</button><button class="btn pri" id="oOk">Simpan Opname</button>'
  });
  $('#oOk', md.el).onclick = async () => {
    const payload = { opId: uid('OP'), ops: [{ type: 'OPNAME', id_bahan: $('#oB', md.el).value, fisik: num($('#oF', md.el).value), alasan: $('#oAl', md.el).value.trim() }] };
    try { await call('stock.ops', payload); S.vers.Bahan = -1; md.close(); toast('Opname tersimpan', 'ok'); await syncNow(); }
    catch (x) { $('#oErr', md.el).textContent = needNet(x); $('#oErr', md.el).classList.remove('hidden'); }
  };
};

function tabBeli() {
  const list = S.purchases.slice().reverse();
  $('#stBody').innerHTML =
    '<div class="row wrap mb"><button class="btn pri" data-act="beliForm">＋ Catat Belanja Bahan</button></div>' +
    (isOwner()
      ? (list.length
        ? '<div class="card" style="padding:0"><div class="tw"><table class="tbl"><thead><tr><th>Tanggal</th><th>Supplier / Nota</th><th>Bayar</th><th class="r">Total</th><th>Status</th><th></th></tr></thead><tbody>' +
          list.map(p => '<tr><td class="sm">' + tglIndo(p.tgl) + '</td><td><b>' + esc(p.supplier || 'Pasar / Umum') + '</b><div class="xs muted">' + esc(p.no_nota || p.id_belanja) + '</div></td><td class="sm">' + esc(p.metode_bayar) + ' (' + esc(p.sumber) + ')</td><td class="r b">' + rp(p.total) + '</td><td><span class="chip ' + (p.status === 'LUNAS' ? 'ok' : 'warn') + '">' + esc(p.status) + '</span></td><td class="r">' + (p.status === 'BELUM LUNAS' ? '<button class="btn sm pri" data-act="beliPay" data-id="' + esc(p.id_belanja) + '">Bayar</button>' : '') + '</td></tr>').join('') +
          '</tbody></table></div></div>'
        : '<div class="empty"><div class="big">🛒</div>Belum ada catatan belanja bahan.</div>')
      : '<div class="note">Kasir Induk dapat mencatat belanja bahan di atas. Riwayat &amp; hutang supplier tampil di akun Owner.</div>');
}

ACT.beliForm = () => {
  if (!S.bahan.length) return toast('Tambahkan daftar bahan terlebih dahulu', 'bad');
  let items = [{ id_bahan: S.bahan[0].id_bahan, qty: 1, harga: num(S.bahan[0].harga_beli) }];
  const md = openModal({
    title: 'Catat Belanja Bahan (Dapur Utama)', wide: true,
    body:
      '<div class="grid3"><div class="fld"><label>Tanggal</label><input type="date" class="in" id="blTgl" value="' + todayStr() + '"></div><div class="fld"><label>Supplier / Pasar</label><input class="in" id="blSup" placeholder="mis. Pasar Sri Bhawono"></div><div class="fld"><label>No. Nota (opsional)</label><input class="in" id="blNota"></div></div>' +
      '<div class="grid2"><div class="fld"><label>Metode</label><select class="sel" id="blMet"><option>Tunai</option><option>Transfer</option><option>Hutang</option></select></div><div class="fld"><label>Sumber dana</label><select class="sel" id="blSmb"><option>Owner</option>' + (S.shift ? '<option>Kas Laci</option>' : '') + '</select></div></div>' +
      '<div class="fld"><label>Daftar Bahan Dibeli</label><div id="blItems"></div><button type="button" class="btn sm mt" id="blAdd">＋ Tambah baris</button></div>' +
      '<div id="blErr" class="err hidden"></div>',
    foot: '<button class="btn" data-x>Batal</button><button class="btn pri" id="blOk">Simpan Belanja</button>'
  });
  const draw = () => {
    $('#blItems', md.el).innerHTML = items.map((it, i) => '<div class="row wrap mb"><select class="sel" style="flex:2;min-width:140px" data-bi="' + i + '">' + S.bahan.map(b => '<option value="' + esc(b.id_bahan) + '"' + (it.id_bahan === b.id_bahan ? ' selected' : '') + '>' + esc(b.nama) + ' (' + esc(b.satuan) + ')</option>').join('') + '</select><input class="in m" style="flex:1;min-width:70px" data-bq="' + i + '" inputmode="decimal" value="' + it.qty + '" placeholder="Qty"><input class="in m" style="flex:1;min-width:95px" data-bh="' + i + '" inputmode="numeric" value="' + it.harga + '" placeholder="Harga/sat"><button type="button" class="btn sm dng" data-bx="' + i + '">✕</button></div>').join('');
    $$('[data-bi]', md.el).forEach(s => { s.onchange = () => { items[+s.dataset.bi].id_bahan = s.value; const b = bahanOf(s.value); if (b) items[+s.dataset.bi].harga = num(b.harga_beli); draw(); }; });
    $$('[data-bq]', md.el).forEach(x => { x.oninput = () => { items[+x.dataset.bq].qty = num(x.value); }; });
    $$('[data-bh]', md.el).forEach(x => { x.oninput = () => { items[+x.dataset.bh].harga = num(x.value); }; });
    $$('[data-bx]', md.el).forEach(b => { b.onclick = () => { if (items.length > 1) { items.splice(+b.dataset.bx, 1); draw(); } }; });
  };
  $('#blAdd', md.el).onclick = () => { items.push({ id_bahan: S.bahan[0].id_bahan, qty: 1, harga: num(S.bahan[0].harga_beli) }); draw(); };
  draw();
  $('#blOk', md.el).onclick = async () => {
    try {
      await call('purchase.save', { id_belanja: uid('BLJ'), tgl: $('#blTgl', md.el).value, supplier: $('#blSup', md.el).value.trim(), no_nota: $('#blNota', md.el).value.trim(), metode_bayar: $('#blMet', md.el).value, sumber: $('#blSmb', md.el).value, shift_id: S.shift ? S.shift.id_shift : '', items });
      S.vers.Bahan = -1; S.vers.Purchases = -1; md.close(); toast('Belanja tercatat & stok bertambah', 'ok'); await syncNow();
    } catch (x) { $('#blErr', md.el).textContent = needNet(x); $('#blErr', md.el).classList.remove('hidden'); }
  };
};

ACT.beliPay = el => {
  const p = S.purchases.find(x => x.id_belanja === el.dataset.id); if (!p) return;
  const sisa = num(p.total) - num(p.dibayar);
  const md = openModal({
    title: 'Bayar Hutang: ' + (p.supplier || p.id_belanja),
    body: '<div class="mb sm">Sisa hutang: <b>' + rp(sisa) + '</b></div><div class="fld"><label>Jumlah dibayar (Rp)</label><input class="in m" id="bpJ" data-money inputmode="numeric" value="' + rpn(sisa) + '"></div><div id="bpErr" class="err hidden"></div>',
    foot: '<button class="btn" data-x>Batal</button><button class="btn pri" id="bpOk">Simpan</button>'
  });
  $('#bpOk', md.el).onclick = async () => {
    try { await call('purchase.pay', { id_belanja: p.id_belanja, jumlah: num($('#bpJ', md.el).value) }); S.vers.Purchases = -1; md.close(); toast('Pembayaran tercatat', 'ok'); await syncNow(); }
    catch (x) { $('#bpErr', md.el).textContent = needNet(x); $('#bpErr', md.el).classList.remove('hidden'); }
  };
};

function tabLog() {
  if (!isOwner()) { $('#stBody').innerHTML = '<div class="note">Riwayat mutasi stok bahan hanya dapat dilihat oleh Owner.</div>'; return; }
  const list = S.logs.slice().reverse().slice(0, 150);
  $('#stBody').innerHTML = list.length
    ? '<div class="card" style="padding:0"><div class="tw"><table class="tbl"><thead><tr><th>Waktu</th><th>Cabang</th><th>Bahan</th><th>Jenis</th><th class="r">Ubah</th><th class="r">Sisa</th><th>Keterangan</th></tr></thead><tbody>' +
      list.map(l => '<tr><td class="sm">' + esc(String(l.tanggal_waktu).substr(5, 11)) + '</td><td><span class="chip ' + ((l.cabang || 'SBW') === 'SBW' ? 'pri' : 'info') + '">' + esc(l.cabang || 'SBW') + '</span></td><td><b>' + esc(l.nama_bahan) + '</b></td><td class="sm">' + esc(l.jenis) + '</td><td class="r b" style="color:' + (num(l.perubahan) < 0 ? 'var(--bad)' : 'var(--ok)') + '">' + (num(l.perubahan) > 0 ? '+' : '') + fq(l.perubahan) + '</td><td class="r">' + fq(l.sisa) + '</td><td class="sm muted">' + esc(l.catatan || l.petugas) + '</td></tr>').join('') +
      '</tbody></table></div></div>'
    : '<div class="empty"><div class="big">📜</div>Belum ada riwayat mutasi stok.</div>';
}

/* ---------- Biaya Operasional (Per Cabang & Umum) ---------- */
PAGES.biaya = {
  title: 'Biaya Operasional', live: true,
  render() {
    if (!isInduk()) {
      $('#pg-biaya').innerHTML = '<div class="empty"><div class="big">💸</div>Pencatatan biaya operasional dilakukan oleh Induk / Owner.</div>';
      return;
    }
    const list = S.expenses.filter(e => e.status !== 'BATAL' && (BY.cab === 'ALL' || (e.cabang || 'SBW') === BY.cab)).slice().reverse();
    const tot = list.reduce((s, e) => s + num(e.jumlah), 0);
    $('#pg-biaya').innerHTML =
      '<div class="row wrap mb">' +
        '<button class="btn pri" data-act="byForm">＋ Catat Biaya</button>' +
        (isOwner() ? '<select class="sel" style="max-width:240px" data-ch="byCab"><option value="ALL">Semua Cabang</option>' + branches().map(b => '<option value="' + esc(b.id_cabang) + '"' + (BY.cab === b.id_cabang ? ' selected' : '') + '>' + esc(b.nama) + '</option>').join('') + '</select>' : '') +
        '<span class="sp"></span><span class="chip">Total tampil: ' + rp(tot) + '</span>' +
      '</div>' +
      (list.length
        ? '<div class="card" style="padding:0"><div class="tw"><table class="tbl"><thead><tr><th>Tanggal</th><th>Cabang</th><th>Kategori</th><th>Catatan</th><th>Sumber</th><th class="r">Jumlah</th><th></th></tr></thead><tbody>' +
          list.map(e => '<tr><td class="sm">' + tglIndo(e.tanggal) + '</td><td><span class="chip ' + ((e.cabang || 'SBW') === 'SBW' ? 'pri' : (e.cabang === 'ALL' ? '' : 'info')) + '">' + esc(e.cabang === 'ALL' ? 'UMUM' : (e.cabang || 'SBW')) + '</span></td><td><b>' + esc(e.kategori) + '</b></td><td class="sm muted">' + esc(e.catatan || '—') + '</td><td class="sm">' + esc(e.sumber) + '</td><td class="r b">' + rp(e.jumlah) + '</td><td class="r">' + (isOwner() ? '<button class="btn sm dng" data-act="byDel" data-id="' + esc(e.id_biaya) + '">Hapus</button>' : '') + '</td></tr>').join('') +
          '</tbody></table></div></div>'
        : '<div class="empty"><div class="big">💸</div>Belum ada catatan biaya operasional.</div>');
  }
};
CHG.byCab = el => { BY.cab = el.value; PAGES.biaya.render(); };
ACT.byForm = () => {
  const kats = String(cfg().kategori_biaya || 'Gaji,Listrik & Air,Gas,Sewa,Kemasan,Transport,Lain-lain').split(',').map(x => x.trim()).filter(Boolean);
  const md = openModal({
    title: 'Catat Biaya Operasional',
    body:
      '<div class="grid2"><div class="fld"><label>Tanggal</label><input type="date" class="in" id="byT" value="' + todayStr() + '"></div><div class="fld"><label>Beban Cabang</label><select class="sel" id="byC"' + (isOwner() ? '' : ' disabled') + '>' + branches().map(b => '<option value="' + esc(b.id_cabang) + '">' + esc(b.nama) + '</option>').join('') + (isOwner() ? '<option value="ALL">Umum / Gabungan</option>' : '') + '</select></div></div>' +
      '<div class="grid2"><div class="fld"><label>Kategori</label><select class="sel" id="byK">' + kats.map(k => '<option>' + esc(k) + '</option>').join('') + '</select></div><div class="fld"><label>Jumlah (Rp) <span class="req">*</span></label><input class="in m" id="byJ" data-money inputmode="numeric" placeholder="0"></div></div>' +
      '<div class="grid2"><div class="fld"><label>Sumber dana</label><select class="sel" id="byS"><option>Owner</option>' + (S.shift ? '<option>Kas Laci</option>' : '') + '</select></div><div class="fld"><label>Catatan</label><input class="in" id="byCt" placeholder="mis. Gas LPG 3kg 2 tabung"></div></div>' +
      '<div id="byErr" class="err hidden"></div>',
    foot: '<button class="btn" data-x>Batal</button><button class="btn pri" id="byOk">Simpan Biaya</button>'
  });
  $('#byOk', md.el).onclick = async () => {
    try {
      await call('expense.save', { id_biaya: uid('BYA'), tanggal: $('#byT', md.el).value, cabang: $('#byC', md.el).value, kategori: $('#byK', md.el).value, jumlah: num($('#byJ', md.el).value), sumber: $('#byS', md.el).value, shift_id: S.shift ? S.shift.id_shift : '', catatan: $('#byCt', md.el).value.trim() });
      S.vers.Expenses = -1; md.close(); toast('Biaya tercatat', 'ok'); await syncNow();
    } catch (x) { $('#byErr', md.el).textContent = needNet(x); $('#byErr', md.el).classList.remove('hidden'); }
  };
};
ACT.byDel = async el => {
  if (!(await confirmDlg('Batalkan catatan biaya ini?', { danger: true, ok: 'Batalkan' }))) return;
  try { await call('expense.delete', { id_biaya: el.dataset.id }); S.vers.Expenses = -1; toast('Biaya dibatalkan', 'ok'); await syncNow(); }
  catch (x) { toast(needNet(x), 'bad'); }
};
