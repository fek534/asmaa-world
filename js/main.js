import { TEXT } from './config.js';
import { state, roleFor, setServerTime, canPreview } from './state.js';
import { createBackend } from './firebase.js';
import { $, toast, showScreen, initUI, showProfileForm, enterApp, renderDoors } from './ui.js';

let backend = null;
let syncing = false;
let world = null;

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

// المشهد ثلاثي الأبعاد يُبنى مرة واحدة، واللاعب يتجدد مع كل دخول
async function startScene() {
  try {
    world ??= buildWorld();
    (await world).setPlayer({ role: state.role, ...state.profile });
  } catch (error) {
    console.warn(error);
    world = null;
    document.body.classList.remove('world3d');
    toast('تعذّر تشغيل المشهد ثلاثي الأبعاد');
  }
}

async function buildWorld() {
  const [THREE, { createMaterials, lite }, { createLobby }, { createAvatar }, { createControls }, { createMemory }] = await Promise.all([
    import('three'), import('./textures.js'), import('./zones/lobby.js'), import('./avatar.js'), import('./controls.js'), import('./zones/memory.js')
  ]);
  const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: !lite, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, lite ? 1 : 1.75);
  renderer.setPixelRatio(ratio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = !lite;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf6ead2);
  // بيئة انعكاس دافئة حتى يظهر الذهب لامعاً
  const sky = document.createElement('canvas');
  sky.width = 256; sky.height = 128;
  const g = sky.getContext('2d');
  const gradient = g.createLinearGradient(0, 0, 0, 128);
  gradient.addColorStop(0, '#fffaf0');
  gradient.addColorStop(0.5, '#f0d49a');
  gradient.addColorStop(1, '#8a5a33');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 256, 128);
  const environment = new THREE.CanvasTexture(sky);
  environment.mapping = THREE.EquirectangularReflectionMapping;
  environment.colorSpace = THREE.SRGBColorSpace;
  scene.environment = environment;
  scene.environmentIntensity = 0.6;

  const sun = new THREE.DirectionalLight(0xffe8bd, 1.5);
  sun.position.set(5, 12, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 35 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.03;
  scene.add(sun, new THREE.HemisphereLight(0xfff4dc, 0xa8794a, lite ? 1.9 : 1.4));

  const materials = createMaterials();
  const lobby = createLobby(scene, materials);
  const memory = createMemory(scene, materials);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 60);
  const active = () => !$('app').hidden;
  const areas = {
    lobby: { ...lobby, cx: 0, bx: 11.4, bz: 10.4, spawn: { x: 0, z: 4 }, yaw: -0.8, heading: Math.PI * 0.75 },
    memory: { ...memory, cx: 50, bx: 5.5, bz: 5.5, spawn: { x: 50, z: 2 }, yaw: 0, heading: Math.PI }
  };
  let zone = 'lobby';
  const controls = createControls($('scene'), $('app'), active);
  document.body.classList.add('world3d');

  let avatar = null, seat = null, near = null, heading = Math.PI, plaqueTimer = 0, last = 0, snap = true;
  const player = { x: 0, z: 4 };
  const look = { x: 0, z: 4 };
  const api = {
    toast,
    openMemory: () => document.querySelector('[data-zone=memory]').click(),
    openLobby: () => document.querySelector('[data-zone=lobby]').click(),
    sit(target) {
      seat = target;
      player.x = target.x;
      player.z = target.z;
      heading = target.heading;
    }
  };
  function stand() {
    Object.assign(player, seat.exit);
    seat = null;
  }
  controls.onAct = () => { if (seat) stand(); else near?.act(api); };
  controls.onWave = () => { avatar?.wave(); avatar?.say('👋'); };

  const hits = (x, z) => areas[zone].colliders.some((c) => Math.abs(x - c.x) < c.hx + 0.3 && Math.abs(z - c.z) < c.hz + 0.3);
  const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v));

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  let frames = 0, spent = 0;
  renderer.setAnimationLoop((ms) => {
    const elapsed = (ms - last) / 1000 || 0;
    const dt = Math.min(0.1, elapsed);
    last = ms;
    // لا نرسم المشهد وهو مخفي
    if (!active()) return;
    frames += 1;
    spent += Math.min(0.5, elapsed);
    if (spent >= 2) {
      // لو الإطارات قليلة نقلل دقة الرسم تلقائياً
      if (frames / spent < 28 && ratio > 0.6) {
        ratio = Math.max(0.6, ratio - 0.15);
        renderer.setPixelRatio(ratio);
        resize();
      }
      frames = spent = 0;
    }
    if (zone !== state.zone) {
      // انتقال بين البهو وغرفة الذكريات
      zone = state.zone;
      const next = areas[zone];
      Object.assign(player, next.spawn);
      Object.assign(look, next.spawn);
      seat = null;
      heading = next.heading;
      controls.reset(next.yaw);
      plaqueTimer = 0;
      snap = true;
    }
    const area = areas[zone];
    const input = controls.read(dt);
    const sin = Math.sin(input.yaw), cos = Math.cos(input.yaw);
    const vx = -sin * input.y + cos * input.x;
    const vz = -cos * input.y - sin * input.x;
    const moving = Math.hypot(vx, vz) > 0.1;
    if (moving && seat) stand();
    if (moving) {
      const x = area.cx + clamp(player.x + vx * 3.4 * dt - area.cx, area.bx);
      const z = clamp(player.z + vz * 3.4 * dt, area.bz);
      if (!hits(x, player.z)) player.x = x;
      if (!hits(player.x, z)) player.z = z;
      heading = Math.atan2(vx, vz);
    }

    near = area.targets.find((t) => Math.hypot(t.x - player.x, t.z - player.z) < 1.4) || null;
    controls.setAction(seat ? 'قم 🧍' : near?.label() ?? null);

    if (avatar) {
      avatar.root.position.set(player.x, 0, player.z);
      const turn = Math.atan2(Math.sin(heading - avatar.root.rotation.y), Math.cos(heading - avatar.root.rotation.y));
      avatar.root.rotation.y += turn * Math.min(1, dt * 12);
      avatar.update(dt, ms / 1000, seat ? 'sit' : moving ? 'walk' : 'idle');
    }

    // الكاميرا تتبع اللاعب وتبقى داخل الجدران
    const cx = area.cx + clamp(player.x + sin * 4.8 - area.cx, area.bx + 0.2);
    const cz = clamp(player.z + cos * 4.8, area.bz + 0.2);
    const k = snap ? 1 : 1 - Math.exp(-7 * dt);
    snap = false;
    camera.position.x += (cx - camera.position.x) * k;
    camera.position.y += (3.1 - camera.position.y) * k;
    camera.position.z += (cz - camera.position.z) * k;
    look.x += (player.x - look.x) * k;
    look.z += (player.z - look.z) * k;
    camera.lookAt(look.x, 1.3, look.z);

    if ((plaqueTimer -= dt) <= 0) { plaqueTimer = 0.25; area.update(); }
    renderer.render(scene, camera);
  });

  return {
    setPlayer(profile) {
      if (avatar) scene.remove(avatar.root);
      avatar = createAvatar(profile);
      seat = null;
      Object.assign(player, { x: 0, z: 4 });
      heading = Math.PI * 0.75;
      controls.reset();
      snap = true;
      scene.add(avatar.root);
    }
  };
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
