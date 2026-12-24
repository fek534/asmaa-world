import * as THREE from 'three';
import { lite } from './textures.js';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...extra });
const capsule = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 12);
const sphere = (r) => new THREE.SphereGeometry(r, 20, 16);

function part(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function joint(parent, x, y, z = 0) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

function sprite(text, width) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#fbf5e8'; g.fillRect(0, 0, 256, 64);
  g.strokeStyle = '#a87c24'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 58);
  g.fillStyle = '#3d2814'; g.font = 'bold 30px Cairo, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.fillText(text, 128, 34, 236);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, toneMapped: false }));
  s.scale.set(width, width / 4, 1);
  return s;
}

export function createAvatar({ role, name, color }) {
  const asmaa = role === 'asmaa';
  const skin = mat(0xe8b48f), hair = mat(0x2e1a12), dark = mat(0x24140c);
  const cloth = mat(asmaa ? 0x8e2343 : color);
  const pants = asmaa ? cloth : mat(0x2b2f45);
  const gold = mat(0xe6c15c, { metalness: 0.6, roughness: 0.3 });
  const shoe = asmaa ? gold : dark;

  const root = new THREE.Group();
  const body = joint(root, 0, 0);
  const torso = joint(body, 0, 0.92);
  part(torso, capsule(0.17, 0.3), cloth, 0, 0.27).scale.z = 0.7;
  part(torso, new THREE.TorusGeometry(0.15, 0.022, 8, 24), gold, 0, 0.1).rotation.x = Math.PI / 2;
  part(torso, capsule(0.045, 0.06), skin, 0, 0.6);

  const head = joint(torso, 0, 0.74);
  part(head, sphere(0.14), skin);
  part(head, new THREE.SphereGeometry(0.152, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, 0, 0.012, -0.012).rotation.x = -0.35;
  for (const x of [-0.05, 0.05]) part(head, sphere(0.017), dark, x, 0.01, 0.132);
  part(head, new THREE.TorusGeometry(0.035, 0.007, 6, 12, Math.PI), cloth, 0, -0.045, 0.132).rotation.z = Math.PI;
  if (asmaa) {
    part(head, capsule(0.11, 0.2), hair, 0, -0.1, -0.08).scale.z = 0.6;
    part(head, new THREE.TorusGeometry(0.085, 0.01, 8, 24), gold, 0, 0.15).rotation.x = Math.PI / 2;
    for (let i = -2; i <= 2; i++) {
      part(head, new THREE.ConeGeometry(0.014, 0.08 - Math.abs(i) * 0.015, 8), gold,
        Math.sin(i * 0.45) * 0.085, 0.19, Math.cos(i * 0.45) * 0.085);
    }
  }

  // الترتيب: الجانب الأيسر ثم الأيمن
  const arms = [1, -1].map((side) => {
    const shoulder = joint(torso, side * 0.23, 0.45);
    part(shoulder, capsule(0.055, 0.2), cloth, 0, -0.14);
    const elbow = joint(shoulder, 0, -0.29);
    part(elbow, capsule(0.043, 0.18), skin, 0, -0.12);
    part(elbow, sphere(0.05), skin, 0, -0.27);
    return [shoulder, elbow];
  });
  const legs = [1, -1].map((side) => {
    const hip = joint(body, side * 0.095, 0.92);
    part(hip, capsule(0.085, 0.26), pants, 0, -0.21);
    const knee = joint(hip, 0, -0.42);
    part(knee, capsule(0.063, 0.3), asmaa ? skin : pants, 0, -0.21);
    part(knee, new THREE.BoxGeometry(0.12, 0.09, 0.24), shoe, 0, -0.455, 0.05);
    return [hip, knee];
  });

  let skirt = null;
  if (asmaa) {
    skirt = part(body, new THREE.CylinderGeometry(0.15, 0.33, 0.52, 24, 1, true),
      mat(0x8e2343, { side: THREE.DoubleSide }), 0, 0.74);
    // الشعلة في اليد اليمنى
    const torch = joint(arms[1][1], 0, -0.27);
    torch.rotation.x = 1.7;
    part(torch, new THREE.CylinderGeometry(0.035, 0.018, 0.44, 10), gold, 0, 0.1);
    part(torch, new THREE.ConeGeometry(0.06, 0.2, 10), new THREE.MeshBasicMaterial({ color: 0xff9d2e }), 0, 0.42);
    const halo = part(torch, sphere(0.16), new THREE.MeshBasicMaterial({
      color: 0xffc04a, transparent: true, opacity: 0.25, depthWrite: false }), 0, 0.42);
    halo.castShadow = false;
    if (!lite) {
      const light = new THREE.PointLight(0xffb347, 5, 6);
      light.position.set(0, 0.45, 0);
      torch.add(light);
    }
    const circle = part(root, new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({
      color: 0xffc867, transparent: true, opacity: 0.22, depthWrite: false }), 0, 0.035);
    circle.rotation.x = -Math.PI / 2;
    circle.castShadow = false;
  }

  if (lite) {
    // ظل بسيط بدل الظلال الحقيقية
    const blob = part(root, new THREE.CircleGeometry(0.33, 20), new THREE.MeshBasicMaterial({
      color: 0x3d2814, transparent: true, opacity: 0.22, depthWrite: false }), 0, 0.04);
    blob.rotation.x = -Math.PI / 2;
  }

  const label = sprite(name, 1.1);
  label.position.y = 2.18;
  root.add(label);

  let phase = 0, waving = 0, bubble = null, bubbleTime = 0;

  return {
    root,
    wave() { waving = 2; },
    say(text) {
      if (bubble) root.remove(bubble);
      bubble = sprite(text, 0.9);
      bubble.position.y = 2.5;
      bubbleTime = 2.5;
      root.add(bubble);
    },
    // mode: idle | walk | sit
    update(dt, t, mode) {
      const k = 1 - Math.exp(-14 * dt);
      const to = (o, axis, value) => { o.rotation[axis] += (value - o.rotation[axis]) * k; };
      const walk = mode === 'walk', sit = mode === 'sit';
      phase += dt * 8;
      const swing = Math.sin(phase);
      legs.forEach(([hip, knee], i) => {
        const d = i ? -1 : 1;
        to(hip, 'x', sit ? -Math.PI / 2 : walk ? swing * d * 0.55 : 0);
        to(knee, 'x', sit ? Math.PI / 2 : walk ? Math.max(0, -Math.cos(phase) * d) * 0.9 : 0);
      });
      waving = Math.max(0, waving - dt);
      const waveArm = asmaa ? 0 : 1;
      arms.forEach(([shoulder, elbow], i) => {
        const torchArm = asmaa && i === 1;
        const wave = waving > 0 && i === waveArm;
        const d = i ? 1 : -1;
        to(shoulder, 'x', torchArm ? -0.5 : wave ? 0 : sit ? -0.45 : walk ? swing * d * 0.5 : 0);
        to(shoulder, 'z', wave ? (i ? -2.5 : 2.5) : (i ? -0.08 : 0.08));
        to(elbow, 'x', torchArm ? -1.2 : wave ? 0 : sit ? -0.7 : walk ? -0.35 : -0.1);
        to(elbow, 'z', wave ? Math.sin(t * 10) * 0.5 : 0);
      });
      body.position.y = sit ? -0.42 : walk ? Math.abs(Math.cos(phase)) * 0.03 : 0;
      torso.position.y = 0.92 + (mode === 'idle' ? Math.sin(t * 2) * 0.007 : 0);
      if (skirt) skirt.visible = !sit;
      if (bubble && (bubbleTime -= dt) <= 0) { root.remove(bubble); bubble = null; }
    }
  };
}
