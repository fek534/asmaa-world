import * as THREE from 'three';
import { DOORS } from '../config.js';
import { now, doorStatus } from '../state.js';

export function createMemory(scene, m, X = 50) {
  const room = new THREE.Group();
  room.position.x = X;
  scene.add(room);

  function add(geometry, material, x, y, z, parent = room) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function group(x, y, z, rotation = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotation;
    room.add(g);
    return g;
  }
  function sign(lines, width, height, parent, y = 0) {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = Math.round((384 * height) / width);
    const g = canvas.getContext('2d');
    g.fillStyle = '#fbf5e8';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#3d2814';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.direction = 'rtl';
    lines.forEach((line, i) => {
      g.font = `bold ${i ? 34 : 72}px Cairo, sans-serif`;
      g.fillText(line, 192, (canvas.height * (i + 1)) / (lines.length + 1), 360);
    });
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map, toneMapped: false }), 0, y, 0.08, parent);
  }

  add(new THREE.PlaneGeometry(12, 12), m.parquet, 0, 0, 0).rotation.x = -Math.PI / 2;
  add(new THREE.PlaneGeometry(2.4, 11), m.velvet, 0, 0.01, 0).rotation.x = -Math.PI / 2;
  for (const [x, z, r] of [[0, -6, 0], [0, 6, Math.PI], [-6, 0, Math.PI / 2], [6, 0, -Math.PI / 2]]) {
    add(new THREE.PlaneGeometry(12, 5), m.wall, x, 2.5, z).rotation.y = r;
    add(new THREE.BoxGeometry(12, 0.2, 0.1), m.gold, x, 4.2, z).rotation.y = r;
  }

  const door = group(-5.9, 0, 1, Math.PI / 2);
  add(new THREE.BoxGeometry(1.85, 2.95, 0.06), m.gold, 0, 1.475, 0, door);
  add(new THREE.BoxGeometry(1.6, 2.8, 0.1), m.velvet, 0, 1.4, 0.01, door);
  sign(['البهو 🚪'], 1.2, 0.5, door, 2);

  const targets = [{ x: X - 4.8, z: 1, label: () => 'ارجع للبهو 🚪', act: (api) => api.openLobby() }];

  // برواز لكل سنة، يظهر بعد أرشفتها
  const frames = DOORS.map((year) => {
    const frame = group(0, 2, -5.9);
    add(new THREE.BoxGeometry(1.45, 1.95, 0.08), m.gold, 0, 0, 0, frame);
    sign([String(year.age), '📸', `25 يناير ${year.year}`], 1.25, 1.75, frame);
    const target = {
      x: 1e9, z: -4.8,
      label: () => `ذكريات ${year.age} 📸`,
      act: (api) => api.toast(`صور ورسايل الـ ${year.age} هتتعرض هنا في المراحل الجاية`)
    };
    targets.push(target);
    return { year, frame, target };
  });

  const empty = group(0, 2.2, -5.9);
  sign(['📸', 'لسه مفيش ذكريات', 'أول ذكرى يوم 26 يناير 2027'], 4, 2.2, empty);

  return {
    colliders: [],
    targets,
    update() {
      const time = now();
      const old = frames.filter((f) => doorStatus(f.year, time) === 'archived');
      for (const f of frames) { f.frame.visible = false; f.target.x = 1e9; }
      old.forEach((f, i) => {
        const x = ((old.length - 1) / 2 - i) * 1.6;
        f.frame.visible = true;
        f.frame.position.x = x;
        f.target.x = X + x;
      });
      empty.visible = !old.length;
    }
  };
}
