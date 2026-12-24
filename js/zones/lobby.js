import * as THREE from 'three';
import { DOORS, TEXT } from '../config.js';
import { now, doorStatus } from '../state.js';

export function createLobby(scene, m) {
  const colliders = [];
  const targets = [];
  const plaques = [];

  function add(geometry, material, x, y, z, parent = scene) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const block = (x, z, hx, hz) => colliders.push({ x, z, hx, hz });
  function group(x, z, rotation) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotation;
    scene.add(g);
    return g;
  }
  function flat(w, h, material, x, y, z, parent = scene) {
    const mesh = add(new THREE.PlaneGeometry(w, h), material, x, y, z, parent);
    mesh.rotation.x = -Math.PI / 2;
    mesh.castShadow = false;
    return mesh;
  }

  flat(24, 22, m.marble, 0, 0, 0);
  flat(24, 1.6, m.parquet, 0, 0.005, 10.2);
  flat(24, 1.6, m.parquet, 0, 0.005, -10.2);
  for (const [x, z, r, w] of [[0, -11, 0, 24], [0, 11, Math.PI, 24], [-12, 0, Math.PI / 2, 22], [12, 0, -Math.PI / 2, 22]]) {
    const wall = add(new THREE.PlaneGeometry(w, 7), m.wall, x, 3.5, z);
    wall.rotation.y = r;
    wall.castShadow = false;
    const trim = add(box(w, 0.25, 0.12), m.gold, x, 5.8, z);
    trim.rotation.y = r;
  }

  function makePlaque(parent) {
    const canvas = document.createElement('canvas');
    canvas.width = 384; canvas.height = 288;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(1.5, 1.125),
      new THREE.MeshBasicMaterial({ map, toneMapped: false }), 0, 1.9, 0.11, parent);
    let last = '';
    return (lines, bright) => {
      const key = lines.join('|') + bright;
      if (key === last) return;
      last = key;
      const g = canvas.getContext('2d');
      g.fillStyle = bright ? '#ffefb5' : '#fbf5e8';
      g.fillRect(0, 0, 384, 288);
      g.strokeStyle = '#a87c24'; g.lineWidth = 14; g.strokeRect(7, 7, 370, 274);
      g.fillStyle = '#3d2814'; g.textAlign = 'center'; g.direction = 'rtl';
      lines.forEach((line, i) => {
        g.font = `bold ${i ? 36 : 76}px Cairo, sans-serif`;
        g.fillText(line, 192, i ? 95 + i * 54 : 92, 350);
      });
      map.needsUpdate = true;
    };
  }

  function makeDoor(x, z, rotation, panel) {
    const g = group(x, z, rotation);
    add(box(1.8, 3.1, 0.18), panel, 0, 1.55, 0, g);
    for (const side of [-1.02, 1.02]) add(box(0.24, 3.2, 0.4), m.gold, side, 1.6, 0, g);
    add(new THREE.TorusGeometry(1.02, 0.13, 10, 32, Math.PI), m.gold, 0, 3.15, 0, g);
    add(new THREE.CircleGeometry(0.95, 32, 0, Math.PI), m.velvet, 0, 3.15, 0.05, g);
    add(new THREE.SphereGeometry(0.07, 12, 10), m.gold, 0.6, 1.15, 0.15, g);
    block(x, z, Math.abs(Math.cos(rotation)) * 1.15 + Math.abs(Math.sin(rotation)) * 0.25,
      Math.abs(Math.sin(rotation)) * 1.15 + Math.abs(Math.cos(rotation)) * 0.25);
    return makePlaque(g);
  }

  const timeLeft = (ms) => {
    const s = Math.ceil(ms / 1000);
    const two = (n) => String(n).padStart(2, '0');
    return { days: Math.floor(s / 86400), clock: `${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` };
  };

  // الأبواب من 19 (يمين) إلى 25 (شمال) على نصف قوس
  DOORS.forEach((door, i) => {
    const angle = Math.PI / 2 - (i * Math.PI) / 6;
    const x = Math.sin(angle) * 9, z = 2 - Math.cos(angle) * 9;
    plaques.push({ door, draw: makeDoor(x, z, -angle, m.parquet) });
    const carpet = group(Math.sin(angle) * 4.5, 2 - Math.cos(angle) * 4.5, -angle);
    flat(1.4, 8.2, m.gold, 0, 0.008 + i * 0.0001, 0, carpet);
    flat(1.15, 8.2, m.velvet, 0, 0.018 + i * 0.0001, 0, carpet);
    const status = () => doorStatus(door, now());
    targets.push({
      x: x - Math.sin(angle) * 1.3,
      z: z + Math.cos(angle) * 1.3,
      label: () => ({ locked: `باب ${door.age} 🔒`, open: `ادخل باب ${door.age} ✨`, archived: `ذكريات ${door.age} 📸` })[status()],
      act(api) {
        const time = now();
        if (status() === 'archived') return api.openMemory();
        if (status() === 'open') return api.toast(TEXT.soon);
        if (time === null) return api.toast(TEXT.checking);
        const left = timeLeft(door.opensAt - time);
        api.toast(`باب ${door.age} يفتح بعد ${left.days} يوم و ${left.clock}`);
      }
    });
  });

  for (let i = 0; i < 6; i++) {
    const angle = Math.PI * 5 / 12 - (i * Math.PI) / 6;
    const x = Math.sin(angle) * 9.4, z = 2 - Math.cos(angle) * 9.4;
    add(new THREE.CylinderGeometry(0.24, 0.3, 4.6, 16), m.marble, x, 2.3, z);
    add(box(0.75, 0.25, 0.75), m.gold, x, 4.7, z);
    add(box(0.75, 0.25, 0.75), m.gold, x, 0.12, z);
    block(x, z, 0.38, 0.38);
  }

  const memory = makeDoor(-10.8, 7, Math.PI / 2, m.velvet);
  const hasMemory = () => DOORS.some((d) => doorStatus(d, now()) === 'archived');
  targets.push({
    x: -9.5, z: 7,
    label: () => (hasMemory() ? 'منطقة الذكريات 📸' : 'الذكريات 🔒'),
    act: (api) => (hasMemory() ? api.openMemory() : api.toast('منطقة الذكريات تفتح ابتداءً من 26 يناير 2027'))
  });

  // كرسيين مخمل للجلوس
  for (const x of [-4, 4]) {
    const g = group(x, 6.5, Math.PI);
    add(box(0.75, 0.12, 0.5), m.velvet, 0, 0.35, 0, g);
    add(box(0.75, 0.85, 0.1), m.velvet, 0, 0.82, -0.3, g);
    for (const lx of [-0.32, 0.32]) for (const lz of [-0.22, 0.2]) add(box(0.07, 0.3, 0.07), m.gold, lx, 0.15, lz, g);
    block(x, 6.6, 0.4, 0.35);
    targets.push({
      x, z: 5.8, label: () => 'اجلس 🪑',
      act: (api) => api.sit({ x, z: 6.6, heading: Math.PI, exit: { x, z: 5.6 } })
    });
  }

  const crystal = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c8, emissiveIntensity: 0.7, roughness: 0.1 });
  const gem = new THREE.OctahedronGeometry(0.11);
  for (const [x, z] of [[0, -1], [-5, 3], [5, 3]]) {
    add(new THREE.CylinderGeometry(0.025, 0.025, 2, 8), m.gold, x, 6.2, z);
    for (const [radius, y, count] of [[0.85, 5, 14], [0.45, 5.4, 8]]) {
      add(new THREE.TorusGeometry(radius, 0.045, 8, 32), m.gold, x, y, z).rotation.x = Math.PI / 2;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        add(gem, crystal, x + Math.cos(a) * radius, y - 0.2, z + Math.sin(a) * radius).castShadow = false;
      }
    }
    const light = new THREE.PointLight(0xffd9a0, 14, 14);
    light.position.set(x, 4.6, z);
    scene.add(light);
  }

  const balloon = new THREE.SphereGeometry(0.27, 16, 12);
  const colors = [0x9e2f4f, 0xe2b84f, 0xf4b9c8, 0xfff1cd].map((color) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.25 }));
  for (const [x, z, rotation, radius] of [[-10.6, 7, Math.PI / 2, 1.9], [0, -10.4, 0, 3.6], [10.8, 7, -Math.PI / 2, 2.2]]) {
    const g = group(x, z, rotation);
    for (let i = 0; i <= 22; i++) {
      const a = (i / 22) * Math.PI;
      add(balloon, colors[i % 4], Math.cos(a) * radius, 1.8 + Math.sin(a) * radius, i % 2 * 0.18, g);
    }
  }

  return {
    colliders,
    targets,
    update() {
      const time = now();
      for (const { door, draw } of plaques) {
        const status = doorStatus(door, time);
        if (time === null) draw([String(door.age), TEXT.checking], false);
        else if (status === 'locked') {
          const left = timeLeft(door.opensAt - time);
          draw([String(door.age), 'مقفل 🔒', `${left.days} يوم`, left.clock], false);
        } else draw([String(door.age), status === 'open' ? 'متاح الآن ✨' : 'ذكريات 📸', `25 يناير ${door.year}`], status === 'open');
      }
      memory(['📸', 'منطقة الذكريات', hasMemory() ? 'مفتوحة' : 'تفتح 26 يناير 2027'], hasMemory());
    }
  };
}
