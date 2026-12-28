'use strict';
/* MIE PEDIA v2.0.0 · menu — Kelola Menu, Harga, Resep (Dapur Utama), Opsi & Foto */
const MN = { q: '', kat: 'Semua' };

PAGES.menu = {
  title: 'Menu & Resep', live: true,
  render() {
    const kats = ['Semua', ...new Set(S.menu.map(m => m.kategori).filter(Boolean))];
    const q = MN.q.toLowerCase();
    const list = S.menu.filter(m => (MN.kat === 'Semua' || m.kategori === MN.kat) && (!q || m.nama.toLowerCase().includes(q))).sort((a, b) => num(a.urut) - num(b.urut) || a.nama.localeCompare(b.nama));
    $('#pg-menu').innerHTML =
      '<div class="row wrap mb"><input class="in" style="flex:1;min-width:170px" data-in="mnQ" placeholder="🔍 Cari menu…" value="' + esc(MN.q) + '"><button class="btn pri" data-act="mnForm" data-id="">＋ Tambah Menu</button></div>' +
      '<div class="tabs">' + kats.map(k => '<button class="tab' + (MN.kat === k ? ' on' : '') + '" data-act="mnKat" data-k="' + esc(k) + '">' + esc(k) + '</button>').join('') + '</div>' +
      (list.length
        ? '<div class="card" style="padding:0"><div class="tw"><table class="tbl"><thead><tr><th>Menu</th><th>Kategori</th><th class="r">Harga</th><th class="r">HPP Resep</th><th class="r">Margin</th><th>Status</th><th></th></tr></thead><tbody>' +
          list.map(m => {
            const hpp = hppMenu(m), mg = num(m.harga) ? Math.round((num(m.harga) - hpp) / num(m.harga) * 100) : 0;
            return '<tr><td><b>' + esc(m.nama) + '</b><div class="xs muted">' + ((m.resep || []).length ? m.resep.length + ' bahan resep' : 'Tanpa resep') + ((m.opsi || []).length ? ' · ' + m.opsi.length + ' grup opsi' : '') + '</div></td>' +
              '<td>' + esc(m.kategori) + '</td><td class="r b">' + rp(m.harga) + '</td><td class="r">' + rp(hpp) + '</td>' +
              '<td class="r"><span class="chip ' + (mg >= 40 ? 'ok' : mg >= 20 ? 'warn' : 'bad') + '">' + mg + '%</span></td>' +
              '<td><button class="btn sm ' + (m.tersedia ? 'ok' : '') + '" data-act="mnTog" data-id="' + esc(m.id_menu) + '">' + (m.tersedia ? 'Tersedia' : 'Habis') + '</button></td>' +
              '<td class="r"><button class="btn sm" data-act="mnForm" data-id="' + esc(m.id_menu) + '">Ubah</button></td></tr>';
          }).join('') +
          '</tbody></table></div></div>'
        : '<div class="empty"><div class="big">🍜</div>Belum ada menu. Klik “＋ Tambah Menu”.</div>');
  }
};
INP.mnQ = el => { MN.q = el.value; PAGES.menu.render(); const n = $('[data-in=mnQ]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
ACT.mnKat = el => { MN.kat = el.dataset.k; PAGES.menu.render(); };
ACT.mnTog = async el => {
  const m = menuOf(el.dataset.id); if (!m) return;
  try { await call('menu.tersedia', { id_menu: m.id_menu, tersedia: !m.tersedia }); S.vers.Menu = -1; await syncNow(); toast('Status menu diperbarui', 'ok'); }
  catch (e) { toast(needNet(e), 'bad'); }
};

ACT.mnForm = el => {
  const m = menuOf(el.dataset.id) || null;
  const kats = String(cfg().kategori_menu || 'Mie,Minuman,Topping,Camilan').split(',').map(x => x.trim()).filter(Boolean);
  let resep = m ? (m.resep || []).map(r => Object.assign({}, r)) : [];
  const md = openModal({
    title: m ? 'Ubah Menu: ' + m.nama : 'Menu Baru',
    wide: true,
    body:
      '<div class="grid2"><div class="fld"><label>Nama menu <span class="req">*</span></label><input class="in" id="mN" value="' + esc(m ? m.nama : '') + '"></div><div class="fld"><label>Kategori</label><select class="sel" id="mK">' + kats.map(k => '<option' + (m && m.kategori === k ? ' selected' : '') + '>' + esc(k) + '</option>').join('') + '</select></div></div>' +
      '<div class="grid3"><div class="fld"><label>Harga jual (Rp) <span class="req">*</span></label><input class="in m" id="mH" data-money inputmode="numeric" value="' + (m ? rpn(m.harga) : '') + '"></div><div class="fld"><label>Kode / SKU</label><input class="in" id="mKd" value="' + esc(m ? m.kode : '') + '"></div><div class="fld"><label>Urutan tampil</label><input class="in m" id="mUr" inputmode="numeric" value="' + (m ? num(m.urut) : 0) + '"></div></div>' +
      '<div class="fld"><label>Resep Bahan (otomatis potong stok Dapur Utama Sri Bhawono saat terjual di semua cabang)</label><div id="mResep"></div><button type="button" class="btn sm mt" id="mAddR">＋ Tambah bahan resep</button></div>' +
      (m ? '<div class="fld"><label>Foto menu (disimpan di folder Google Drive MIE PEDIA)</label><input type="file" id="mFoto" accept="image/jpeg,image/png,image/webp"><span class="hint">Otomatis dikompres &lt;600 KB.</span></div>' : '') +
      '<div id="mErr" class="err hidden"></div>',
    foot: (m ? '<button class="btn dng" id="mDel">Hapus</button>' : '') + '<button class="btn" data-x>Batal</button><button class="btn pri" id="mOk">Simpan Menu</button>'
  });

  const drawResep = () => {
    $('#mResep', md.el).innerHTML = resep.length
      ? resep.map((r, i) => '<div class="row mb"><select class="sel" data-ri="' + i + '">' + S.bahan.map(b => '<option value="' + esc(b.id_bahan) + '"' + (r.b === b.id_bahan ? ' selected' : '') + '>' + esc(b.nama) + ' (' + esc(b.satuan) + ')</option>').join('') + '</select><input class="in m" style="max-width:110px" data-rq="' + i + '" inputmode="decimal" value="' + r.q + '" placeholder="Qty"><button type="button" class="btn sm dng" data-rx="' + i + '">✕</button></div>').join('')
      : '<div class="xs muted">Belum ada bahan resep.</div>';
    $$('[data-ri]', md.el).forEach(s => { s.onchange = () => { resep[+s.dataset.ri].b = s.value; }; });
    $$('[data-rq]', md.el).forEach(inp => { inp.oninput = () => { resep[+inp.dataset.rq].q = num(inp.value); }; });
    $$('[data-rx]', md.el).forEach(b => { b.onclick = () => { resep.splice(+b.dataset.rx, 1); drawResep(); }; });
  };
  $('#mAddR', md.el).onclick = () => {
    if (!S.bahan.length) return toast('Tambahkan bahan dulu di menu Dapur & Stok', 'bad');
    resep.push({ b: S.bahan[0].id_bahan, q: 0.1 }); drawResep();
  };
  drawResep();

  if (m && $('#mFoto', md.el)) {
    $('#mFoto', md.el).onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const b64 = await fileToBase64(f);
        await call('menu.foto', { id_menu: m.id_menu, mime: f.type || 'image/jpeg', data: b64 }, { timeout: 60000 });
        S.vers.Menu = -1; toast('Foto menu tersimpan di folder MIE PEDIA', 'ok'); await syncNow();
      } catch (x) { toast(needNet(x), 'bad'); }
    };
  }
  if (m && $('#mDel', md.el)) {
    $('#mDel', md.el).onclick = async () => {
      if (!(await confirmDlg('Hapus menu "' + m.nama + '"?', { danger: true, ok: 'Hapus' }))) return;
      try { await call('menu.delete', { id_menu: m.id_menu }); S.vers.Menu = -1; md.close(); toast('Menu dihapus', 'ok'); await syncNow(); }
      catch (x) { $('#mErr', md.el).textContent = needNet(x); $('#mErr', md.el).classList.remove('hidden'); }
    };
  }
  $('#mOk', md.el).onclick = async () => {
    try {
      await call('menu.save', {
        id_menu: m ? m.id_menu : '',
        nama: $('#mN', md.el).value.trim(),
        kategori: $('#mK', md.el).value,
        harga: num($('#mH', md.el).value),
        kode: $('#mKd', md.el).value.trim(),
        urut: num($('#mUr', md.el).value),
        resep: resep.filter(r => r.b && num(r.q) > 0),
        opsi: m ? (m.opsi || []) : [],
        tersedia: m ? m.tersedia : true
      });
      S.vers.Menu = -1; md.close(); toast('Menu tersimpan', 'ok'); await syncNow();
    } catch (x) { $('#mErr', md.el).textContent = needNet(x); $('#mErr', md.el).classList.remove('hidden'); }
  };
};

function fileToBase64(file) {
  return new Promise((res, rej) => {
    const rd = new FileReader();
    rd.onload = () => res(String(rd.result).split(',')[1] || '');
    rd.onerror = rej;
    rd.readAsDataURL(file);
  });
}
