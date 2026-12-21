// Trang quản lý: nhập danh sách khách (file Excel hoặc dán) → link riêng + câu nhắn cho từng người.
import { CONFIG } from './config.js';
import { parseGuest, normalizeName, encodeGuest } from './guest.js';
import { escapeHtml, showToast, copyText } from './ui.js';

const $ = (id) => document.getElementById(id);
const STORE_KEY = 'mt_admin_v1';
const HOST = CONFIG.graduate.shortName;

const DEFAULT_TEMPLATE =
  '{Dau} chào {ten}{a}! 🌿\n' +
  '{Toi} xin {moi} {xung} đến dự Lễ tốt nghiệp của {toi} vào sáng Chủ nhật 27/12/2026, lúc 7:30 tại Giảng đường 1, ĐH Khoa học Tự nhiên (227 Nguyễn Văn Cừ, Q.5).\n' +
  'Thiệp mời của {xung} ở đây{a}: {link}';

function defaultBaseUrl() {
  const { origin, protocol, hostname } = window.location;
  const isLocal = protocol === 'file:' || hostname === 'localhost' || hostname === '127.0.0.1';
  return isLocal ? CONFIG.siteUrl : origin;
}

// ---------- Lưu trữ ----------
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    return {
      guests: Array.isArray(s.guests) ? s.guests.filter((g) => g && g.text) : [],
      template: typeof s.template === 'string' && s.template.trim() ? s.template : DEFAULT_TEMPLATE,
      baseUrl: typeof s.baseUrl === 'string' && s.baseUrl ? s.baseUrl : defaultBaseUrl(),
    };
  } catch {
    return { guests: [], template: DEFAULT_TEMPLATE, baseUrl: defaultBaseUrl() };
  }
}
const state = load();
const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(state));

// ---------- Tạo link & tin nhắn ----------
const cleanBase = () => state.baseUrl.trim().split(/[?#]/)[0].replace(/\/+$/, '');
const cap = (s) => (s ? s.charAt(0).toLocaleUpperCase('vi') + s.slice(1) : s);
const linkFor = (text) => `${cleanBase()}/?k=${encodeGuest(text)}`;

function messageFor(text) {
  const g = parseGuest(text, HOST);
  const vars = {
    ten: g.text,
    xung: g.you,
    Xung: cap(g.you),
    toi: g.self,
    Toi: cap(g.self),
    moi: g.verb,
    Da: g.respectful ? 'Dạ ' : '',
    Dau: g.respectful ? `Dạ ${g.self}` : cap(g.self),
    a: g.respectful ? ' ạ' : '',
    link: linkFor(text),
  };
  return state.template.replace(/\{(\w+)\}/g, (m, key) => (key in vars ? vars[key] : m));
}

// ---------- Nhập danh sách ----------
const keyOf = (text) => text.toLocaleLowerCase('vi');
const HEADER_WORDS = ['danh xưng', 'xưng hô', 'họ tên', 'họ và tên', 'tên', 'stt', 'name', 'khách mời'];

/** Một dòng (mảng ô) → "chú Nguyễn Văn Hùng". Bỏ cột STT ở đầu nếu có. */
function rowToName(cells) {
  const parts = cells.map((c) => normalizeName(c)).filter(Boolean);
  if (parts.length > 1 && /^\d+\.?$/.test(parts[0])) parts.shift();
  return normalizeName(parts.slice(0, 2).join(' '));
}

const isHeaderRow = (cells) =>
  cells.some((c) => HEADER_WORDS.includes(normalizeName(c).toLocaleLowerCase('vi')));

function addNames(names) {
  const existing = new Set(state.guests.map((g) => keyOf(g.text)));
  let added = 0;
  names.forEach((text) => {
    if (!text || existing.has(keyOf(text))) return;
    existing.add(keyOf(text));
    state.guests.push({ text, sent: false });
    added++;
  });
  save();
  render();
  return added;
}

function addFromPaste() {
  const input = $('guestInput');
  const rows = input.value.split(/\r?\n/).map((line) => line.split('\t'));
  const names = rows.filter((r) => !isHeaderRow(r)).map(rowToName).filter(Boolean);
  if (!names.length) { showToast('Dán ít nhất 1 tên nhé'); return; }
  const added = addNames(names);
  input.value = '';
  showToast(added ? `Đã thêm ${added} khách` : 'Các tên này đã có trong danh sách');
}

let xlsxLib;
async function addFromFile(file) {
  if (!file) return;
  showToast('Đang đọc file…');
  try {
    xlsxLib ??= await import('/assets/vendor/xlsx.mjs');
    const wb = xlsxLib.read(await file.arrayBuffer(), { type: 'array' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = xlsxLib.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '', blankrows: false });
    const body = rows.length && isHeaderRow(rows[0]) ? rows.slice(1) : rows;
    const names = body.map(rowToName).filter(Boolean);
    if (!names.length) { showToast('Không tìm thấy tên nào trong file'); return; }
    const added = addNames(names);
    const dup = names.length - added;
    showToast(`Đã thêm ${added} khách${dup ? ` (bỏ qua ${dup} tên trùng)` : ''}`);
  } catch (err) {
    console.error(err);
    showToast('Không đọc được file, hãy lưu lại dạng .xlsx rồi thử lại');
  } finally {
    $('fileInput').value = '';
  }
}

// ---------- Hiển thị ----------
function visibleGuests() {
  const q = keyOf($('searchInput').value.trim());
  const filter = $('filterSelect').value;
  return state.guests
    .map((g, index) => ({ ...g, index }))
    .filter((g) => (!q || keyOf(g.text).includes(q))
      && (filter === 'all' || (filter === 'sent' ? g.sent : !g.sent)));
}

function render() {
  const total = state.guests.length;
  const sent = state.guests.filter((g) => g.sent).length;
  $('stats').textContent = total ? `Đã gửi ${sent} / ${total} khách` : '';
  $('templatePreview').textContent = messageFor(state.guests[0]?.text || 'chú Nguyễn Văn Hùng');

  const list = visibleGuests();
  if (!list.length) {
    $('guestList').innerHTML = `<li class="text-center text-sm text-sage-deep italic py-8">${total ? 'Không có khách nào khớp.' : 'Chưa có khách. Bấm “Chọn file Excel” ở trên để bắt đầu.'}</li>`;
    return;
  }
  $('guestList').innerHTML = list.map((g) => {
    const p = parseGuest(g.text, HOST);
    return `
      <li data-index="${g.index}" class="flex items-center gap-3 rounded-2xl border px-3 py-2.5 ${g.sent ? 'bg-sage/50 border-sage-deep/20' : 'bg-white/85 border-gold/35'}">
        <input type="checkbox" data-action="sent" ${g.sent ? 'checked' : ''} class="w-6 h-6 shrink-0 accent-[#496b55] cursor-pointer" aria-label="Đã gửi cho ${escapeHtml(p.display)}" />
        <div class="min-w-0 flex-1">
          <div class="text-sm font-semibold break-words ${g.sent ? 'text-forest/55 line-through' : 'text-forest'}">${escapeHtml(p.display)}</div>
          <div class="text-[10px] font-bold uppercase tracking-wider ${p.respectful ? 'text-terracotta' : 'text-sage-deep'}">${p.respectful ? 'Kính mời' : 'Thân mời'}</div>
        </div>
        <button type="button" data-action="copy-msg" class="btn-primary text-xs px-3.5 py-2 shrink-0">Copy tin nhắn</button>
        <details class="relative shrink-0">
          <summary class="list-none w-8 h-8 flex items-center justify-center rounded-full hover:bg-sage text-forest font-bold cursor-pointer" aria-label="Thêm">⋯</summary>
          <div class="absolute right-0 top-9 z-20 w-36 bg-linen border border-gold/40 rounded-2xl shadow-lg p-1.5 flex flex-col text-xs">
            <a href="${escapeHtml(linkFor(g.text))}" target="_blank" rel="noopener" class="px-3 py-2 rounded-xl hover:bg-sage">👁 Xem thiệp</a>
            <button type="button" data-action="copy-link" class="text-left px-3 py-2 rounded-xl hover:bg-sage cursor-pointer">🔗 Copy link</button>
            <button type="button" data-action="remove" class="text-left px-3 py-2 rounded-xl hover:bg-sage text-terracotta cursor-pointer">🗑 Xóa</button>
          </div>
        </details>
      </li>`;
  }).join('');
}

function onListClick(e) {
  const row = e.target.closest('[data-index]');
  const action = e.target.closest('[data-action]')?.dataset.action;
  if (!row || !action) return;
  const index = Number(row.dataset.index);
  const guest = state.guests[index];
  if (!guest) return;

  if (action === 'sent') {
    guest.sent = e.target.checked;
    save();
    render();
  } else if (action === 'copy-msg') {
    copyText(messageFor(guest.text), `Đã copy! Dán vào Messenger, gửi xong nhớ tích ✓`);
  } else if (action === 'copy-link') {
    copyText(linkFor(guest.text), 'Đã copy link');
  } else if (action === 'remove') {
    if (!confirm(`Xóa “${guest.text}” khỏi danh sách?`)) return;
    state.guests.splice(index, 1);
    save();
    render();
  }
}

// Đóng menu ⋯ khi bấm ra ngoài
document.addEventListener('click', (e) => {
  document.querySelectorAll('#guestList details[open]').forEach((d) => {
    if (!d.contains(e.target) || e.target.closest('[data-action]')) d.removeAttribute('open');
  });
});

// ---------- Xuất ----------
function csvCell(value) {
  let s = String(value ?? '');
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // tránh Excel hiểu nhầm thành công thức
  return `"${s.replace(/"/g, '""')}"`;
}

function exportCsv() {
  if (!state.guests.length) { showToast('Danh sách đang trống'); return; }
  const header = ['STT', 'Khách mời', 'Lời mời', 'Link thiệp', 'Tin nhắn', 'Đã gửi'];
  const rows = state.guests.map((g, i) => {
    const p = parseGuest(g.text, HOST);
    return [i + 1, p.display, p.respectful ? 'Kính mời' : 'Thân mời', linkFor(g.text), messageFor(g.text), g.sent ? 'x' : ''];
  });
  const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `khach-moi-tot-nghiep-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function copyAll() {
  const list = visibleGuests();
  if (!list.length) { showToast('Không có khách nào để copy'); return; }
  const text = list.map((g) => `━━ ${g.index + 1}. ${g.text} ━━\n${messageFor(g.text)}`).join('\n\n');
  copyText(text, `Đã copy tin nhắn của ${list.length} khách`);
}

// ---------- Khởi động ----------
$('templateInput').value = state.template;
$('baseUrlInput').value = state.baseUrl;

$('fileInput').addEventListener('change', (e) => addFromFile(e.target.files?.[0]));
$('addGuestsBtn').addEventListener('click', addFromPaste);
$('guestList').addEventListener('click', onListClick);
$('searchInput').addEventListener('input', render);
$('filterSelect').addEventListener('change', render);
$('templateInput').addEventListener('input', (e) => { state.template = e.target.value; save(); render(); });
$('baseUrlInput').addEventListener('change', (e) => {
  state.baseUrl = e.target.value.trim() || defaultBaseUrl();
  e.target.value = state.baseUrl;
  save();
  render();
});
$('resetTemplateBtn').addEventListener('click', () => {
  state.template = DEFAULT_TEMPLATE;
  $('templateInput').value = DEFAULT_TEMPLATE;
  save();
  render();
});
$('copyAllBtn').addEventListener('click', copyAll);
$('exportCsvBtn').addEventListener('click', exportCsv);
$('clearAllBtn').addEventListener('click', () => {
  if (!state.guests.length || !confirm('Xóa toàn bộ danh sách khách và các dấu ✓ đã gửi?')) return;
  state.guests = [];
  save();
  render();
});

render();
