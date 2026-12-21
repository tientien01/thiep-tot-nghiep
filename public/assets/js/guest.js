// Phân tích dòng tên khách ("chú Nguyễn Văn Hùng") thành thông tin để hiển thị và soạn tin nhắn.

const ELDERS = ['ông', 'bà', 'cha', 'mẹ', 'ba', 'má', 'bố', 'cô', 'dì', 'chú', 'bác', 'cậu', 'mợ', 'thím', 'dượng', 'thầy'];
const OLDER = ['anh', 'chị'];
const GROUP_WORDS = ['đội', 'nhóm', 'team', 'lớp', 'clb', 'cả', 'gia', 'hội', 'các', 'mọi', 'ban'];

const MAX_LEN = 80;

export function normalizeName(raw) {
  return String(raw ?? '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_LEN);
}

function capitalizeFirst(text) {
  return text ? text.charAt(0).toLocaleUpperCase('vi') + text.slice(1) : text;
}

/**
 * @param {string} raw  ví dụ "chú Nguyễn Văn Hùng"
 * @param {string} hostShortName  tên gọi của người mời, ví dụ "Thắng"
 */
export function parseGuest(raw, hostShortName = 'Thắng') {
  const text = normalizeName(raw);
  if (!text) return null;

  const first = text.split(' ')[0].toLocaleLowerCase('vi');
  let kind = 'other';
  if (ELDERS.includes(first)) kind = 'elder';
  else if (OLDER.includes(first)) kind = 'older';
  else if (first === 'em') kind = 'younger';
  else if (first === 'bạn') kind = 'peer';
  else if (GROUP_WORDS.includes(first)) kind = 'group';

  const respectful = kind === 'elder';
  // Cách Thắng tự xưng và gọi khách trong tin nhắn
  const self = { elder: 'con', older: 'em', younger: 'anh' }[kind] || hostShortName;
  const you = ['elder', 'older', 'younger', 'peer'].includes(kind)
    ? first
    : kind === 'group' ? 'mọi người' : 'bạn';

  return {
    text,
    display: capitalizeFirst(text),
    kind,
    respectful,
    verb: respectful ? 'kính mời' : 'thân mời',
    self,
    you,
  };
}

// Mã hóa tên vào link: ?k=<base64url>. Gọn hơn %XX và không lộ tên trên thanh địa chỉ.
export function encodeGuest(text) {
  const bytes = new TextEncoder().encode(normalizeName(text));
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeGuest(token) {
  try {
    const b64 = String(token).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return normalizeName(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return '';
  }
}

/** Đọc tên khách từ URL hiện tại: hỗ trợ ?k=… (mới) và ?to=… (link cũ). */
export function guestFromLocation(search = window.location.search) {
  const params = new URLSearchParams(search);
  if (params.get('k')) return decodeGuest(params.get('k'));
  if (params.get('to')) return normalizeName(params.get('to'));
  return '';
}
