// Trang quản lý: dán danh sách khách → tạo link riêng + câu nhắn mẫu cho từng người.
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

function linkFor(text) {
  return `${cleanBase()}/?k=${encodeGuest(text)}`;
}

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

// ---------- Danh sách ----------
function parseInput(raw) {
  return raw
    .split(/\r?\n/)
    .map((line) => normalizeName(line.replace(/\t+/g, ' ')))
    .filter(Boolean);
}

const keyOf = (text) => text.toLocaleLowerCase('vi');

function addGuests() {
  const input = $('guestInput');
  const names = parseInput(input.value);
  if (!names.length) { showToast('Dán ít nhất 1 tên nhé'); return; }
  const existing = new Set(state.guests.map((g) => keyOf(g.text)));
  let added = 0;
  names.forEach((text) => {
    if (existing.has(keyOf(text))) return;
    existing.add(keyOf(text));
    state.guests.push({ text, sent: false });
    added++;
  });
  save();
  input.value = '';
  render();
  showToast(added ? `Đã thêm ${added} khách` : 'Các tên này đã có trong danh sách');
}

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
  $('stats').textContent = total ? `Đã gửi ${sent}/${total}` : 'Chưa có khách nào';

  const first = state.guests[0]?.text || 'chú Nguyễn Văn Hùng';
  $('templatePreview').textContent = messageFor(first);

  const list = visibleGuests();
  if (!list.length) {
    $('guestList').innerHTML = `<li class="text-center text-sm text-sage-deep italic py-6">${total ? 'Không có khách nào khớp bộ lọc.' : 'Dán danh sách ở bước 1 để bắt đầu.'}</li>`;
    return;
  }
  $('guestList').innerHTML = list.map((g) => {
    const p = parseGuest(g.text, HOST);
    const url = linkFor(g.text);
    return `
      <li class="bg-white/80 border ${g.sent ? 'border-sage-deep/30 opacity-70' : 'border-gold/35'} rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3" data-index="${g.index}">
        <label class="flex items-center gap-3 min-w-0 flex-1 cursor-pointer">
          <input type="checkbox" data-action="sent" ${g.sent ? 'checked' : ''} class="w-5 h-5 accent-[#496b55] shrink-0" aria-label="Đã gửi cho ${escapeHtml(g.text)}" />
          <span class="min-w-0">
            <span class="flex items-center gap-2 flex-wrap">
              <span class="text-sm font-semibold text-forest break-words">${g.index + 1}. ${escapeHtml(p.display)}</span>
              <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${p.respectful ? 'bg-terracotta/15 text-terracotta' : 'bg-sage text-sage-deep'}">${p.respectful ? 'Kính mời' : 'Thân mời'}</span>
            </span>
            <span class="block text-[11px] text-sage-deep truncate">${escapeHtml(url)}</span>
          </span>
        </label>
        <div class="flex flex-wrap gap-1.5 shrink-0">
          <a href="${escapeHtml(url)}" target="_blank" rel="noopener" class="btn-ghost text-[11px] px-3 py-1.5">Xem</a>
          <button type="button" data-action="copy-link" class="btn-ghost text-[11px] px-3 py-1.5">Copy link</button>
          <button type="button" data-action="copy-msg" class="btn-primary text-[11px] px-3 py-1.5">Copy tin nhắn</button>
          <button type="button" data-action="remove" class="text-[11px] text-terracotta hover:underline px-2 cursor-pointer" aria-label="Xóa ${escapeHtml(g.text)}">Xóa</button>
        </div>
      </li>`;
  }).join('');
}

function onListClick(e) {
  const row = e.target.closest('[data-index]');
  const action = e.target.closest('[data-action]')?.dataset.action;
  if (!row || !action) return;
  const guest = state.guests[Number(row.dataset.index)];
  if (!guest) return;

  if (action === 'sent') {
    guest.sent = e.target.checked;
    save();
    render();
  } else if (action === 'copy-link') {
    copyText(linkFor(guest.text), `Đã copy link của ${guest.text}`);
  } else if (action === 'copy-msg') {
    copyText(messageFor(guest.text), `Đã copy tin nhắn cho ${guest.text}`);
  } else if (action === 'remove') {
    if (!confirm(`Xóa “${guest.text}” khỏi danh sách?`)) return;
    state.guests.splice(Number(row.dataset.index), 1);
    save();
    render();
  }
}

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
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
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

$('addGuestsBtn').addEventListener('click', addGuests);
$('guestList').addEventListener('click', onListClick);
$('searchInput').addEventListener('input', render);
$('filterSelect').addEventListener('change', render);
$('templateInput').addEventListener('input', (e) => { state.template = e.target.value; save(); render(); });
$('baseUrlInput').addEventListener('change', (e) => { state.baseUrl = e.target.value.trim() || defaultBaseUrl(); e.target.value = state.baseUrl; save(); render(); });
$('resetTemplateBtn').addEventListener('click', () => {
  state.template = DEFAULT_TEMPLATE;
  $('templateInput').value = DEFAULT_TEMPLATE;
  save();
  render();
});
$('copyAllBtn').addEventListener('click', copyAll);
$('exportCsvBtn').addEventListener('click', exportCsv);
$('clearAllBtn').addEventListener('click', () => {
  if (!state.guests.length || !confirm('Xóa toàn bộ danh sách khách và trạng thái đã gửi?')) return;
  state.guests = [];
  save();
  render();
});

render();
