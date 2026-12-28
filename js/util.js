'use strict';
/* MIE PEDIA v2.0.0 · util — DOM, format angka/tanggal, CSV, modal, toast */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = v => String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  let s = String(v === undefined || v === null ? '' : v).trim();
  if (!s) return 0;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.');
  else s = s.replace(/[^\d.-]/g, '');
  const n = Number(s);
  return isFinite(n) ? n : 0;
};
const pad = n => String(n).padStart(2, '0');
const rpn = n => {
  n = Math.round(num(n));
  return (n < 0 ? '-' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};
const rp = n => {
  n = Math.round(num(n));
  return (n < 0 ? '-Rp ' : 'Rp ') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};
const fq = n => String(Math.round(num(n) * 1000) / 1000).replace('.', ',');
const uid = p => p + '-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();

function nowStr(d) {
  d = d || new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}
function todayStr(d) {
  d = d || new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
function addDaysStr(ymd, n) {
  const d = new Date(ymd + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return todayStr(d);
}
function tglIndo(s) {
  if (!s) return '—';
  const B = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  s = String(s);
  const m = Number(s.substr(5, 2));
  if (!m || m < 1 || m > 12) return s;
  return Number(s.substr(8, 2)) + ' ' + B[m - 1] + ' ' + s.substr(0, 4);
}

function toast(msg, type) {
  const wrap = $('#toasts'); if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast' + (type ? ' ' + type : '');
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; setTimeout(() => el.remove(), 260); }, 3200);
}

function openModal({ title, body, foot, wide, onClose }) {
  const bg = document.createElement('div');
  bg.className = 'mbg';
  bg.innerHTML = '<div class="mbox' + (wide ? ' wide' : '') + '"><div class="mhd"><h2>' + esc(title || '') + '</h2><button type="button" class="ibtn" data-x aria-label="Tutup">✕</button></div><div class="mbd">' + (body || '') + '</div>' + (foot ? '<div class="mft">' + foot + '</div>' : '') + '</div>';
  const close = () => { bg.remove(); if (onClose) onClose(); };
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-x]')) close(); });
  $('#mroot').appendChild(bg);
  bindMoneyInputs(bg);
  return { el: bg, close };
}
function confirmDlg(msg, opt) {
  opt = opt || {};
  return new Promise(res => {
    const m = openModal({
      title: opt.title || 'Konfirmasi',
      body: '<p style="margin:0">' + esc(msg) + '</p>',
      foot: '<button class="btn" data-x>Batal</button><button class="btn ' + (opt.danger ? 'dng' : 'pri') + '" id="cfOk">' + esc(opt.ok || 'Ya, lanjutkan') + '</button>',
      onClose: () => res(false)
    });
    $('#cfOk', m.el).onclick = () => { m.el.remove(); res(true); };
  });
}

function bindMoneyInputs(root) {
  $$('[data-money]', root || document).forEach(el => {
    if (el._mb) return; el._mb = true;
    el.addEventListener('input', () => {
      const raw = el.value.replace(/[^\d]/g, '');
      el.value = raw ? rpn(Number(raw)) : '';
    });
  });
}

function toCSV(rows) {
  return '\uFEFF' + rows.map(r => r.map(c => {
    const s = String(c === undefined || c === null ? '' : c);
    return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\r\n');
}
function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i], n = text[i + 1];
    if (q) {
      if (c === '"' && n === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else {
      if (c === '"') q = true;
      else if (c === ',' || c === ';') { row.push(cell); cell = ''; }
      else if (c === '\r' && n === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i++; }
      else if (c === '\n' || c === '\r') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
  }
  row.push(cell);
  if (row.some(x => x.trim() !== '')) rows.push(row);
  return rows;
}
function download(name, text, mime) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: mime || 'text/csv;charset=utf-8' }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
