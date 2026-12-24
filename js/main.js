import { TEXT } from './config.js';
import { state, roleFor, setServerTime, canPreview } from './state.js';
import { createBackend } from './firebase.js';
import { $, toast, showScreen, initUI, showProfileForm, enterApp, renderDoors } from './ui.js';

let backend = null;
let syncing = false;
let sceneStarted = false;

// محاولة التنفيذ مع رسالة واضحة عند الفشل
async function attempt(task, message) {
  try { await task(); } catch (error) { console.warn(error); toast(message); }
}

const handlers = {
  signIn: (email) => backend
    ? attempt(() => backend.signIn(email), TEXT.errLogin)
    : toast(TEXT.errFirebase),
  signOut: () => attempt(() => backend.signOut(), TEXT.errLogin),
  toggleMute() {
    state.muted = !state.muted;
    try { localStorage.setItem('asmaa:muted', state.muted ? '1' : '0'); } catch { /* التخزين غير متاح */ }
  },
  setPreview(mode) {
    if (!canPreview()) return;
    state.preview = mode;
    state.previewStart = performance.now();
    markPreview();
    if (mode === 'real') syncTime();
  },
  async saveProfile(name, color, file) {
    if (!name) return toast('اكتب اسمك الأول');
    const button = $('saveProfile');
    button.disabled = true;
    await attempt(async () => {
      const profile = { name, color, photo: file ? await makeThumbnail(file) : '' };
      await backend.saveProfile(state.user.uid, profile);
      enter(profile);
    }, TEXT.errSave);
    button.disabled = false;
  }
};

async function makeThumbnail(file) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const side = Math.min(bitmap.width, bitmap.height);
  canvas.getContext('2d').drawImage(bitmap,
    (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 128, 128);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.75);
}

function markPreview() {
  document.querySelectorAll('[data-preview]').forEach((b) =>
    b.setAttribute('aria-pressed', b.dataset.preview === state.preview));
}

async function syncTime() {
  if (!state.user || syncing) return;
  syncing = true;
  try {
    setServerTime(await backend.serverNow(state.user.uid));
  } catch (error) {
    console.warn(error);
    toast(TEXT.errTime);
  }
  syncing = false;
  renderDoors();
}

function enter(profile) {
  state.profile = profile;
  markPreview();
  enterApp();
  syncTime();
  startScene();
}

async function onUser(user) {
  state.user = user;
  state.preview = 'real';
  if (!user) {
    state.profile = null;
    state.clock = null;
    showScreen('login');
    return;
  }
  state.role = roleFor(user.email);
  let profile = null;
  await attempt(async () => { profile = await backend.loadProfile(user.uid); }, TEXT.errSave);
  if (state.user?.uid !== user.uid) return;
  if (profile) enter(profile);
  else showProfileForm(user);
}

// مشهد تجريبي خفيف، يُستبدل في المرحلة 2
async function startScene() {
  if (sceneStarted) return;
  sceneStarted = true;
  try {
    const THREE = await import('three');
    const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf6ead2);
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 50);
    camera.position.set(0, 2.4, 8);
    const light = new THREE.DirectionalLight(0xffe2a8, 1.5);
    light.position.set(3, 6, 4);
    scene.add(new THREE.HemisphereLight(0xfff6e0, 0x8a6238, 2.2), light);

    const add = (geometry, color, x, y, z, metalness = 0) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.4 }));
      mesh.position.set(x, y, z);
      scene.add(mesh);
      return mesh;
    };
    add(new THREE.CircleGeometry(12, 48), 0xb98754, 0, 0, 0).rotation.x = -Math.PI / 2;
    add(new THREE.TorusGeometry(2.4, 0.18, 10, 40, Math.PI), 0xd4af5a, 0, 3, -2, 0.4);
    const column = new THREE.CylinderGeometry(0.18, 0.22, 3, 16);
    for (const x of [-2.4, 2.4]) add(column, 0xf3e8d0, x, 1.5, -2);

    const ball = new THREE.SphereGeometry(0.34, 20, 16);
    const balloons = Array.from({ length: 10 }, (_, i) =>
      add(ball, [0x9e2f4f, 0xd4af5a, 0xf2b8c6, 0xfff3d0][i % 4],
        (i % 2 ? 1 : -1) * (1.2 + (i % 5) * 0.45), 2 + (i % 4) * 0.7, -1 - (i % 3)));

    const resize = () => {
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
    };
    addEventListener('resize', resize);
    resize();

    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    renderer.setAnimationLoop((t) => {
      if (!calm) balloons.forEach((b, i) => { b.position.y = 2 + (i % 4) * 0.7 + Math.sin(t / 900 + i) * 0.15; });
      renderer.render(scene, camera);
    });
  } catch (error) {
    console.warn('تعذّر تشغيل المشهد ثلاثي الأبعاد', error);
  }
}

async function boot() {
  initUI(handlers);
  setInterval(() => { if (state.user && !$('app').hidden) renderDoors(); }, 250);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('app').hidden) syncTime(); });
  addEventListener('online', () => { if (!$('app').hidden) syncTime(); });
  try {
    backend = await createBackend();
    backend.onUser(onUser);
  } catch (error) {
    console.warn(error);
    showScreen('login');
    toast(TEXT.errFirebase);
  }
}

boot();
