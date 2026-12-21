# Thiệp mời Lễ tốt nghiệp — Lê Minh Thắng

Thiệp online cá nhân hóa: mỗi khách nhận một link riêng, mở ra thấy đúng tên mình
(“Lê Minh Thắng **kính mời** Chú Nguyễn Văn Hùng”). Xác nhận tham gia và lưu bút
được gửi về Google Sheet.

- Thiệp: `https://<tên-dự-án>.vercel.app/?k=…`
- Trang quản lý (tạo link + câu nhắn): `https://<tên-dự-án>.vercel.app/quan-ly`

## Cấu trúc

```
├─ public/                  ← toàn bộ web (Vercel đăng thư mục này)
│  ├─ index.html            thiệp
│  ├─ quan-ly/index.html    trang tạo link cho từng khách
│  ├─ assets/
│  │  ├─ css/style.css      được tạo khi build, không sửa tay
│  │  ├─ js/config.js       ★ thông tin buổi lễ, link Google Sheet — sửa ở đây
│  │  ├─ js/invite.js       logic thiệp
│  │  ├─ js/admin.js        logic trang quản lý
│  │  ├─ js/guest.js        đọc xưng hô → Kính mời / Thân mời, mã hóa tên trong link
│  │  ├─ js/sheet-api.js    gửi/nhận dữ liệu Google Sheet
│  │  ├─ js/ui.js           toast, sao chép
│  │  ├─ vendor/xlsx.mjs    SheetJS 0.20.3 (đọc file Excel ở trang quản lý)
│  │  ├─ img/               le-minh-thang.jpg (ảnh chân dung), og-cover.jpg, favicon.svg
│  │  └─ audio/             background-music.mp3
│  └─ robots.txt
├─ src/styles.css           CSS nguồn (Tailwind)
├─ apps-script/Code.gs      dán vào Google Sheet — không lên web
├─ archive/                 bản gốc từ Google Sites (bị .gitignore, chỉ ở máy)
├─ tailwind.config.js
├─ vercel.json
└─ package.json
```

## Thêm ảnh và nhạc

| File | Đặt ở | Ghi chú |
|---|---|---|
| Ảnh chân dung | `public/assets/img/le-minh-thang.jpg` | Ảnh ngang 4:3, nên nén < 400 KB. Chưa có thì thiệp hiện khung “MT”. |
| Nhạc nền | `public/assets/audio/background-music.mp3` | Nên < 3 MB. Chưa có thì nút nhạc tự ẩn. Nhạc phát khi khách bấm mở thư. |
| Ảnh xem trước Messenger | `public/assets/img/og-cover.jpg` | Đã có sẵn (1200×630). Muốn dùng ảnh anh Thắng thì thay file cùng tên, cùng kích thước. |

Đổi xong thì commit + push, Vercel tự đăng lại sau khoảng 30 giây.

## Kết nối Google Sheet (≈ 5 phút, làm 1 lần)

1. Tạo Google Sheet mới (tài khoản của bạn), đặt tên ví dụ “Tốt nghiệp Thắng – Phản hồi”.
2. **Tiện ích mở rộng → Apps Script**. Xóa code mẫu, dán toàn bộ `apps-script/Code.gs`, bấm 💾.
3. Chọn hàm `setup` ở thanh trên → **Chạy** → cấp quyền (Nâng cao → Đi tới… → Cho phép).
   Sheet sẽ có 2 trang tính: `Xác Nhận` và `Lưu Bút`.
4. **Triển khai → Tùy chọn triển khai mới** → biểu tượng ⚙ → **Ứng dụng web**:
   - Thực thi với tư cách: **Tôi**
   - Người có quyền truy cập: **Bất kỳ ai**
5. Copy **URL ứng dụng web** (kết thúc bằng `/exec`), dán vào `public/assets/js/config.js`:
   ```js
   sheetApiUrl: 'https://script.google.com/macros/s/XXXX/exec',
   ```
6. Commit + push.

- Ẩn một lời chúc không phù hợp: tích ô cột **Ẩn** trong `Lưu Bút` (thiệp cập nhật sau ~30 giây).
- Nếu sửa `Code.gs` sau này: **Triển khai → Quản lý các bản triển khai → ✏ → Phiên bản: Mới**
  (giữ nguyên URL, không cần đổi `config.js`).
- Cho anh Thắng xem phản hồi: nút **Chia sẻ** của Sheet → quyền **Người xem**.

## Đăng lên Vercel (làm 1 lần)

1. Tạo kho **riêng tư (Private)** trên GitHub, push thư mục này lên.
2. Vào vercel.com → đăng nhập bằng GitHub → **Add New → Project** → chọn kho vừa tạo.
3. **Project Name**: `le-minh-thang-tot-nghiep` (link sẽ là `le-minh-thang-tot-nghiep.vercel.app`).
   Các mục build đã có sẵn trong `vercel.json`, không cần chỉnh → **Deploy**.
4. Nếu tên dự án khác, sửa 2 chỗ cho khớp link thật:
   - `public/assets/js/config.js` → `siteUrl`
   - `public/index.html` → `og:url` và `og:image`

## Gửi thiệp

1. Mở `…/quan-ly` → **Chọn file Excel** (.xlsx / .xls / .csv).
   File 2 cột: **cột A danh xưng** (chú, anh, bạn…), **cột B họ tên**. Dòng tiêu đề,
   dòng trống, cột STT ở đầu và tên trùng được tự bỏ qua. File chỉ đọc trên máy, không gửi lên mạng.
   (Hoặc mở “dán danh sách bằng tay”, mỗi dòng `chú Nguyễn Văn Hùng`.)
2. Mỗi khách: **Copy tin nhắn** → dán vào Messenger → gửi → tích ✓.
   Nút **⋯**: Xem thiệp, Copy link, Xóa.
3. **✏️ Sửa câu nhắn mẫu** và **⚙️ Khác** (tải danh sách kèm link ra Excel, copy tất cả,
   xóa toàn bộ) nằm ở cuối trang.
4. Danh sách và dấu ✓ lưu trên trình duyệt của máy đang dùng — máy khác mở `/quan-ly`
   sẽ thấy trống, cần chọn file lại.

Xưng hô tự động trong tin nhắn:

| Dòng nhập | Thiệp ghi | Tin nhắn mở đầu |
|---|---|---|
| ông, bà, cha, mẹ, ba, má, bố, cô, dì, chú, bác, cậu, mợ, thím, dượng, thầy … | Kính mời | “Dạ con chào chú … ạ!” |
| anh / chị … | Thân mời | “Em chào anh …!” |
| em … | Thân mời | “Anh chào em …!” |
| bạn … / không có xưng hô | Thân mời | “Thắng chào bạn …!” |
| đội, nhóm, lớp, team, clb, cả nhà … | Thân mời | “Thắng chào Đội …! … thân mời mọi người” |

## Chạy thử trên máy

```bash
npm install
npm run build      # tạo public/assets/css/style.css
npm run serve      # mở http://localhost:5173
```

Khi sửa giao diện: `npm run dev` (tự build lại CSS mỗi khi lưu).
Thử một khách: trang quản lý → nút **Xem** cạnh tên.
