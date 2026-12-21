// Gửi / nhận dữ liệu với Google Apps Script (Google Sheet).
import { CONFIG } from './config.js';

export const isSheetConnected = () => Boolean(CONFIG.sheetApiUrl);

const TIMEOUT_MS = 15000;

async function request(url, options = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal, redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Lỗi không xác định');
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/** payload: { type: 'rsvp' | 'wish', ... } */
export function postToSheet(payload) {
  if (!isSheetConnected()) return Promise.reject(new Error('NOT_CONNECTED'));
  // text/plain để tránh preflight CORS mà Apps Script không hỗ trợ
  return request(CONFIG.sheetApiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
}

export async function fetchWishes() {
  if (!isSheetConnected()) return [];
  const url = `${CONFIG.sheetApiUrl}?action=wishes&t=${Date.now()}`;
  const data = await request(url);
  return Array.isArray(data.wishes) ? data.wishes : [];
}
