import * as T from '../lib/three.module.min.js';
import { buildEngine, FIRING } from './engine.js';
import { EngineSound } from './sound.js';
import { PARTS } from './data.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SLOW = 1 / 20;       // on-screen motion against real time
const IDLE = 800, REDLINE = 6800;

/* ---------- chapters: what each section does to the camera and the engine ---------- */
const deg = Math.PI / 180;
const INSIDE = ['crank', 'pistons', 'valves', 'cams', 'timing'];
const CHAPTERS = {
  hero: { at: [0, 1.15, 0.2], yaw: -40, pitch: 13, R: 4.15, rpm: IDLE },
  block: { at: [0, 0.75, 0], yaw: -48, pitch: 36, R: 3.55, rpm: IDLE, only: { block: 0, crank: 0, pistons: 0, pan: 0 } },
  rotating: { at: [0, 0.75, 0], yaw: -58, pitch: 9, R: 3.45, rpm: IDLE, gas: 1, only: { crank: 0, pistons: 0, block: 1 } },
  valvetrain: { at: [0, 2.45, 0.5], yaw: -34, pitch: 22, R: 3.2, rpm: IDLE, gas: 1, only: { cams: 0, valves: 0, timing: 0, pistons: 0, crank: 0, head: 1, block: 1 } },
  turbos: { at: [-1.0, 1.45, 0], yaw: -68, pitch: 14, R: 3.2, rpm: 2600, flow: 1, only: { turbo1: 0.25, turbo2: 0.25, manifold: 0.8, pipes: 0.8, block: 1, head: 1 } },
  intake: { at: [0.9, 2.6, 0.2], yaw: 46, pitch: 24, R: 3.35, rpm: 1800, flow: 2, gas: 1, only: { intake: 0.85, fuel: 0, coils: 0, valves: 0, cams: 0, pistons: 0, crank: 0, head: 1, block: 1 } },
  workshop: { at: [0, 1.15, 0.2], yaw: -38, pitch: 16, R: 4.2, rpm: IDLE, workshop: true },
};

const ui = { explode: 0, xray: false, pick: null, yaw: 0, pitch: 0, zoom: 1, on: !calm, held: false, sound: false, turboRpm: 2600 };
const sim = { rpm: calm ? 0 : IDLE, throttle: 0, boost: 0, deg: 40, w1: 0, w2: 0 };

async function start() {
  const font = Promise.all(['700 40px "Saira Condensed"', 'italic 800 40px "Saira Condensed"', '600 40px "Saira Condensed"'].map((f) => document.fonts.load(f)));
  await Promise.race([font, new Promise((r) => setTimeout(r, 2500))]);

  const canvas = $('view');
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.05;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFShadowMap;

  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.5, 120);
  scene.environment = studio(gl);
  scene.environmentIntensity = 0.95;
  const key = new T.DirectionalLight('#fff4ea', 2.6);
  key.position.set(-6, 11, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 9, bottom: -8, near: 1, far: 34 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 4;
  const rim = new T.DirectionalLight('#ff8f86', 2.2);
  rim.position.set(7, 4, -9);
  scene.add(key, rim);
  const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: 0.5, color: '#2a0004' }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.02;
  floor.receiveShadow = true;
  scene.add(floor);

  const engine = buildEngine();
  scene.add(engine.root);
  const flow = particles(engine.flows);
  scene.add(flow.points);

  /* ---------- layout ---------- */
  let W = 0, H = 0, wide = true;
  const size = () => {
    W = canvas.clientWidth; H = canvas.clientHeight;
    wide = W >= 900;
    gl.setSize(W, H, false);
    cam.aspect = W / H;
    dirty = true;
  };
  let dirty = true;
  const roSize = new ResizeObserver(size);
  roSize.observe(canvas);
  size();

  const panel = document.querySelector('.shop');
  const sections = [...document.querySelectorAll('[data-ch]')];
  let ch = 'hero', progress = 0, onStage = true;
  const readScroll = () => {
    const mid = innerHeight * (wide ? 0.5 : 0.62);
    let found = null;
    for (const s of sections) {
      const r = s.getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) { found = s.dataset.ch; progress = (mid - r.top) / r.height; }
    }
    const last = sections[sections.length - 1].getBoundingClientRect();
    onStage = last.bottom > 0;
    if (!found) { found = last.bottom <= mid ? 'workshop' : ch; progress = 1; }
    if (found !== ch) {
      ch = found;
      ui.yaw = ui.pitch = 0; ui.zoom = 1;
    }
    dirty = true;
  };
  addEventListener('scroll', readScroll, { passive: true });
  readScroll();

  /* ---------- drag to turn, tap to pick ---------- */
  let grab = null;
  canvas.addEventListener('pointerdown', (e) => { grab = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!grab) return;
    ui.yaw -= (e.clientX - grab.x) * 0.45;
    if (e.pointerType === 'mouse') ui.pitch = clamp(ui.pitch + (e.clientY - grab.y) * 0.3, -50, 70);
    grab.x = e.clientX; grab.y = e.clientY;
    dirty = true;
  });
  const drop = (e) => {
    if (grab && e.type === 'pointerup' && Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) < 6 && e.timeStamp - grab.t < 450 && ch === 'workshop') tap(e);
    grab = null;
  };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);
  const ray = new T.Raycaster();
  function tap(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam);
    const hit = ray.intersectObjects([...engine.parts.values()].filter((p) => p.show > 0.5 && p.ghost < 0.5).flatMap((p) => p.meshes), false)[0];
    pick(hit ? hit.object.userData.part : null);
  }

  /* ---------- workshop controls ---------- */
  const list = $('partlist'), info = $('partinfo');
  for (const [id, name] of PARTS) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = name; b.dataset.id = id;
    b.setAttribute('aria-pressed', 'false');
    b.onclick = () => pick(ui.pick === id ? null : id);
    list.append(b);
  }
  function pick(id) {
    ui.pick = id;
    const p = PARTS.find((x) => x[0] === id);
    for (const b of list.children) {
      const on = b.dataset.id === id;
      b.setAttribute('aria-pressed', on);
      if (on) list.scrollTo({ left: b.offsetLeft - list.clientWidth / 2 + b.offsetWidth / 2, behavior: calm ? 'auto' : 'smooth' });
    }
    info.querySelector('h3').textContent = p ? p[1] : 'Whole engine';
    info.querySelector('p').textContent = p ? p[2] : 'Pick a part from the list or tap it on the engine. Drag to turn the model.';
    dirty = true;
  }
  $('explode').oninput = (e) => { ui.explode = e.target.value / 100; dirty = true; };
  for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => {
    ui.xray = b.dataset.view === 'xray';
    for (const o of document.querySelectorAll('[data-view]')) o.setAttribute('aria-pressed', o === b);
    dirty = true;
  };
  $('closer').onclick = () => { ui.zoom = clamp(ui.zoom * 1.25, 0.6, 3.2); dirty = true; };
  $('further').onclick = () => { ui.zoom = clamp(ui.zoom / 1.25, 0.6, 3.2); dirty = true; };
  $('reset').onclick = () => {
    ui.yaw = ui.pitch = 0; ui.zoom = 1; ui.explode = 0; $('explode').value = 0;
    document.querySelector('[data-view=solid]').click();
    pick(null);
  };

  const sound = new EngineSound(), ignition = $('ignition'), rev = $('rev');
  ignition.onclick = () => {
    ui.sound = !ui.sound;
    if (ui.sound) { ui.on = true; sound.start(); sim.rpm = Math.max(sim.rpm, 250); } else { sound.set(false, sim.rpm, 0, 0); if (calm) ui.on = false; }
    ignition.textContent = ui.sound ? 'Stop engine' : 'Start engine';
    ignition.setAttribute('aria-pressed', ui.sound);
  };
  const hold = (v) => () => {
    if (ui.held && !v) sound.vent(sim.boost);
    if (v) ui.on = true;
    ui.held = v;
    rev.classList.toggle('down', v);
  };
  rev.addEventListener('pointerdown', (e) => { rev.setPointerCapture(e.pointerId); hold(true)(); });
  for (const n of ['pointerup', 'pointercancel', 'blur']) rev.addEventListener(n, hold(false));
  rev.addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); hold(true)(); } });
  rev.addEventListener('keyup', hold(false));
  rev.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- turbo speed slider ---------- */
  const STAGES = [
    [0, 'Turbo 1 alone', 'Every bit of exhaust goes through turbo 1, so it builds boost early. Turbo 2 is shut off on both sides.'],
    [3500, 'Turbo 2 warms up', 'A control valve lets some exhaust reach turbo 2. It gathers speed while its outlet stays closed, so the driver feels nothing yet.'],
    [4000, 'Both turbos', 'The outlet valve opens and turbo 2 joins in. Both compressors now feed the intercooler.'],
  ];
  const turboSet = () => {
    ui.turboRpm = +$('turborpm').value;
    if (calm) ui.on = true;
    const k = STAGES.findLastIndex((s) => ui.turboRpm >= s[0]);
    $('turbonow').textContent = `${ui.turboRpm.toLocaleString('en-US')} rpm`;
    $('stagename').textContent = STAGES[k][1];
    $('stagetext').textContent = STAGES[k][2];
    dirty = true;
  };
  $('turborpm').oninput = turboSet;

  /* ---------- live readouts ---------- */
  const STROKE = ['Power', 'Exhaust', 'Intake', 'Compress'];
  const strip = $('strokes');
  const cells = FIRING.map((c) => {
    const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span');
    b.textContent = c;
    li.append(b, s);
    strip.append(li);
    return { li, s, c: c - 1, was: -1 };
  });
  const needle = $('needle'), tach = $('tachnum'), arc = $('tachfill');
  let shown = -1;
  const readouts = () => {
    if (ch === 'rotating') for (const c of cells) {
      const s = engine.strokes[c.c];
      if (s !== c.was) { c.was = s; c.li.className = `s${s}`; c.s.textContent = STROKE[s]; }
    }
    const r = Math.round(sim.rpm / 10) * 10;
    if (ch === 'workshop' && r !== shown) {
      shown = r;
      tach.textContent = r.toLocaleString('en-US');
      needle.setAttribute('transform', `rotate(${lerp(-120, 120, clamp(sim.rpm / 8000, 0, 1))} 100 100)`);
      arc.style.strokeDashoffset = 100 - clamp(sim.rpm / 8000, 0, 1) * 100;
      $('firing').textContent = Math.round(r / 20);
      $('piston').textContent = ((2 * 0.086 * r) / 60).toFixed(1);
      $('camspeed').textContent = Math.round(r / 2).toLocaleString('en-US');
    }
  };

  /* ---------- frame ---------- */
  const eye = { x: 0, y: 1.15, z: 0.2, yaw: calm ? -40 : -95, pitch: 13, R: 3.75, gas: 0, flow: 0, floor: 1 };
  const goal = {};
  let last = performance.now(), clock = 0;
  const damp = (a, b, k, dt) => (calm ? b : lerp(a, b, 1 - Math.exp(-k * dt)));

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (document.hidden) return;
    const c = CHAPTERS[ch], shop = !!c.workshop;

    // Engine speed.
    sim.throttle = damp(sim.throttle, ui.held && shop ? 1 : 0, 12, dt);
    let want = !ui.on ? 0 : shop ? IDLE + sim.throttle * (REDLINE - IDLE) : ch === 'turbos' ? ui.turboRpm : c.rpm;
    if (shop && sim.throttle > 0.9 && sim.rpm > REDLINE - 60) want = REDLINE - 260 * Math.random(); // limiter
    sim.rpm = lerp(sim.rpm, want, 1 - Math.exp(-(ch === 'turbos' ? 6 : want > sim.rpm ? 1.9 : 2.6) * dt));
    const load = shop ? sim.throttle : ch === 'turbos' ? 0.8 : 0;
    sim.boost = lerp(sim.boost, load * clamp((sim.rpm - 1400) / 3200, 0, 1), 1 - Math.exp(-3 * dt));
    sound.set(ui.sound && onStage, sim.rpm, sim.throttle, sim.boost);
    if (!onStage) return;

    const moving = sim.rpm > 1 || !calm;
    if (!moving && !dirty) return;
    dirty = false;
    clock += dt;
    sim.deg = (sim.deg + sim.rpm * 6 * dt * SLOW) % (720 * 60);
    const second = clamp((sim.rpm - 3400) / 700, 0, 1);
    sim.w1 += dt * (2 + sim.rpm * 0.0035);
    sim.w2 += dt * (0.4 + second * sim.rpm * 0.0035);

    // Parts.
    const ex = shop ? ui.explode : 0;
    for (const p of engine.parts.values()) {
      let show = 1, ghost = 0, move = ex;
      if (c.only) {
        if (p.id in c.only) ghost = c.only[p.id]; else { show = 0; move = 0.45; }
      } else if (shop && ui.pick) ghost = p.id === ui.pick ? 0 : 1;
      else if (shop && ui.xray) ghost = INSIDE.includes(p.id) ? 0 : 1;
      p.move = damp(p.move, move, 4.5, dt);
      p.ghost = damp(p.ghost, ghost, 6, dt);
      p.show = damp(p.show, show, 6, dt);
      if (Math.abs(p.ghost - ghost) < 0.004) p.ghost = ghost;
      if (Math.abs(p.show - show) < 0.004) p.show = show;
    }
    const inside = c.gas || (shop && ui.xray && !ui.pick && ex < 0.05) ? 1 : 0;
    eye.gas = damp(eye.gas, inside, 5, dt);
    eye.flow = damp(eye.flow, c.flow ? 1 : 0, 5, dt);
    engine.pose(sim.deg % 720, [sim.w1, sim.w2], shop ? sim.boost : ch === 'turbos' ? 0.55 + sim.boost * 0.4 : 0.0, eye.gas);
    engine.paint();
    flow.step(dt, c.flow || flow.kind, eye.flow, second, sim.rpm);

    // Camera.
    const sway = calm || grab ? 0 : ch === 'hero' ? Math.sin(clock * 0.22) * 16 : Math.sin(clock * 0.25) * 3;
    goal.yaw = c.yaw + ui.yaw + sway + (shop ? 0 : (progress - 0.5) * 14);
    goal.pitch = clamp(c.pitch + ui.pitch, -25, 86);
    let [x, y, z] = c.at, R = c.R;
    if (shop) {
      y = lerp(y, 1.0, ex); z = lerp(z, 0.9, ex); R = lerp(R, 8.0, ex) / ui.zoom;
      const p = ui.pick && engine.parts.get(ui.pick);
      if (p && ui.zoom > 1.2) { const b = centre(p); x = b.x; y = b.y; z = b.z; }
    } else R /= ui.zoom;
    const k = grab ? 14 : 3.2;
    eye.yaw = damp(eye.yaw, goal.yaw, k, dt); eye.pitch = damp(eye.pitch, goal.pitch, k, dt);
    eye.x = damp(eye.x, x, 3.2, dt); eye.y = damp(eye.y, y, 3.2, dt); eye.z = damp(eye.z, z, 3.2, dt);
    eye.R = damp(eye.R, R, 3.2, dt);

    // Fit the engine in the area the text leaves free.
    const area = wide ? { x: W * 0.4, y: 0, w: W * 0.6, h: H } : { x: 0, y: 0, w: W, h: shop ? Math.max(180, H - panel.offsetHeight) : H * 0.5 };
    const fit = Math.min(area.h, area.w * 0.94) / H;
    const dist = eye.R / (Math.tan((cam.fov / 2) * deg) * fit);
    const a = eye.yaw * deg, b = eye.pitch * deg;
    cam.position.set(eye.x + Math.sin(a) * Math.cos(b) * dist, eye.y + Math.sin(b) * dist, eye.z + Math.cos(a) * Math.cos(b) * dist);
    cam.lookAt(eye.x, eye.y, eye.z);
    cam.near = Math.max(0.5, dist - 16); cam.far = dist + 24;
    cam.setViewOffset(W, H, W / 2 - (area.x + area.w / 2), H / 2 - (area.y + area.h / 2), W, H);

    eye.floor = damp(eye.floor, ch === 'hero' || (shop && ex < 0.02 && !ui.xray && !ui.pick) ? 1 : 0, 6, dt);
    floor.material.opacity = 0.5 * eye.floor;
    floor.visible = eye.floor > 0.02 && eye.pitch > 0;
    gl.render(scene, cam);
    readouts();
  }

  const boxes = new Map(), out = new T.Vector3();
  function centre(p) {
    if (!boxes.has(p.id)) {
      const keep = p.group.position.clone();
      p.group.position.set(0, 0, 0);
      p.group.updateMatrixWorld(true);
      boxes.set(p.id, new T.Box3().setFromObject(p.group).getCenter(new T.Vector3()));
      p.group.position.copy(keep);
    }
    return out.copy(boxes.get(p.id)).add(p.group.position);
  }

  turboSet();
  if (calm) ui.on = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('The 3D view stopped because the graphics driver reset. Reload the page to bring it back.'); });
  requestAnimationFrame((t) => { last = t; frame(t); document.body.classList.add('ready'); });
  // Prepare the outline geometry in small slices so the first see-through chapter does not stutter.
  const queue = [...engine.parts.values()], idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
  const slice = () => { const p = queue.shift(); if (p) { p.outline(); idle(slice); } };
  idle(slice);
  window.engineDebug = { ui, sim, engine, gl };
}

/* ---------- reflections: a red studio with softboxes ---------- */
function studio(gl) {
  const s = new T.Scene();
  const add = (w, h, x, y, z, color, power) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  s.add(new T.Mesh(new T.BoxGeometry(30, 18, 30), new T.MeshBasicMaterial({ color: '#4a1a1d', side: T.BackSide })));
  add(14, 7, 0, 8.6, 1, '#ffffff', 9);
  add(3, 12, -13, 2, 6, '#ffffff', 10);
  add(2, 12, 13, 2, 4, '#ffe9e2', 9);
  add(9, 1.2, 0, 3, 14, '#ffffff', 7);
  add(15, 7, -3, 1, 14.6, '#fff1ec', 1.5);
  add(5, 8, 10, 3, -12, '#ff6a60', 5);
  add(5, 8, -10, 3, -12, '#ffffff', 3);
  add(26, 26, 0, -8.8, 0, '#8d1019', 1);
  const pm = new T.PMREMGenerator(gl), t = pm.fromScene(s, 0.025).texture;
  pm.dispose();
  return t;
}

/* ---------- gas particles ---------- */
function particles(flows) {
  const N = 1100, STEPS = 140;
  const bake = (c) => {
    const a = new Float32Array((STEPS + 1) * 3);
    c.getSpacedPoints(STEPS).forEach((p, i) => a.set([p.x, p.y, p.z], i * 3));
    return a;
  };
  const path = { ex1: flows.ex1.map(bake), ex2: flows.ex2.map(bake), in1: bake(flows.in1), in2: bake(flows.in2), runners: flows.runners.map(bake) };
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 4), siz = new Float32Array(N);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('tint', new T.BufferAttribute(col, 4));
  g.setAttribute('size', new T.BufferAttribute(siz, 1));
  const mat = new T.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { px: { value: 1 } },
    vertexShader: `attribute vec4 tint; attribute float size; varying vec4 c; uniform float px;
      void main(){ c = tint; vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p; gl_PointSize = size * px / -p.z; }`,
    fragmentShader: `varying vec4 c;
      void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .1, d); if (a * c.a < .01) discard;
        gl_FragColor = vec4(mix(c.rgb, vec3(1.), smoothstep(.45, 0., d) * .75), a * c.a); }`,
  });
  const points = new T.Points(g, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  const hot = [new T.Color('#fff0a0'), new T.Color('#ffb020'), new T.Color('#ff8a3c')], cold = [new T.Color('#e8f8ff'), new T.Color('#8fd8ff')];
  const P = Array.from({ length: N }, () => ({ t: Math.random(), v: 0.8 + Math.random() * 0.4, kind: null, a: null, j: [0, 0, 0], ex: false }));
  const c = new T.Color(), self = { points, kind: 1 };
  const spawn = (p, i, kind, second) => {
    p.kind = kind;
    p.j = [0, 1, 2].map(() => (Math.random() - 0.5) * 0.17);
    if (kind === 2) { p.ex = false; p.a = path.runners[(Math.random() * 6) | 0]; return; }
    p.ex = i % 3 > 0;
    const two = Math.random() < second * 0.5;
    p.a = p.ex ? path[two ? 'ex2' : 'ex1'][(Math.random() * 6) | 0] : two ? path.in2 : path.in1;
  };
  self.step = (dt, kind, alpha, second, rpm) => {
    self.kind = kind;
    points.visible = alpha > 0.02;
    if (!points.visible) return;
    mat.uniforms.px.value = innerHeight * Math.min(devicePixelRatio, 2) * 2.1;
    const speed = calm && rpm < 1 ? 0 : 0.1 + rpm * 0.000045;
    for (let i = 0; i < N; i++) {
      const p = P[i];
      if (p.kind !== kind) { spawn(p, i, kind, second); p.t = Math.random(); }
      p.t += dt * speed * p.v * (kind === 2 ? 1.4 : 1);
      if (p.t >= 1) { p.t %= 1; spawn(p, i, kind, second); }
      const f = p.t * STEPS, k = Math.min(STEPS - 1, f | 0), u = f - k, a = p.a, o = k * 3;
      for (let q = 0; q < 3; q++) pos[i * 3 + q] = lerp(a[o + q], a[o + 3 + q], u) + p.j[q];
      if (p.ex) p.t < 0.5 ? c.lerpColors(hot[0], hot[1], p.t * 2) : c.lerpColors(hot[1], hot[2], p.t * 2 - 1);
      else c.lerpColors(cold[0], cold[1], p.t);
      const fade = Math.min(1, p.t * 12, (1 - p.t) * 8);
      col.set([c.r, c.g, c.b, fade * alpha * 0.85], i * 4);
      siz[i] = (p.ex ? 0.1 : 0.088) * (0.7 + p.v * 0.4);
    }
    for (const n of ['position', 'tint', 'size']) g.attributes[n].needsUpdate = true;
  };
  return self;
}

function fail(text) {
  document.body.classList.add('ready', 'flat');
  $('loading').textContent = text;
}
start().catch((e) => { console.error(e); fail('This browser could not start the 3D view. The full spec sheet is still below.'); });
