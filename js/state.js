import { PREVIEWS, ASMAA_ALLOWED_EMAILS, ADMIN_EMAILS, DEV_PREVIEW_ENABLED, IS_MOCK } from './config.js';

export const state = {
  user: null,
  role: 'visitor',
  profile: null,
  zone: 'lobby',
  preview: 'real',
  previewStart: 0,
  clock: null, // { server, perf }
  muted: readMuted()
};

function readMuted() {
  try { return localStorage.getItem('asmaa:muted') === '1'; } catch { return false; }
}

// performance.now() لا يتأثر بتغيير ساعة الجهاز أثناء الجلسة
export function setServerTime(ms) {
  state.clock = { server: ms, perf: performance.now() };
}

export function now() {
  if (state.preview !== 'real') return PREVIEWS[state.preview] + performance.now() - state.previewStart;
  return state.clock ? state.clock.server + performance.now() - state.clock.perf : null;
}

export function doorStatus(door, time) {
  if (time === null || time < door.opensAt) return 'locked';
  return time < door.archivesAt ? 'open' : 'archived';
}

const email = () => (state.user?.email || '').toLowerCase();

// الدور يُشتق من إيميل الحساب فقط ولا يُقرأ من البيانات المخزنة
export const roleFor = (address) =>
  ASMAA_ALLOWED_EMAILS.includes((address || '').toLowerCase()) ? 'asmaa' : 'visitor';

export const canPreview = () =>
  DEV_PREVIEW_ENABLED && !!state.user && (IS_MOCK || ADMIN_EMAILS.includes(email()));
