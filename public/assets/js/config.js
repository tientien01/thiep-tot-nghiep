// ============================================================
//  CẤU HÌNH THIỆP — chỉ cần sửa file này khi thông tin thay đổi
// ============================================================
export const CONFIG = {
  // Link web sau khi đăng lên Vercel (không có dấu / ở cuối).
  // Trang quản lý tự dùng tên miền đang mở, giá trị này chỉ là dự phòng.
  siteUrl: 'https://le-minh-thang-tot-nghiep.vercel.app',

  // Link Web App của Google Apps Script (xem README, mục "Kết nối Google Sheet").
  // Để trống thì form xác nhận và lưu bút sẽ báo "chưa kết nối".
  sheetApiUrl: 'https://script.google.com/macros/s/AKfycbzAxl-eH8cOJ0Hl5tMRRdzn6Hh8jqciWVtyQmWL4HyRsYCjt2yh7C1RyMAjlwnGlcYT/exec',

  graduate: {
    fullName: 'Lê Minh Thắng',
    shortName: 'Thắng',
    initials: 'MT',
    degree: 'Cử nhân Sinh học',
    faculty: 'Khoa Sinh học – Công nghệ Sinh học',
    school: 'Trường Đại học Khoa học Tự nhiên, ĐHQG-HCM',
    years: '2022 – 2026',
  },

  event: {
    // Giờ Việt Nam (+07:00)
    start: '2026-12-27T07:30:00+07:00',
    end: '2026-12-27T12:00:00+07:00',
    dateLabel: 'Chủ nhật, ngày 27 tháng 12 năm 2026',
    shortDate: '27/12/2026',
    venueName: 'Giảng đường 1 — Cơ sở 227 Nguyễn Văn Cừ',
    address: '227 Nguyễn Văn Cừ, Quận 5, TP. Hồ Chí Minh',
    addressShort: 'Giảng đường 1, 227 Nguyễn Văn Cừ, Quận 5, TP.HCM',
    mapsQuery: 'Trường Đại học Khoa học Tự nhiên, 227 Nguyễn Văn Cừ, Hồ Chí Minh',
  },

  contact: {
    phone: '0948495873',
    phoneDisplay: '0948 495 873',
  },

  music: {
    // Bỏ file nhạc vào public/assets/audio/ với đúng tên này
    src: '/assets/audio/background-music.mp3',
    volume: 0.55,
  },
};
