import * as THREE from 'three';

// الأجهزة اللمسية تأخذ النسخة الخفيفة
export const lite = matchMedia('(pointer: coarse)').matches;

function paint(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  draw(c.getContext('2d'), 256);
  return c;
}

function texture(canvas, repeat, isColor) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = lite ? 2 : 4;
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// نفس الرسمة تُستخدم لللون، ونسخة فاتحة منها للخشونة والبروز
function pbr(repeat, params, draw) {
  const base = paint(draw);
  if (lite && !params.metalness) return new THREE.MeshLambertMaterial({ map: texture(base, repeat, true) });
  const data = texture(paint((g, s) => {
    g.drawImage(base, 0, 0);
    g.fillStyle = 'rgba(255,255,255,.65)';
    g.fillRect(0, 0, s, s);
  }), repeat, false);
  return new THREE.MeshStandardMaterial({
    map: texture(base, repeat, true), roughnessMap: data, bumpMap: data, bumpScale: 0.4, ...params
  });
}

const fill = (g, color, x = 0, y = 0, w = 256, h = 256) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
const rnd = (n) => Math.random() * n;

function speckle(g, base, dot) {
  fill(g, base);
  for (let i = 0; i < 4000; i++) fill(g, dot, rnd(256), rnd(256), 2, 2);
}

export function createMaterials() {
  return {
    marble: pbr(6, { roughness: 0.35 }, (g) => {
      fill(g, '#f7efdd');
      for (let i = 0; i < 12; i++) {
        g.strokeStyle = i % 3 ? 'rgba(150,135,115,.22)' : 'rgba(190,148,50,.55)';
        g.lineWidth = rnd(2) + 0.5;
        g.beginPath();
        g.moveTo(rnd(256), 0);
        g.bezierCurveTo(rnd(256), 80, rnd(256), 170, rnd(256), 256);
        g.stroke();
      }
      g.strokeStyle = '#d9c38c';
      g.strokeRect(0, 0, 256, 256);
    }),
    parquet: pbr(3, { roughness: 0.5 }, (g) => {
      for (let y = 0; y < 256; y += 32) {
        fill(g, `hsl(28,48%,${32 + rnd(12)}%)`, 0, y, 256, 31);
        for (let i = 0; i < 14; i++) fill(g, 'rgba(60,30,10,.25)', rnd(256), y + rnd(30), 20 + rnd(60), 1);
        fill(g, '#4a2a14', rnd(256), y, 2, 32);
      }
    }),
    velvet: pbr(2, { roughness: 0.95 }, (g) => speckle(g, '#8c1f3c', 'rgba(255,190,190,.12)')),
    gold: pbr(1, { metalness: 0.9, roughness: 0.35 }, (g) => {
      fill(g, '#e6bd5a');
      for (let i = 0; i < 300; i++) fill(g, 'rgba(255,245,200,.25)', rnd(256), rnd(256), 40, 1);
    }),
    wall: pbr(5, { roughness: 0.9 }, (g) => {
      fill(g, '#f1e2bf');
      g.fillStyle = 'rgba(170,125,45,.28)';
      for (const [x, y] of [[64, 64], [192, 192], [192, 64], [64, 192]]) {
        for (let a = 0; a < 4; a++) {
          g.beginPath();
          g.ellipse(x + Math.cos(a * 1.57) * 16, y + Math.sin(a * 1.57) * 16, 16, 7, a * 1.57, 0, 7);
          g.fill();
        }
      }
    })
  };
}
