// Geometry and material helpers. World scale: 1 unit = 100 mm.
import * as T from '../lib/three.module.min.js';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../lib/RoundedBoxGeometry.js';

export const V = (x, y, z) => new T.Vector3(x, y, z);
const UP = V(0, 1, 0);

/* ---------- textures drawn at load, no image files ---------- */

function noiseTexture(size, cells, contrast) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, size, size);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < cells; i++) {
    const r = 0.6 + rnd() * 2.2, x = rnd() * size, y = rnd() * size;
    const v = 128 + (rnd() - 0.5) * contrast;
    g.fillStyle = `rgba(${v},${v},${v},.55)`;
    // Draw wrapped copies so the tile has no seam.
    for (const dx of [0, size]) for (const dy of [0, size]) {
      g.beginPath();
      g.arc(x - dx, y - dy, r, 0, 7);
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(2.2, 2.2);
  t.anisotropy = 4;
  return t;
}

export function textTexture(lines, w = 1024, h = 256, color = '#e9e9ea') {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const l of lines) {
    g.font = l.font;
    g.letterSpacing = l.spacing || '0px';
    g.fillText(l.text, w / 2, h * l.y);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function beltTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 16;
  const g = c.getContext('2d');
  g.fillStyle = '#1b1b1d'; g.fillRect(0, 0, 64, 16);
  g.fillStyle = '#4a4a4e'; g.fillRect(6, 0, 22, 16);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

/* ---------- material library ---------- */

let grain, fine;
export function materialLibrary() {
  grain = noiseTexture(256, 5200, 190);
  fine = noiseTexture(256, 9000, 70);
  const S = (o) => new T.MeshStandardMaterial(o);
  const P = (o) => new T.MeshPhysicalMaterial(o);
  return {
    iron: S({ color: '#4b4c50', metalness: 0.55, roughness: 0.6, bumpMap: grain, bumpScale: 0.55 }),
    castAlu: S({ color: '#b4b6ba', metalness: 0.85, roughness: 0.44, bumpMap: fine, bumpScale: 0.45, side: T.DoubleSide }),
    cover: P({ color: '#c9cbd0', metalness: 0.75, roughness: 0.32, bumpMap: fine, bumpScale: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
    machined: S({ color: '#e3e5e9', metalness: 0.95, roughness: 0.26 }),
    steel: S({ color: '#b9bcc3', metalness: 1, roughness: 0.28 }),
    darkSteel: S({ color: '#6b6e75', metalness: 1, roughness: 0.36 }),
    bolt: S({ color: '#cfc9b4', metalness: 1, roughness: 0.3 }),
    plastic: P({ color: '#17181a', metalness: 0, roughness: 0.42, bumpMap: fine, bumpScale: 0.12, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    rubber: S({ color: '#1d1d1f', metalness: 0, roughness: 0.78 }),
    painted: P({ color: '#202124', metalness: 0.4, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    hotIron: S({ color: '#6a5a50', metalness: 0.6, roughness: 0.62, bumpMap: grain, bumpScale: 0.6, side: T.DoubleSide, emissive: '#ff4a08', emissiveIntensity: 0 }),
    stainless: S({ color: '#c8b89c', metalness: 1, roughness: 0.3 }),
    copper: S({ color: '#c47b4a', metalness: 1, roughness: 0.32 }),
    ceramic: S({ color: '#f4f3ee', metalness: 0, roughness: 0.25 }),
    gasket: S({ color: '#9aa0a8', metalness: 0.9, roughness: 0.35, side: T.DoubleSide }),
    bore: S({ color: '#a9adb4', metalness: 1, roughness: 0.24, side: T.DoubleSide }),
    blade: S({ color: '#e6e9ee', metalness: 0.6, roughness: 0.4, side: T.DoubleSide }),
    hotBlade: S({ color: '#8a7466', metalness: 0.9, roughness: 0.38, side: T.DoubleSide, emissive: '#ff5a10', emissiveIntensity: 0 }),
    yellow: S({ color: '#ffc400', metalness: 0, roughness: 0.45 }),
    filter: P({ color: '#f1f1ef', metalness: 0, roughness: 0.35, clearcoat: 0.7 }),
  };
}

/* ---------- a Part: static geometry merged per material, plus moving meshes ---------- */

export class Part {
  constructor(id, lib, away) {
    this.id = id;
    this.lib = lib;
    this.away = V(...away);
    this.group = new T.Group();
    this.group.name = id;
    this.buckets = new Map();
    this.mats = new Map();
    this.meshes = [];
    this.lines = [];
    this.lineMat = new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
    this.move = 0;    // 0 assembled, 1 fully exploded
    this.ghost = 0;   // 0 solid, 1 drawn as outline
    this.show = 1;    // 0 hidden
  }
  mat(name) {
    if (!this.mats.has(name)) this.mats.set(name, this.lib[name].clone());
    return this.mats.get(name);
  }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(1, 1, 1));
    return this.put(geo, mat, m);
  }
  put(geo, mat, matrix) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (matrix) g.applyMatrix4(matrix);
    if (!this.buckets.has(mat)) this.buckets.set(mat, []);
    this.buckets.get(mat).push(g);
    return this;
  }
  // Cylinder between two points.
  rod(a, b, r, mat, seg = 20, r2 = r) {
    const d = b.clone().sub(a), q = new T.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
    const m = new T.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(1, 1, 1));
    return this.put(new T.CylinderGeometry(r2, r, d.length(), seg), mat, m);
  }
  tube(points, r, mat, seg = 40, radial = 14) {
    const c = new T.CatmullRomCurve3(points, false, 'centripetal');
    return this.put(new T.TubeGeometry(c, seg, r, radial), mat);
  }
  // Hex bolt with a flange, head pointing along dir.
  bolt(p, dir = UP, s = 0.06, mat = 'bolt') {
    const d = dir.clone().normalize();
    this.rod(p, p.clone().addScaledVector(d, s * 0.35), s * 1.25, mat, 14);
    this.rod(p, p.clone().addScaledVector(d, s * 1.3), s * 0.9, mat, 6);
    return this;
  }
  moving(geo, mat, parent = this.group) {
    const g = prepare(geo.index ? geo.toNonIndexed() : geo);
    const m = new T.Mesh(g, this.mat(mat));
    this.register(m);
    parent.add(m);
    return m;
  }
  register(m) {
    m.castShadow = m.receiveShadow = true;
    m.userData.part = this.id;
    this.meshes.push(m);
  }
  build() {
    for (const [mat, list] of this.buckets) {
      const m = new T.Mesh(prepare(mergeGeometries(list)), this.mat(mat));
      this.register(m);
      this.group.add(m);
    }
    this.buckets.clear();
    return this;
  }
  // Outlines are only needed for the ghosted look, so they are made on first use.
  outline() {
    if (this.lines.length) return;
    for (const m of this.meshes) {
      const l = new T.LineSegments(new T.EdgesGeometry(m.geometry, 32), this.lineMat);
      l.raycast = () => {};
      m.add(l);
      this.lines.push(l);
    }
  }
  paint() {
    const solid = 1 - this.ghost;
    const alpha = this.show * (0.07 + 0.93 * solid * solid);
    const visible = this.show > 0.02;
    this.group.visible = visible;
    if (!visible) return;
    if (this.ghost > 0.02) this.outline();
    for (const m of this.mats.values()) {
      const tr = alpha < 0.995;
      if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
      m.opacity = alpha;
      m.depthWrite = alpha > 0.6;
    }
    for (const m of this.meshes) m.castShadow = alpha > 0.6;
    this.lineMat.opacity = this.show * this.ghost * 0.34;
    for (const l of this.lines) l.visible = this.lineMat.opacity > 0.01;
  }
}

// Box-projected UVs at world scale, so the casting grain is the same size everywhere.
function prepare(g) {
  if (g.userData.keepUv) return g;
  const p = g.attributes.position, n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ax >= ay && ax >= az) { uv[i * 2] = z; uv[i * 2 + 1] = y; }
    else if (ay >= az) { uv[i * 2] = x; uv[i * 2 + 1] = z; }
    else { uv[i * 2] = x; uv[i * 2 + 1] = y; }
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return g;
}

/* ---------- shapes ---------- */

export const box = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (r, h, seg = 40, r2 = r, open = false) => new T.CylinderGeometry(r2, r, h, seg, 1, open);
// Cylinder whose axis is z.
export const cylZ = (r, h, seg = 40, r2 = r, open = false) => cyl(r, h, seg, r2, open).rotateX(Math.PI / 2);
export const lathe = (pts, seg = 48) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg);
export const latheZ = (pts, seg = 48) => lathe(pts, seg).rotateX(Math.PI / 2);

export function poly(points, holes = []) {
  const s = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  for (const [x, y, r] of holes) {
    const h = new T.Path();
    h.absarc(x, y, r, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  return s;
}
// Extrude along z, centred on z = 0.
export function extrude(shape, depth, bevel = 0.03, curveSegments = 24) {
  const g = new T.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel,
    bevelOffset: -bevel, bevelSegments: 3, curveSegments,
  });
  return g.translate(0, 0, -(depth / 2 - bevel));
}

/* ---------- belts: tangent lines around an ordered list of pulleys ---------- */
// pulleys: [x, y, r, turn] in counter-clockwise order; turn -1 means the belt's back runs on it.
export function beltPath(pulleys) {
  const n = pulleys.length, tan = [];
  for (let i = 0; i < n; i++) {
    const [x1, y1, r1, s1] = pulleys[i], [x2, y2, r2, s2] = pulleys[(i + 1) % n];
    const dx = x2 - x1, dy = y2 - y1, D = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx) - Math.acos((s1 * r1 - s2 * r2) / D);
    tan.push({ leave: s1 > 0 ? a : a + Math.PI, arrive: s2 > 0 ? a : a + Math.PI });
  }
  const pts = [];
  for (let i = 0; i < n; i++) {
    const [x, y, r, s] = pulleys[i];
    const from = tan[(i + n - 1) % n].arrive;
    let sweep = (tan[i].leave - from) * s;
    sweep = ((sweep % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const steps = Math.max(2, Math.ceil(sweep / 0.09));
    for (let k = 0; k <= steps; k++) {
      const a = from + (s * sweep * k) / steps;
      pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
    }
  }
  return pts;
}
// Closed ribbon with thickness; u runs along the belt so a texture can travel.
export function beltGeometry(pts, width, thick, pitch) {
  const n = pts.length, pos = [], uv = [];
  let len = [0];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    len.push(len[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const teeth = Math.round(len[n] / pitch), k = teeth / len[n];
  const normal = (i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    return [dy / d, -dx / d];
  };
  const w = width / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, A = pts[i], B = pts[j], na = normal(i), nb = normal(j);
    const ua = len[i] * k, ub = len[i + 1] * k;
    const Ao = [A[0] + na[0] * thick, A[1] + na[1] * thick], Bo = [B[0] + nb[0] * thick, B[1] + nb[1] * thick];
    const quad = (p, q, r, s, us) => {
      for (const m of [0, 1, 2, 0, 2, 3]) { pos.push(...[p, q, r, s][m]); uv.push(...us[m]); }
    };
    const us = [[ua, 0], [ub, 0], [ub, 1], [ua, 1]];
    quad([...Ao, -w], [...Bo, -w], [...Bo, w], [...Ao, w], us);
    quad([...A, w], [...B, w], [...B, -w], [...A, -w], us);
    quad([...A, -w], [...B, -w], [...Bo, -w], [...Ao, -w], us);
    quad([...Ao, w], [...Bo, w], [...B, w], [...A, w], us);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  g.userData.keepUv = true;
  g.userData.perUnit = k;
  return g;
}

/* ---------- turbocharger shapes (axis = z) ---------- */

// Scroll housing. dir sets which way it winds; the inlet/outlet neck leaves at angle `at`.
export function volute(R, rMax, rMin, dir, at, neck, seg = 72, ring = 22) {
  const rows = [], sweep = Math.PI * 1.93;
  const push = (cx, cy, r, ux, uy) => {
    const row = [];
    for (let k = 0; k <= ring; k++) {
      const b = (k / ring) * Math.PI * 2, c = Math.cos(b), s = Math.sin(b);
      row.push([cx + ux * c * r, cy + uy * c * r, s * r]);
    }
    rows.push(row);
  };
  const cx0 = Math.cos(at), cy0 = Math.sin(at);
  const tx = dir * Math.sin(at), ty = -dir * Math.cos(at); // direction the neck points
  push(cx0 * (R + rMax) + tx * neck, cy0 * (R + rMax) + ty * neck, rMax, cx0, cy0);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, a = at + dir * t * sweep, r = rMax + (rMin - rMax) * t, c = R + r;
    push(Math.cos(a) * c, Math.sin(a) * c, r, Math.cos(a), Math.sin(a));
  }
  const pos = [], idx = [];
  for (const row of rows) for (const p of row) pos.push(...p);
  const w = ring + 1;
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < ring; k++) {
    const a = i * w + k, b = a + 1, c = a + w, d = c + 1;
    if (dir > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return g;
}

// Bladed wheel, eye facing +z.
export function wheel(blades, rEye, rTip, depth, twist) {
  const geos = [];
  const hub = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    hub.push([0.045 + (rTip - 0.045) * Math.pow(u, 2.6), depth * (1 - u)]);
  }
  geos.push(latheZ([[0, depth + 0.05], [0.045, depth + 0.04], ...hub, [0, 0]], 40).toNonIndexed());
  const nu = 10, nv = 3, pos = [];
  for (let b = 0; b < blades; b++) {
    const a0 = (b / blades) * Math.PI * 2, splitter = b % 2;
    const P = (i, j) => {
      const u = splitter ? 0.35 + (0.65 * i) / nu : i / nu, v = j / nv;
      const h = 0.045 + (rTip - 0.045) * Math.pow(u, 2.6);
      const t = rEye + (rTip - rEye) * Math.pow(u, 3);
      const r = h + (t - h) * v + (u > 0.98 ? 0 : 0);
      const zHub = depth * (1 - u), zTip = depth * (1 - u) + 0.075 * u;
      const a = a0 + twist * Math.pow(1 - u, 1.6) - 0.35 * u * u;
      return [Math.cos(a) * r, Math.sin(a) * r, zHub + (zTip - zHub) * v];
    };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const p = P(i, j), q = P(i + 1, j), r = P(i + 1, j + 1), s = P(i, j + 1);
      pos.push(...p, ...q, ...r, ...p, ...r, ...s);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.computeVertexNormals();
  geos.push(g);
  return mergeGeometries(geos);
}

// Coil spring along +y from 0 to 1 (scaled at runtime).
export function spring(r, wire, turns) {
  const pts = [];
  for (let i = 0; i <= turns * 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    pts.push(V(Math.cos(a) * r, i / (turns * 14), Math.sin(a) * r));
  }
  return new T.TubeGeometry(new T.CatmullRomCurve3(pts), turns * 14, wire, 6);
}
