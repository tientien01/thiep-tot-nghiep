// Thiệp mời: cá nhân hóa tên, phong bì, nhạc, trang, lịch, đếm ngược, xác nhận, lưu bút.
import { CONFIG } from './config.js';
import { parseGuest, guestFromLocation } from './guest.js';
import { escapeHtml, showToast, copyText } from './ui.js';
import { isSheetConnected, postToSheet, fetchWishes } from './sheet-api.js';

const $ = (id) => document.getElementById(id);
const { graduate, event, contact } = CONFIG;

// ---------- 1. Tên khách ----------
const guest = parseGuest(guestFromLocation(), graduate.shortName);

function applyGuest() {
  const name = guest ? guest.display : 'Bạn';
  const verb = guest ? guest.verb : 'thân mời';
  const you = guest ? guest.you : 'bạn';
  document.querySelectorAll('[data-guest-name]').forEach((el) => { el.textContent = name; });
  document.querySelectorAll('[data-guest-verb]').forEach((el) => {
    el.textContent = el.dataset.guestVerb === 'cap' ? verb.charAt(0).toUpperCase() + verb.slice(1) : verb;
  });
  document.querySelectorAll('[data-guest-you]').forEach((el) => { el.textContent = you; });
  if (guest) {
    document.title = `Thư mời ${guest.display} — Lễ tốt nghiệp ${graduate.fullName}`;
    $('rsvpName').value = guest.display;
    $('wishName').value = guest.display;
  }
}

// ---------- 2. Lá bay ----------
function createLeaves() {
  const container = $('leaves-container');
  if (!container || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#496b55', '#6b8f71', '#8aad8c', '#c9a25a', '#b86b43'];
  const count = window.innerWidth < 640 ? 9 : 16;
  const path = 'M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66l.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8Z';
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'leaf-particle';
    el.style.left = `${Math.random() * 100}vw`;
    el.style.animationDuration = `${10 + Math.random() * 12}s`;
    el.style.animationDelay = `${Math.random() * 9}s`;
    const size = Math.round(12 + Math.random() * 14);
    el.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${colors[i % colors.length]}"><path d="${path}"/></svg>`;
    container.appendChild(el);
  }
}

// ---------- 3. Nhạc nền ----------
const music = { el: $('bgMusic'), available: false };

function updateMusicUI(playing) {
  $('musicIcon').textContent = playing ? '🔊' : '🔇';
  $('musicLabel').textContent = playing ? 'Đang phát' : 'Nhạc nền';
}

// Gán nhạc ngay (preload="none" nên chưa tải gì) để lần chạm "Mở thư" phát được liền,
// không phải chờ kiểm tra mạng. File lỗi/thiếu thì ẩn nút.
function initMusic() {
  if (!CONFIG.music.src) return;
  const btn = $('toggleMusicBtn');
  music.available = true;
  music.el.src = CONFIG.music.src;
  music.el.volume = CONFIG.music.volume;
  btn.classList.remove('hidden');
  btn.classList.add('flex');
  btn.addEventListener('click', () => (music.el.paused ? playMusic() : pauseMusic()));
  music.el.addEventListener('error', () => {
    music.available = false;
    btn.classList.add('hidden');
    btn.classList.remove('flex');
  });
}

function playMusic() {
  if (!music.available) return;
  music.el.play().then(() => updateMusicUI(true)).catch(() => updateMusicUI(false));
}
function pauseMusic() {
  music.el.pause();
  updateMusicUI(false);
}

// ---------- 4. Phong bì ----------
function initEnvelope() {
  const overlay = $('envelope-overlay');
  const envelope = $('envelope');
  const stage = $('envelopeStage');

  const open = () => {
    if (envelope.classList.contains('open')) return;
    envelope.classList.add('open');
    playMusic();
    setTimeout(() => overlay.classList.add('hidden-overlay'), 950);
  };
  const close = () => {
    overlay.classList.remove('hidden-overlay');
    setTimeout(() => envelope.classList.remove('open'), 150);
  };

  $('openEnvelopeBtn').addEventListener('click', open);
  stage.addEventListener('click', open);
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
  });
  $('closeEnvelopeBtn').addEventListener('click', close);
}

// ---------- 5. Chuyển trang ----------
const pageHooks = {};
let currentPage = 1;

function goToPage(n) {
  if (n === currentPage) return;
  currentPage = n;
  document.querySelectorAll('.page-panel').forEach((p) => p.classList.remove('active'));
  $(`page-${n}`)?.classList.add('active');
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    const active = Number(btn.dataset.nav) === n;
    btn.classList.toggle('bg-forest', active);
    btn.classList.toggle('text-linen', active);
    btn.classList.toggle('text-forest', !active);
    btn.setAttribute('aria-current', active ? 'page' : 'false');
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
  pageHooks[n]?.();
}

function initPages() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-goto]');
    if (btn) goToPage(Number(btn.dataset.goto));
  });
}

// ---------- 6. Ảnh chân dung ----------
function initPortrait() {
  const img = $('portraitImg');
  const ph = $('portraitPlaceholder');
  const show = () => { img.classList.remove('hidden'); ph.classList.add('hidden'); };
  if (img.complete && img.naturalWidth > 0) show();
  else img.addEventListener('load', show, { once: true });
}

// ---------- 7. Lịch & Google Calendar ----------
const toGcalDate = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

function initCalendar() {
  // Ngày diễn ra tính theo giờ Việt Nam
  const [y, m, d] = event.start.slice(0, 10).split('-').map(Number);
  const firstWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // 0 = CN
  const offset = (firstWeekday + 6) % 7; // lịch bắt đầu từ Thứ 2
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  let html = '<div></div>'.repeat(offset);
  for (let day = 1; day <= daysInMonth; day++) {
    html += day === d
      ? `<div class="w-8 h-8 mx-auto flex items-center justify-center rounded-full bg-terracotta text-linen font-bold shadow-md" aria-label="Ngày tốt nghiệp">${day}</div>`
      : `<div class="w-8 h-8 mx-auto flex items-center justify-center rounded-full">${day}</div>`;
  }
  $('calendarGrid').innerHTML = html;

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Lễ tốt nghiệp — ${graduate.fullName}`,
    dates: `${toGcalDate(event.start)}/${toGcalDate(event.end)}`,
    details: `Lễ tốt nghiệp của ${graduate.fullName} (${graduate.faculty}, ${graduate.school}). Thiệp mời: ${location.origin}${location.pathname}${location.search}`,
    location: event.addressShort,
  });
  $('googleCalLink').href = `https://calendar.google.com/calendar/render?${params}`;
}

// ---------- 8. Đếm ngược ----------
function initCountdown() {
  const target = new Date(event.start).getTime();
  const pad = (n) => String(n).padStart(2, '0');
  let timer;
  const tick = () => {
    const diff = target - Date.now();
    if (diff <= 0) {
      ['cd-days', 'cd-hours', 'cd-mins', 'cd-secs'].forEach((id) => { $(id).textContent = '00'; });
      $('countdownLabel').textContent = 'Buổi lễ đã diễn ra · Cảm ơn bạn đã đồng hành!';
      clearInterval(timer);
      return;
    }
    $('cd-days').textContent = pad(Math.floor(diff / 86400000));
    $('cd-hours').textContent = pad(Math.floor((diff / 3600000) % 24));
    $('cd-mins').textContent = pad(Math.floor((diff / 60000) % 60));
    $('cd-secs').textContent = pad(Math.floor((diff / 1000) % 60));
  };
  tick();
  timer = setInterval(tick, 1000);
}

// ---------- 9. Địa điểm & liên hệ ----------
function initVenue() {
  const q = encodeURIComponent(event.mapsQuery);
  $('mapsLink').href = `https://www.google.com/maps/search/?api=1&query=${q}`;
  pageHooks[3] = () => {
    const frame = $('mapFrame');
    if (!frame.src) frame.src = `https://www.google.com/maps?q=${q}&output=embed`;
  };
  $('copyAddressBtn').addEventListener('click', () => copyText(event.addressShort, 'Đã sao chép địa chỉ!'));
  $('phoneDisplay').textContent = contact.phoneDisplay;
  $('callLink').href = `tel:${contact.phone}`;
  $('zaloLink').href = `https://zalo.me/${contact.phone}`;
  $('copyPhoneBtn').addEventListener('click', () => copyText(contact.phone, 'Đã sao chép số điện thoại!'));
}

// ---------- 10. Xác nhận tham gia ----------
const NOT_CONNECTED_MSG = 'Thiệp chưa kết nối nơi nhận. Bạn nhắn Zalo cho Thắng giúp nhé!';

function setBusy(form, busy, label) {
  const btn = form.querySelector('button[type="submit"]');
  btn.disabled = busy;
  if (label) btn.textContent = label;
}

function initRsvp() {
  const form = $('rsvpForm');
  const status = $('rsvpStatus');
  const attendance = $('rsvpAttendance');
  const guestsWrap = $('rsvpGuestsWrap');
  const syncGuests = () => guestsWrap.classList.toggle('hidden', attendance.value === 'Gửi lời chúc từ xa');
  attendance.addEventListener('change', syncGuests);
  syncGuests();

  // Mỗi link khách có dấu "đã xác nhận" riêng (một máy có thể mở thử nhiều thiệp)
  const doneKey = `mt_rsvp_done:${guest?.text || ''}`;
  const done = localStorage.getItem(doneKey);
  if (done) status.textContent = `Thắng đã nhận xác nhận của ${done}. Bạn có thể gửi lại nếu muốn đổi.`;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const name = String(data.name || '').trim();
    if (!name) { status.textContent = 'Bạn điền tên giúp Thắng nhé.'; $('rsvpName').focus(); return; }
    if (!isSheetConnected()) { status.textContent = NOT_CONNECTED_MSG; return; }

    setBusy(form, true, 'Đang gửi…');
    status.textContent = '';
    try {
      await postToSheet({
        type: 'rsvp',
        guestLink: guest?.text || '',
        name,
        attendance: data.attendance,
        guests: data.attendance === 'Gửi lời chúc từ xa' ? '0' : data.guests,
        note: data.note || '',
        website: data.website || '',
      });
      localStorage.setItem(doneKey, name);
      status.textContent = `Cảm ơn ${name}! Thắng đã nhận: ${data.attendance}.`;
      showToast('Đã gửi xác nhận 🌿');
    } catch (err) {
      status.textContent = err.message === 'NOT_CONNECTED' ? NOT_CONNECTED_MSG : 'Gửi chưa được, bạn thử lại sau ít phút nhé.';
    } finally {
      setBusy(form, false, 'Gửi xác nhận');
    }
  });
}

// ---------- 11. Lưu bút ----------
const ICONS = ['🌿', '🌸', '🌻', '🍀'];
let wishes = [];
let wishesLoaded = false;

function renderWishes(state) {
  const wall = $('wishWall');
  if (state === 'loading') {
    wall.innerHTML = '<div class="sm:col-span-2 lg:col-span-3 text-center text-sm text-sage-deep/80 py-6 italic">Đang tải lời chúc…</div>';
    return;
  }
  if (state === 'error') {
    wall.innerHTML = '<div class="sm:col-span-2 lg:col-span-3 text-center text-sm text-sage-deep/80 py-6 italic">Chưa tải được lời chúc, bạn thử mở lại trang sau nhé.</div>';
    return;
  }
  if (!wishes.length) {
    wall.innerHTML = '<div class="sm:col-span-2 lg:col-span-3 text-center text-sm text-sage-deep/80 py-6 italic">Hãy là người đầu tiên gieo một lời chúc cho Thắng nhé!</div>';
    return;
  }
  wall.innerHTML = wishes.map((w) => `
    <article class="wash-panel rounded-2xl p-5 border border-gold/25">
      <div class="flex items-center gap-2 mb-2">
        <span class="text-lg" aria-hidden="true">${ICONS.includes(w.icon) ? w.icon : '🌿'}</span>
        <h4 class="font-serif text-xl font-bold text-forest break-words min-w-0">${escapeHtml(w.name)}</h4>
      </div>
      <p class="text-sm text-forest/80 leading-relaxed whitespace-pre-line break-words">${escapeHtml(w.message)}</p>
    </article>`).join('');
}

async function loadWishes() {
  if (wishesLoaded) return;
  wishesLoaded = true;
  if (!isSheetConnected()) { renderWishes(); return; }
  renderWishes('loading');
  try {
    wishes = await fetchWishes();
    renderWishes();
  } catch {
    wishesLoaded = false;
    renderWishes('error');
  }
}

function initWishes() {
  pageHooks[4] = loadWishes;
  const form = $('wishForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const name = String(data.name || '').trim();
    const message = String(data.message || '').trim();
    if (!name || !message) { showToast('Bạn điền tên và lời chúc giúp Thắng nhé'); return; }
    if (!isSheetConnected()) { showToast(NOT_CONNECTED_MSG); return; }

    setBusy(form, true, 'Đang gửi…');
    try {
      await postToSheet({
        type: 'wish',
        guestLink: guest?.text || '',
        name,
        icon: ICONS.includes(data.icon) ? data.icon : '🌿',
        message,
        website: data.website || '',
      });
      wishes.unshift({ name, icon: data.icon, message });
      renderWishes();
      $('wishMessage').value = '';
      showToast('Lời chúc đã được gửi tới Thắng 🌸');
    } catch {
      showToast('Gửi chưa được, bạn thử lại sau ít phút nhé.');
    } finally {
      setBusy(form, false, 'Gửi lời chúc');
    }
  });
}

// ---------- Khởi động ----------
applyGuest();
initPages();
initEnvelope();
initPortrait();
initCalendar();
initCountdown();
initVenue();
initRsvp();
initWishes();
createLeaves();
initMusic();
