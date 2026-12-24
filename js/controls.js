export function createControls(canvas, app, active) {
  const ui = document.createElement('div');
  ui.className = 'game';
  ui.innerHTML = '<div class="stick" aria-label="عصا الحركة"><i></i></div><button class="wave" aria-label="تلويح">👋</button><button class="act" hidden></button>';
  app.append(ui);
  const stick = ui.querySelector('.stick');
  const knob = stick.querySelector('i');
  const actButton = ui.querySelector('.act');
  const keys = new Set();
  const joy = { x: 0, y: 0 };
  let yaw = -0.8, stickId = null, dragId = null, lastX = 0;
  const api = { onAct() {}, onWave() {} };

  function moveStick(e) {
    const r = stick.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / 40;
    let y = (e.clientY - r.top - r.height / 2) / 40;
    const length = Math.max(1, Math.hypot(x, y));
    joy.x = x / length;
    joy.y = y / length;
    knob.style.transform = `translate(${joy.x * 36}px,${joy.y * 36}px)`;
  }
  function releaseStick() {
    stickId = null;
    joy.x = joy.y = 0;
    knob.style.transform = '';
  }
  stick.onpointerdown = (e) => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e); };
  stick.onpointermove = (e) => { if (e.pointerId === stickId) moveStick(e); };
  stick.onpointerup = stick.onpointercancel = releaseStick;

  canvas.addEventListener('pointerdown', (e) => {
    if (dragId !== null) return;
    dragId = e.pointerId;
    lastX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragId) return;
    yaw -= (e.clientX - lastX) * 0.007;
    lastX = e.clientX;
  });
  const endDrag = (e) => { if (e.pointerId === dragId) dragId = null; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  actButton.onclick = () => api.onAct();
  ui.querySelector('.wave').onclick = () => api.onWave();

  addEventListener('keydown', (e) => {
    if (!active()) return;
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    // E للتفاعل لو فيه عنصر قريب، وإلا للدوران
    if (!e.repeat && (e.code === 'Space' || (e.code === 'KeyE' && !actButton.hidden))) api.onAct();
    else keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); releaseStick(); });

  const axis = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);

  return Object.assign(api, {
    read(dt) {
      if (!active()) { keys.clear(); return { x: 0, y: 0, yaw }; }
      yaw += (axis('KeyQ') - axis('KeyE')) * dt * 2;
      let x = axis('KeyD', 'ArrowRight') - axis('KeyA', 'ArrowLeft') + joy.x;
      let y = axis('KeyW', 'ArrowUp') - axis('KeyS', 'ArrowDown') - joy.y;
      const length = Math.max(1, Math.hypot(x, y));
      return { x: x / length, y: y / length, yaw };
    },
    setAction(label) {
      actButton.hidden = !label;
      if (label && actButton.textContent !== label) actButton.textContent = label;
    },
    reset(angle = -0.8) { yaw = angle; keys.clear(); releaseStick(); }
  });
}
