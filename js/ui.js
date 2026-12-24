import { DOORS, TEXT, AVATAR_COLORS, IS_MOCK } from './config.js';
import { state, now, doorStatus, canPreview } from './state.js';

export const $ = (id) => document.getElementById(id);
const cards = [];
let lastStatuses = null;
let memoryKey = null;
let color = AVATAR_COLORS[0];

export function toast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  $('toasts').append(el);
  setTimeout(() => el.remove(), 3500);
}

export function showScreen(name) {
  for (const id of ['loading', 'login', 'profile', 'app']) $(id).hidden = id !== name;
}

const dateLabel = (door) => `25 يناير ${door.year}`;

export function initUI(handlers) {
  $('mockBox').hidden = !IS_MOCK;
  $('googleBtn').hidden = IS_MOCK;
  $('googleBtn').onclick = () => handlers.signIn();
  $('mockBtn').onclick = () => {
    const input = $('mockEmail');
    if (!input.value.includes('@')) return toast('اكتب بريد صحيح، زي name@example.com');
    handlers.signIn(input.value);
  };
  $('logoutBtn').onclick = handlers.signOut;
  $('muteBtn').onclick = () => { handlers.toggleMute(); renderMute(); };

  for (const value of AVATAR_COLORS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.style.background = value;
    button.setAttribute('aria-label', `لون ${value}`);
    button.onclick = () => selectColor(value);
    button.dataset.color = value;
    $('swatches').append(button);
  }
  $('saveProfile').onclick = () =>
    handlers.saveProfile($('nameInput').value.trim(), color, $('photoInput').files[0]);

  for (const door of DOORS) {
    const card = document.createElement('button');
    card.className = 'door';
    card.innerHTML = `<span class="age">${door.age}</span><small>${dateLabel(door)}</small>
      <span class="count">${TEXT.units.map((u) => `<span><b></b>${u}</span>`).join('')}</span>
      <span class="badge"></span>`;
    card.onclick = () => {
      const status = card.dataset.status;
      if (status === 'archived') setZone('memory');
      else toast(status === 'open' ? TEXT.soon : `باب ${door.age} يفتح ${dateLabel(door)}`);
    };
    cards.push(card);
    $('lobby').append(card);
  }

  document.querySelectorAll('[data-zone]').forEach((b) => { b.onclick = () => setZone(b.dataset.zone); });
  document.querySelectorAll('[data-preview]').forEach((b) => {
    b.onclick = () => { handlers.setPreview(b.dataset.preview); lastStatuses = null; renderDoors(); };
  });
}

function selectColor(value) {
  color = value;
  for (const b of $('swatches').children) b.setAttribute('aria-pressed', b.dataset.color === value);
}

export function showProfileForm(user) {
  $('nameInput').value = (user.name || '').slice(0, 24);
  $('photoInput').value = '';
  selectColor(AVATAR_COLORS[0]);
  showScreen('profile');
}

export function enterApp() {
  const { profile, role } = state;
  $('userLine').textContent = `${profile.name} (${TEXT.roles[role]})`;
  $('avatar').style.backgroundColor = profile.color;
  $('avatar').style.backgroundImage = profile.photo ? `url("${profile.photo}")` : 'none';
  $('previewBar').hidden = !canPreview();
  lastStatuses = null;
  renderMute();
  setZone('lobby');
  showScreen('app');
  renderDoors();
}

function renderMute() {
  $('muteBtn').textContent = state.muted ? '🔇' : '🔊';
  $('muteBtn').setAttribute('aria-label', state.muted ? 'تشغيل الصوت' : 'كتم الصوت');
}

function setZone(zone) {
  state.zone = zone;
  $('zoneTitle').textContent = TEXT.zones[zone];
  $('lobby').hidden = zone !== 'lobby';
  $('memory').hidden = zone !== 'memory';
  document.querySelectorAll('[data-zone]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.zone === zone));
}

export function renderDoors() {
  const time = now();
  const statuses = DOORS.map((door) => doorStatus(door, time));

  DOORS.forEach((door, i) => {
    const card = cards[i];
    const status = statuses[i];
    card.dataset.status = status;
    card.querySelector('.badge').textContent = time === null ? TEXT.checking : TEXT.status[status];
    const count = card.querySelector('.count');
    count.hidden = status !== 'locked' || time === null;
    if (!count.hidden) {
      const s = Math.ceil((door.opensAt - time) / 1000);
      const parts = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
      count.querySelectorAll('b').forEach((b, j) => { b.textContent = String(parts[j]).padStart(2, '0'); });
    }
    if (lastStatuses && lastStatuses[i] === 'locked' && status === 'open') toast(`باب ${door.age} اتفتح! 🎉`);
  });
  // لا نعتبر حالة "جارٍ التحقق" قفلاً حقيقياً
  lastStatuses = time === null ? null : statuses;

  const archived = DOORS.filter((_, i) => statuses[i] === 'archived');
  const key = archived.map((d) => d.age).join();
  if (key !== memoryKey) {
    memoryKey = key;
    $('memory').innerHTML = archived.length
      ? archived.map((d) => `<div class="door" data-status="archived"><span class="age">${d.age}</span><small>${dateLabel(d)}</small><span class="badge">غرف محفوظة</span></div>`).join('')
      : `<p class="empty">${TEXT.noMemory}</p>`;
  }

  const note = state.preview !== 'real' ? TEXT.previewNote : IS_MOCK ? TEXT.mockNote : '';
  if ($('timeNote').textContent !== note) $('timeNote').textContent = note;
}
