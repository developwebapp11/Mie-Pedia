'use strict';
/* MIE PEDIA v2.0.0 · pos — Kasir (Induk & Cabang Sidorejo) + Riwayat Pesanan */
const POS = { kat: 'Semua', q: '', cart: [], tipe: 'Dine In', meja: '', diskon: 0, metode: 'Tunai', pelanggan: '', telp: '', email: '', catatan: '' };
const RW = { q: '', cab: 'ALL' };

PAGES.pos = {
  title: 'Kasir', live: true,
  render() {
    const kats = ['Semua', ...new Set(S.menu.map(m => m.kategori).filter(Boolean))];
    if (!kats.includes(POS.kat)) POS.kat = 'Semua';
    const br = curBranchObj();
    $('#pg-pos').innerHTML =
      '<div class="pos">' +
        '<div>' +
          '<div class="row wrap mb">' +
            '<input class="in" style="flex:1;min-width:170px" data-in="posQ" placeholder="🔍 Cari menu atau kode…" value="' + esc(POS.q) + '">' +
            '<span class="chip ' + (br.tipe === 'INDUK' ? 'pri' : 'info') + '">' + (br.tipe === 'INDUK' ? '🏠 ' : '🏪 ') + esc(br.nama) + '</span>' +
          '</div>' +
          '<div class="tabs">' + kats.map(k => '<button class="tab' + (POS.kat === k ? ' on' : '') + '" data-act="posKat" data-k="' + esc(k) + '">' + esc(k) + '</button>').join('') + '</div>' +
          '<div class="mgrid" id="posGrid"></div>' +
        '</div>' +
        '<div class="cart" id="posCart"></div>' +
      '</div>';
    drawPosGrid();
    drawPosCart();
  }
};

function drawPosGrid() {
  const q = POS.q.toLowerCase();
  const list = S.menu.filter(m =>
    (POS.kat === 'Semua' || m.kategori === POS.kat) &&
    (!q || (m.nama + ' ' + (m.kode || '')).toLowerCase().includes(q))
  ).sort((a, b) => num(a.urut) - num(b.urut) || String(a.nama).localeCompare(String(b.nama)));

  const g = $('#posGrid'); if (!g) return;
  if (!list.length) { g.innerHTML = '<div class="empty" style="grid-column:1/-1"><div class="big">🍜</div>Menu tidak ditemukan.</div>'; return; }
  g.innerHTML = list.map(m => {
    const p = porsi(m), off = !m.tersedia || (num(cfg().blokir_stok) && p !== null && p <= 0);
    const img = m.foto_id ? '<img src="https://drive.google.com/thumbnail?id=' + esc(m.foto_id) + '&sz=w300" alt="" loading="lazy">' : '🍜';
    const bdg = !m.tersedia ? '<span class="chip bad badge">Habis</span>' : (p !== null && p <= 5 ? '<span class="chip warn badge">Sisa ' + p + '</span>' : '');
    return '<div class="mcard' + (off ? ' off' : '') + '" data-act="posPick" data-id="' + esc(m.id_menu) + '">' +
      '<div class="mthumb">' + img + bdg + '</div>' +
      '<div class="mbody"><div class="xs muted">' + esc(m.kategori) + '</div><b>' + esc(m.nama) + '</b><div class="pr">' + rp(m.harga) + '</div></div>' +
    '</div>';
  }).join('');
}

function drawPosCart() {
  const c = $('#posCart'); if (!c) return;
  const sub = POS.cart.reduce((s, it) => s + it.harga * it.qty, 0);
  const tot = calcTotals(sub, POS.diskon);
  const br = curBranchObj();
  const maxMeja = num(br.jumlah_meja || cfg().jumlah_meja);

  c.innerHTML =
    '<div class="row mb"><h3 style="margin:0">Keranjang (' + POS.cart.reduce((s, x) => s + x.qty, 0) + ')</h3><span class="sp"></span>' + (POS.cart.length ? '<button class="btn sm gh" data-act="posClear">Kosongkan</button>' : '') + '</div>' +
    '<div class="seg mb" style="width:100%">' + TIPE.map(t => '<button class="' + (POS.tipe === t ? 'on' : '') + '" data-act="posTipe" data-t="' + t + '">' + t + '</button>').join('') + '</div>' +
    (POS.tipe === 'Dine In' && maxMeja > 0
      ? '<div class="fld"><select class="sel" data-ch="posMeja"><option value="">Pilih Meja (opsional)</option>' + Array.from({ length: maxMeja }, (_, i) => '<option value="' + (i + 1) + '"' + (String(POS.meja) === String(i + 1) ? ' selected' : '') + '>Meja ' + (i + 1) + '</option>').join('') + '</select></div>'
      : '') +
    (POS.cart.length
      ? '<div style="max-height:300px;overflow-y:auto">' + POS.cart.map((it, idx) =>
          '<div class="citem"><div class="sp"><b class="sm">' + esc(it.nama) + '</b>' +
          (it.opsi && it.opsi.length ? '<div class="xs muted">' + esc(it.opsi.map(o => o.n).join(', ')) + '</div>' : '') +
          (it.catatan ? '<div class="xs muted">“' + esc(it.catatan) + '”</div>' : '') +
          '<div class="xs b" style="color:var(--primary)">' + rp(it.harga * it.qty) + '</div></div>' +
          '<div class="qtybox"><button data-act="posQty" data-i="' + idx + '" data-d="-1">−</button><span>' + it.qty + '</span><button data-act="posQty" data-i="' + idx + '" data-d="1">+</button></div></div>'
        ).join('') + '</div>'
      : '<div class="empty" style="padding:24px 8px">Ketuk menu di kiri untuk menambah pesanan.</div>') +
    '<div class="list mt" style="border-top:1px solid var(--border);padding-top:8px">' +
      '<div class="it" style="padding:4px 0"><span class="sp sm muted">Subtotal</span><b class="sm">' + rp(tot.sub) + '</b></div>' +
      (tot.diskon ? '<div class="it" style="padding:4px 0"><span class="sp sm muted">Diskon</span><b class="sm" style="color:var(--bad)">−' + rp(tot.diskon) + '</b></div>' : '') +
      (tot.pajak ? '<div class="it" style="padding:4px 0"><span class="sp sm muted">Pajak (' + num(cfg().pajak_persen) + '%)</span><b class="sm">' + rp(tot.pajak) + '</b></div>' : '') +
      '<div class="it" style="padding:6px 0"><span class="sp b">TOTAL</span><b style="font-size:18px;color:var(--primary)">' + rp(tot.total) + '</b></div>' +
    '</div>' +
    '<button class="btn pri lg blk mt" data-act="posPay"' + (POS.cart.length ? '' : ' disabled') + '>💳 BAYAR ' + (POS.cart.length ? rp(tot.total) : '') + '</button>';
}

INP.posQ = el => { POS.q = el.value; drawPosGrid(); };
ACT.posKat = el => { POS.kat = el.dataset.k; PAGES.pos.render(); };
ACT.posTipe = el => { POS.tipe = el.dataset.t; drawPosCart(); };
CHG.posMeja = el => { POS.meja = el.value; };
ACT.posClear = () => { POS.cart = []; POS.diskon = 0; drawPosCart(); };
ACT.posQty = el => {
  const i = +el.dataset.i, d = +el.dataset.d;
  if (!POS.cart[i]) return;
  POS.cart[i].qty += d;
  if (POS.cart[i].qty <= 0) POS.cart.splice(i, 1);
  drawPosCart();
};

ACT.posPick = el => {
  const m = menuOf(el.dataset.id); if (!m) return;
  if (!m.tersedia) return toast('Menu sedang habis', 'bad');
  const p = porsi(m);
  if (num(cfg().blokir_stok) && p !== null && p <= 0) return toast('Stok bahan dapur utama habis', 'bad');
  if (!(m.opsi && m.opsi.length)) {
    addToCart(m, [], '');
    return;
  }
  const body = (m.opsi || []).map((g, gi) =>
    '<div class="fld"><label>' + esc(g.nama) + (g.wajib ? ' <span class="req">*</span>' : '') + ' <span class="xs muted">(' + (g.pilih === 'banyak' ? 'boleh lebih dari satu' : 'pilih satu') + ')</span></label>' +
    g.item.map((it, ii) => '<label class="chk"><input type="' + (g.pilih === 'banyak' ? 'checkbox' : 'radio') + '" name="op_' + gi + '" value="' + ii + '"' + (g.wajib && ii === 0 && g.pilih !== 'banyak' ? ' checked' : '') + '><span>' + esc(it.nama) + (num(it.harga) ? ' <b class="xs" style="color:var(--primary)">+' + rp(it.harga) + '</b>' : '') + '</span></label>').join('') +
    '</div>'
  ).join('') + '<div class="fld"><label>Catatan item (opsional)</label><input class="in" id="opCat" placeholder="mis. tanpa daun bawang"></div><div id="opErr" class="err hidden"></div>';

  const md = openModal({ title: m.nama + ' · ' + rp(m.harga), body, foot: '<button class="btn" data-x>Batal</button><button class="btn pri" id="opOk">Tambah ke Keranjang</button>' });
  $('#opOk', md.el).onclick = () => {
    const chosen = [];
    for (let gi = 0; gi < m.opsi.length; gi++) {
      const g = m.opsi[gi];
      const checks = $$('input[name="op_' + gi + '"]:checked', md.el);
      if (g.wajib && !checks.length) { $('#opErr', md.el).textContent = 'Pilih "' + g.nama + '" terlebih dahulu.'; $('#opErr', md.el).classList.remove('hidden'); return; }
      checks.forEach(ch => { const it = g.item[+ch.value]; if (it) chosen.push({ g: g.nama, n: it.nama, h: num(it.harga) }); });
    }
    addToCart(m, chosen, $('#opCat', md.el).value.trim());
    md.close();
  };
};

function addToCart(m, opsi, catatan) {
  const key = m.id_menu + '|' + JSON.stringify(opsi) + '|' + catatan;
  const hit = POS.cart.find(x => x._k === key);
  if (hit) hit.qty++;
  else POS.cart.push({ _k: key, id_menu: m.id_menu, nama: m.nama, qty: 1, harga: unitPrice(m, opsi), opsi, catatan });
  drawPosCart();
}

ACT.posPay = () => {
  if (!POS.cart.length) return;
  if (!isOwner() && !S.shift) return toast('Shift belum dibuka. Masuk ulang untuk membuka shift.', 'bad');
  const sub = POS.cart.reduce((s, it) => s + it.harga * it.qty, 0);
  const maxDis = isOwner() ? sub : Math.round(sub * num(cfg().diskon_maks_kasir) / 100);

  const md = openModal({
    title: 'Pembayaran — ' + curBranchObj().nama,
    body:
      '<div class="grid2">' +
        '<div class="fld"><label>Metode bayar</label><select class="sel" id="pyMet">' + METODE.map(x => '<option' + (POS.metode === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></div>' +
        '<div class="fld"><label>Diskon (Rp)' + (isOwner() ? '' : ' · maks ' + rp(maxDis)) + '</label><input class="in m" id="pyDis" data-money inputmode="numeric" value="' + (POS.diskon ? rpn(POS.diskon) : '') + '" placeholder="0"></div>' +
      '</div>' +
      '<div class="kpi pri mb"><div class="l">Total Tagihan</div><div class="v" id="pyTot">' + rp(calcTotals(sub, POS.diskon).total) + '</div></div>' +
      '<div id="pyTunaiBox"><div class="fld"><label>Uang diterima (Rp)</label><input class="in m" id="pyTunai" data-money inputmode="numeric" value="' + rpn(calcTotals(sub, POS.diskon).total) + '"></div>' +
      '<div class="row wrap mb" id="pyQuick"></div>' +
      '<div class="row mb"><span class="sp muted sm">Kembalian</span><b id="pyKmb" style="font-size:16px;color:var(--ok)">Rp 0</b></div></div>' +
      '<div class="grid2"><div class="fld"><label>Nama pelanggan (opsional)</label><input class="in" id="pyPel" value="' + esc(POS.pelanggan) + '"></div><div class="fld"><label>No. WA / Telp (opsional)</label><input class="in" id="pyTelp" inputmode="tel" value="' + esc(POS.telp) + '"></div></div>' +
      '<div class="fld"><label>Catatan pesanan (opsional)</label><input class="in" id="pyCat" value="' + esc(POS.catatan) + '"></div>' +
      '<div id="pyErr" class="err hidden"></div>',
    foot: '<button class="btn" data-x>Batal</button><button class="btn pri lg" id="pyOk">✓ Selesaikan Pembayaran</button>'
  });

  const recalc = () => {
    const dis = Math.min(num($('#pyDis', md.el).value), sub);
    const t = calcTotals(sub, dis);
    $('#pyTot', md.el).textContent = rp(t.total);
    const isTunai = $('#pyMet', md.el).value === 'Tunai';
    $('#pyTunaiBox', md.el).classList.toggle('hidden', !isTunai);
    if (isTunai) {
      const u = num($('#pyTunai', md.el).value);
      const k = u - t.total;
      const kb = $('#pyKmb', md.el);
      kb.textContent = k < 0 ? 'Kurang ' + rp(Math.abs(k)) : rp(k);
      kb.style.color = k < 0 ? 'var(--bad)' : 'var(--ok)';
      const sug = [...new Set([t.total, Math.ceil(t.total / 10000) * 10000, Math.ceil(t.total / 50000) * 50000, 50000, 100000])].filter(x => x >= t.total).slice(0, 4);
      $('#pyQuick', md.el).innerHTML = sug.map(v => '<button type="button" class="btn sm" data-v="' + v + '">' + rp(v) + '</button>').join('');
      $$('#pyQuick button', md.el).forEach(b => { b.onclick = () => { $('#pyTunai', md.el).value = rpn(+b.dataset.v); recalc(); }; });
    }
  };
  $('#pyDis', md.el).oninput = recalc;
  $('#pyTunai', md.el).oninput = recalc;
  $('#pyMet', md.el).onchange = recalc;
  recalc();

  $('#pyOk', md.el).onclick = async () => {
    const dis = num($('#pyDis', md.el).value);
    if (!isOwner() && dis > maxDis) { $('#pyErr', md.el).textContent = 'Diskon melebihi batas kasir (' + cfg().diskon_maks_kasir + '%).'; $('#pyErr', md.el).classList.remove('hidden'); return; }
    const met = $('#pyMet', md.el).value;
    const t = calcTotals(sub, dis);
    const tunai = met === 'Tunai' ? num($('#pyTunai', md.el).value) : t.total;
    if (met === 'Tunai' && tunai < t.total) { $('#pyErr', md.el).textContent = 'Uang diterima kurang dari total tagihan.'; $('#pyErr', md.el).classList.remove('hidden'); return; }

    const items = POS.cart.map(x => ({ id_menu: x.id_menu, nama: x.nama, qty: x.qty, harga: x.harga, opsi: x.opsi, catatan: x.catatan, subtotal: x.harga * x.qty, hpp: hppMenu(menuOf(x.id_menu) || { resep: [] }) * x.qty }));
    const rec = {
      id_transaksi: uid('TRX'),
      no_pesanan: nextOrderNo(),
      tanggal_waktu: nowStr(),
      cabang: curBranch(),
      kasir: S.user.username,
      shift_id: S.shift ? S.shift.id_shift : '',
      tipe: POS.tipe,
      meja: POS.tipe === 'Dine In' ? POS.meja : '',
      pelanggan: $('#pyPel', md.el).value.trim(),
      telp: $('#pyTelp', md.el).value.trim(),
      catatan: $('#pyCat', md.el).value.trim(),
      items,
      subtotal: t.sub,
      diskon: t.diskon,
      pajak: t.pajak,
      total: t.total,
      metode_bayar: met,
      tunai,
      kembalian: tunai - t.total,
      hpp: items.reduce((s, x) => s + x.hpp, 0),
      status: 'SUKSES',
      _local: true
    };
    localDeduct(items, 1);
    S.trx.unshift(rec);
    saveState();
    enqueue('trx.save', rec, 'Pesanan #' + rec.no_pesanan + ' (' + rp(rec.total) + ')');
    POS.cart = []; POS.diskon = 0; POS.meja = ''; POS.pelanggan = ''; POS.telp = ''; POS.catatan = '';
    md.close();
    drawPosGrid(); drawPosCart();
    toast('Pesanan #' + rec.no_pesanan + ' tersimpan!', 'ok');
    showReceiptModal(rec);
  };
};

function showReceiptModal(t) {
  const m = openModal({
    title: 'Struk #' + t.no_pesanan + ' · ' + branchLabel(t.cabang || curBranch()),
    body: '<div style="background:#fff;padding:12px;border:1px solid var(--border);border-radius:10px">' + receiptHTML(t) + '</div>' +
      (t.status === 'VOID' ? '<div class="err mt">Transaksi di-VOID oleh ' + esc(t.void_oleh) + ' (' + esc(t.void_alasan) + ')</div>' : ''),
    foot:
      (isOwner() && t.status !== 'VOID' ? '<button class="btn dng" id="rcVoid">Void</button>' : '') +
      '<a class="btn" href="' + waLink(t.telp, receiptText(t)) + '" target="_blank" rel="noopener">💬 Kirim WA</a>' +
      '<button class="btn pri" id="rcPrint">🖨️ Cetak Struk</button>'
  });
  $('#rcPrint', m.el).onclick = () => printHTML(receiptHTML(t));
  const vb = $('#rcVoid', m.el);
  if (vb) vb.onclick = () => {
    m.close();
    const vm = openModal({
      title: 'Void Pesanan #' + t.no_pesanan,
      body: '<div class="note mb">Stok bahan di dapur utama akan dikembalikan otomatis.</div><div class="fld"><label>Alasan void <span class="req">*</span></label><input class="in" id="vAl" placeholder="mis. salah input pesanan"></div><div id="vErr" class="err hidden"></div>',
      foot: '<button class="btn" data-x>Batal</button><button class="btn dng" id="vOk">Void Transaksi</button>'
    });
    $('#vOk', vm.el).onclick = async () => {
      try {
        const r = await call('trx.void', { id: t.id_transaksi, alasan: $('#vAl', vm.el).value.trim() });
        Object.assign(t, r.data.trx);
        vm.close(); toast('Transaksi di-void & stok dikembalikan', 'ok'); await syncNow();
        if (S.page === 'riwayat') PAGES.riwayat.render();
      } catch (x) { $('#vErr', vm.el).textContent = needNet(x); $('#vErr', vm.el).classList.remove('hidden'); }
    };
  };
}

/* ---------- Riwayat Pesanan ---------- */
PAGES.riwayat = {
  title: 'Riwayat Pesanan', live: true,
  render() {
    const q = RW.q.toLowerCase();
    const list = S.trx.filter(t => {
      if (!isOwner() && (t.cabang || 'SBW') !== curBranch()) return false;
      if (isOwner() && RW.cab !== 'ALL' && (t.cabang || 'SBW') !== RW.cab) return false;
      if (!q) return true;
      return [t.no_pesanan, t.pelanggan, t.meja, t.kasir, ...(t.items || []).map(i => i.nama)].join(' ').toLowerCase().includes(q);
    }).sort((a, b) => String(b.tanggal_waktu).localeCompare(String(a.tanggal_waktu)));

    $('#pg-riwayat').innerHTML =
      '<div class="row wrap mb">' +
        '<input class="in" style="flex:1;min-width:170px" data-in="rwQ" placeholder="🔍 Cari no pesanan, pelanggan, menu…" value="' + esc(RW.q) + '">' +
        (isOwner() ? '<select class="sel" style="max-width:240px" data-ch="rwCab"><option value="ALL">Semua Cabang</option>' + branches().map(b => '<option value="' + esc(b.id_cabang) + '"' + (RW.cab === b.id_cabang ? ' selected' : '') + '>' + esc(b.nama) + '</option>').join('') + '</select>' : '') +
      '</div>' +
      (list.length
        ? '<div class="card" style="padding:0"><div class="tw"><table class="tbl"><thead><tr><th>Waktu</th><th>No</th><th>Cabang</th><th>Pesanan</th><th>Bayar</th><th class="r">Total</th></tr></thead><tbody>' +
          list.slice(0, 150).map(t => '<tr class="click" data-act="trxOpen" data-id="' + esc(t.id_transaksi) + '"><td class="sm">' + esc(String(t.tanggal_waktu).substr(5, 11)) + '</td><td><b>#' + esc(t.no_pesanan) + '</b>' + (t._local ? ' <span class="chip warn">antrean</span>' : '') + '</td><td><span class="chip ' + ((t.cabang || 'SBW') === 'SBW' ? 'pri' : 'info') + '">' + esc(t.cabang || 'SBW') + '</span></td><td class="sm">' + esc((t.items || []).map(i => i.qty + '× ' + i.nama).join(', ')).slice(0, 65) + '</td><td class="sm">' + esc(t.metode_bayar) + '</td><td class="r b">' + rp(t.total) + (t.status === 'VOID' ? ' <span class="chip bad">VOID</span>' : '') + '</td></tr>').join('') +
          '</tbody></table></div></div>'
        : '<div class="empty"><div class="big">🕒</div>Belum ada riwayat pesanan terbaru.</div>');
  }
};
INP.rwQ = el => { RW.q = el.value; PAGES.riwayat.render(); const n = $('[data-in=rwQ]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
CHG.rwCab = el => { RW.cab = el.value; PAGES.riwayat.render(); };
ACT.trxOpen = el => {
  const t = S.trx.find(x => x.id_transaksi === el.dataset.id) || (LP && LP.rows && LP.rows.find(x => x.id_transaksi === el.dataset.id));
  if (t) showReceiptModal(t);
};
