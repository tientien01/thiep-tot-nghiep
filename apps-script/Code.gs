/**
 * Nhận "Xác nhận tham gia" và "Lưu bút" từ thiệp mời, ghi vào Google Sheet này.
 *
 * Cài đặt (chi tiết trong README.md):
 *   1. Mở Google Sheet → Tiện ích mở rộng → Apps Script → dán toàn bộ file này.
 *   2. Chạy hàm setup() một lần (cấp quyền khi được hỏi).
 *   3. Triển khai → Tùy chọn triển khai mới → Ứng dụng web
 *        Thực thi với tư cách: Tôi
 *        Người có quyền truy cập: Bất kỳ ai
 *   4. Copy URL kết thúc bằng /exec, dán vào public/assets/js/config.js (sheetApiUrl).
 *
 * Ẩn một lời chúc khỏi thiệp: tích ô cột "Ẩn" trong trang tính "Lưu Bút".
 * Đổi tên trang tính thì phải sửa SHEET_RSVP / SHEET_WISH bên dưới cho khớp
 * và triển khai lại (Deploy → Manage deployments → Edit → New version).
 */

const SHEET_RSVP = 'Xác Nhận';
const SHEET_WISH = 'Lưu Bút';
const HEADERS = {
  [SHEET_RSVP]: ['Thời gian', 'Khách (theo link)', 'Tên đã nhập', 'Tham gia', 'Số người', 'Lời nhắn'],
  [SHEET_WISH]: ['Thời gian', 'Khách (theo link)', 'Tên', 'Biểu tượng', 'Lời chúc', 'Ẩn'],
};
const ICONS = ['🌿', '🌸', '🌻', '🍀'];
const ATTENDANCE = ['Sẽ đến chung vui', 'Ghé chụp hình lưu niệm (11:00 – 12:00)', 'Gửi lời chúc từ xa'];
const GUEST_COUNTS = ['0', '1', '2', '3', '4', '5+'];
const MAX_WISHES = 300;
const CACHE_KEY = 'wishes_v1';

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(HEADERS).forEach((name) => {
    const sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS[name]);
      sheet.getRange(1, 1, 1, HEADERS[name].length).setFontWeight('bold').setBackground('#e8efe6');
      sheet.setFrozenRows(1);
    }
  });
  ss.setSpreadsheetTimeZone('Asia/Ho_Chi_Minh');
}

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || '';
  if (action === 'wishes') return json({ ok: true, wishes: listWishes() });
  return json({ ok: true, service: 'thiep-tot-nghiep' });
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json({ ok: false, error: 'Dữ liệu không hợp lệ' });
  }
  // Ô ẩn "website": người thật không điền, bot thường điền → bỏ qua âm thầm
  if (body.website) return json({ ok: true });

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return json({ ok: false, error: 'Máy chủ bận, thử lại sau' });
  try {
    if (body.type === 'rsvp') return json(saveRsvp(body));
    if (body.type === 'wish') return json(saveWish(body));
    return json({ ok: false, error: 'Loại dữ liệu không hợp lệ' });
  } finally {
    lock.releaseLock();
  }
}

function saveRsvp(b) {
  const name = clean(b.name, 80);
  if (!name) return { ok: false, error: 'Thiếu tên' };
  const attendance = ATTENDANCE.indexOf(b.attendance) >= 0 ? b.attendance : ATTENDANCE[0];
  // Thiệp đã bỏ ô "Số người đi" → cột này để trống (giữ cột để không lệch dữ liệu cũ)
  const guests = GUEST_COUNTS.indexOf(String(b.guests)) >= 0 ? "'" + String(b.guests) : '';
  sheet(SHEET_RSVP).appendRow([new Date(), clean(b.guestLink, 80), name, attendance, guests, clean(b.note, 300)]);
  return { ok: true };
}

function saveWish(b) {
  const name = clean(b.name, 80);
  const message = clean(b.message, 500);
  if (!name || !message) return { ok: false, error: 'Thiếu tên hoặc lời chúc' };
  const icon = ICONS.indexOf(b.icon) >= 0 ? b.icon : ICONS[0];
  const sh = sheet(SHEET_WISH);
  sh.appendRow([new Date(), clean(b.guestLink, 80), name, icon, message, false]);
  sh.getRange(sh.getLastRow(), 6).insertCheckboxes();
  CacheService.getScriptCache().remove(CACHE_KEY);
  return { ok: true };
}

function listWishes() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get(CACHE_KEY);
  if (cached) return JSON.parse(cached);

  const sh = sheet(SHEET_WISH);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const rows = sh.getRange(2, 1, last - 1, 6).getValues();
  const wishes = rows
    .filter((r) => r[2] && r[4] && r[5] !== true)
    .map((r) => ({ name: String(r[2]), icon: String(r[3]), message: String(r[4]) }))
    .reverse()
    .slice(0, MAX_WISHES);
  cache.put(CACHE_KEY, JSON.stringify(wishes), 30);
  return wishes;
}

// ---------- Tiện ích ----------
function sheet(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { setup(); sh = ss.getSheetByName(name); }
  return sh;
}

function clean(value, max) {
  // Giữ xuống dòng (\n), bỏ các ký tự điều khiển khác
  let s = String(value == null ? '' : value).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, max);
  // Chặn chèn công thức vào Sheet (=, +, -, @ ở đầu ô)
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
