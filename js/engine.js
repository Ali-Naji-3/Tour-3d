// The 2JZ-GTE, built from primitives. Front of the engine is +z, intake side +x, exhaust side -x.
// Bore, stroke, rod length, journals and valve angle are the real ones; castings are representative.
import * as T from '../lib/three.module.min.js';
import {
  V, Part, materialLibrary, textTexture, beltTexture, box, cyl, cylZ, lathe, latheZ, poly, extrude,
  beltPath, beltGeometry, volute, wheel, spring,
} from './kit.js';

const TAU = Math.PI * 2, rad = (d) => (d * Math.PI) / 180;
export const FIRING = [1, 5, 3, 6, 2, 4];
const PITCH = 0.94, THROW = 0.43, ROD = 1.42, CROWN = 0.345, DECK = 2.2;
const zc = (i) => (2.5 - i) * PITCH;                         // cylinder i = 0..5, front to rear
const fireAt = [1, 2, 3, 4, 5, 6].map((c) => FIRING.indexOf(c) * 120); // crank degrees of each power stroke
const TILT = rad(22.5);
const CAM = { x: 0.78, y: 3.5 };
const wrap = (d, m) => ((d % m) + m) % m;

// Valve lift 0..1 for a crank angle after firing TDC.
function lift(after, peak, duration = 236) {
  let x = wrap(after - peak + 360, 720) - 360;
  return Math.abs(x) < duration / 2 ? 0.5 + 0.5 * Math.cos((TAU * x) / duration) : 0;
}
const EX_PEAK = 250, IN_PEAK = 470;

export function buildEngine() {
  const lib = materialLibrary();
  const root = new T.Group();
  const parts = new Map();
  const spin = {};
  const part = (id, away) => {
    const p = new Part(id, lib, away);
    parts.set(id, p);
    root.add(p.group);
    return p;
  };

  /* ---------- block ---------- */
  {
    const p = part('block', [0, 0, 0]);
    const bores = [0, 1, 2, 3, 4, 5].map((i) => [zc(i), 0, 0.43]);
    // Deck plate, bores and coolant passages.
    const deck = poly([[-2.95, -0.78], [2.95, -0.78], [2.95, 0.78], [-2.95, 0.78]], bores);
    p.add(extrude(deck, 0.16, 0.015, 48).rotateX(Math.PI / 2).rotateY(Math.PI / 2), 'machined', 0, DECK - 0.08, 0);
    for (let i = 0; i < 6; i++) {
      p.add(cyl(0.432, 1.75, 56, 0.432, true), 'bore', 0, DECK - 0.875, zc(i));
      p.add(cyl(0.5, 1.6, 40, 0.5, true), 'iron', 0, DECK - 0.95, zc(i));
    }
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
      const z = Math.max(-2.8, Math.min(2.8, (3 - i) * PITCH));
      p.add(cyl(0.055, 0.03, 16), 'darkSteel', s * 0.62, DECK + 0.001, z);
    }
    // Side walls: the wall profile is extruded, so the crankcase stays hollow.
    const wall = (s) => poly([
      [0.62, DECK - 0.02], [0.8, DECK - 0.02], [0.8, 1.0], [0.86, 0.86], [1.08, 0.55], [1.14, 0.3], [1.14, -0.52],
      [0.98, -0.52], [0.98, 0.26], [0.92, 0.46], [0.66, 0.78],
    ].map(([x, y]) => [x * s, y]));
    p.add(extrude(wall(1), 5.88, 0.02), 'iron');
    p.add(extrude(wall(-1), 5.88, 0.02), 'iron');
    // End plates with the crank bore cut out.
    const end = poly([[-0.8, DECK - 0.02], [0.8, DECK - 0.02], [0.8, 1.0], [1.12, 0.55], [1.12, -0.52], [-1.12, -0.52], [-1.12, 0.55], [-0.8, 1.0]], [[0, 0, 0.335]]);
    for (const s of [-1, 1]) p.add(extrude(end, 0.14, 0.02), 'iron', 0, 0, s * 2.9);
    // Ribs, water jacket bulges and core plugs.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        p.add(cyl(0.47, 0.95, 32), 'iron', s * 0.42, 1.52, zc(i));
        p.add(cyl(0.135, 0.05, 28), 'darkSteel', s * 0.905, 1.55, zc(i), 0, 0, Math.PI / 2);
        p.add(cyl(0.1, 0.06, 28), 'darkSteel', s * 0.905, 1.55, zc(i), 0, 0, Math.PI / 2);
      }
      for (let i = 0; i < 7; i++) {
        const z = (3 - i) * PITCH;
        p.add(box(0.12, 1.15, 0.09, 0.03), 'iron', s * 0.86, 1.48, Math.max(-2.86, Math.min(2.86, z)));
        p.add(box(0.1, 0.72, 0.09, 0.03), 'iron', s * 1.17, -0.05, Math.max(-2.86, Math.min(2.86, z)));
      }
      p.add(box(0.13, 0.12, 5.86, 0.04), 'iron', s * 0.85, 2.08, 0);
      p.add(box(0.1, 0.09, 5.86, 0.03), 'iron', s * 0.85, 1.02, 0);
      p.add(box(0.2, 0.12, 5.9, 0.03), 'iron', s * 1.12, -0.5, 0);
      // Engine mount bracket.
      p.add(box(0.3, 0.6, 0.72, 0.06), 'painted', s * 1.27, 0.45, 0.35);
      p.add(cylZ(0.17, 0.62, 28), 'painted', s * 1.48, 0.42, 0.35);
      for (const y of [0.24, 0.66]) for (const z of [0.1, 0.6]) p.bolt(V(s * 1.42, y, z), V(s, 0, 0), 0.06);
    }
    // Main bearing webs and caps: seven of them.
    const web = poly([[-0.98, 0.5], [0.98, 0.5], [0.98, 0], [0.33, 0], [-0.33, 0], [-0.98, 0]], []);
    const cap = poly([[-0.62, 0], [0.62, 0], [0.58, -0.44], [-0.58, -0.44]], []);
    for (let i = 1; i < 6; i++) {
      const z = (3 - i) * PITCH;
      p.add(extrude(web, 0.19, 0.02), 'iron', 0, 0.32, z);
      p.add(extrude(cap, 0.2, 0.02), 'iron', 0, -0.3, z);
      for (const s of [-1, 1]) p.bolt(V(s * 0.47, -0.74, z), V(0, -1, 0), 0.07, 'darkSteel');
    }
    // Knock sensors and oil filter on the intake side.
    for (const z of [1.41, -1.41]) p.rod(V(0.86, 1.2, z), V(1.08, 1.2, z), 0.11, 'darkSteel', 6);
    p.add(box(0.3, 0.36, 0.42, 0.06), 'castAlu', 1.26, 0.55, -0.95);
    p.rod(V(1.38, 0.55, -0.95), V(2.1, 0.42, -0.95), 0.33, 'filter', 36);
    p.rod(V(2.1, 0.42, -0.95), V(2.15, 0.41, -0.95), 0.29, 'filter', 14);
    // Starter motor.
    p.add(cylZ(0.24, 0.95, 32), 'painted', 1.36, 0.1, -2.35);
    p.add(cylZ(0.12, 0.6, 24), 'darkSteel', 1.36, 0.42, -2.5);
    p.add(cylZ(0.2, 0.2, 24), 'castAlu', 1.36, 0.1, -2.9);
    // Dipstick.
    p.tube([V(1.22, -0.2, 0.95), V(1.5, 0.8, 1.05), V(1.62, 2.0, 1.1), V(1.5, 2.75, 1.15)], 0.022, 'steel', 40, 8);
    p.add(new T.TorusGeometry(0.075, 0.018, 8, 20), 'yellow', 1.48, 2.84, 1.15);
    p.build();
  }

  /* ---------- crankshaft and flywheel ---------- */
  const pin = fireAt.map((f) => -rad(f)); // crank throw phase, clockwise from straight up
  {
    const p = part('crank', [0, -2.75, 0]);
    const g = (spin.crank = new T.Group());
    const c = new Part('crank', lib, [0, 0, 0]);
    c.mats = p.mats;
    for (let i = 0; i < 7; i++) c.add(cylZ(0.31, 0.24, 40), 'machined', 0, 0, (3 - i) * PITCH);
    const cheek = new T.Shape();
    // Web: rounded nose at the pin, wide counterweight opposite.
    cheek.moveTo(-0.3, 0.42);
    cheek.absarc(0, 0.43, 0.31, Math.PI, 0, true);
    cheek.lineTo(0.4, 0.05);
    cheek.lineTo(0.66, -0.12);
    cheek.absarc(0, 0, 0.7, rad(-10), rad(-170), true);
    cheek.lineTo(-0.4, 0.05);
    cheek.lineTo(-0.3, 0.42);
    for (let i = 0; i < 6; i++) {
      const a = pin[i], z = zc(i);
      c.add(cylZ(0.26, 0.3, 40), 'machined', Math.sin(a) * THROW, Math.cos(a) * THROW, z);
      for (const s of [-1, 1]) c.add(extrude(cheek, 0.17, 0.025, 20), 'steel', 0, 0, z + s * 0.235, 0, 0, -a);
    }
    c.add(cylZ(0.2, 0.95, 32), 'machined', 0, 0, 3.35);
    c.add(cylZ(0.42, 0.14, 40), 'machined', 0, 0, -3.0);
    // Flywheel with ring gear.
    c.add(cylZ(1.32, 0.16, 90), 'darkSteel', 0, 0, -3.22);
    c.add(cylZ(1.12, 0.05, 80), 'machined', 0, 0, -3.32);
    c.add(cylZ(0.42, 0.08, 40), 'steel', 0, 0, -3.34);
    for (let i = 0; i < 116; i++) {
      const a = (i / 116) * TAU;
      c.add(new T.BoxGeometry(0.035, 0.07, 0.11), 'steel', Math.sin(a) * 1.345, Math.cos(a) * 1.345, -3.22, 0, 0, -a);
    }
    for (let i = 0; i < 8; i++) c.bolt(V(Math.sin((i / 8) * TAU) * 0.27, Math.cos((i / 8) * TAU) * 0.27, -3.38), V(0, 0, -1), 0.055);
    c.build();
    g.add(c.group);
    p.group.add(g);
    p.meshes.push(...c.meshes);
  }

  /* ---------- pistons and rods ---------- */
  const pistons = [], rods = [];
  {
    const p = part('pistons', [0, -2.75, 0]);
    const profile = [
      [0, 0.275], [0.2, 0.28], [0.29, 0.31], [0.34, CROWN], [0.422, CROWN], [0.422, 0.29], [0.4, 0.288], [0.4, 0.268], [0.422, 0.266],
      [0.422, 0.225], [0.4, 0.223], [0.4, 0.203], [0.422, 0.201], [0.422, 0.165], [0.398, 0.163], [0.398, 0.128], [0.422, 0.126],
      [0.418, -0.24], [0.375, -0.24], [0.375, 0.12], [0, 0.14],
    ];
    const body = lathe(profile.slice().reverse(), 56);
    const pinG = cyl(0.11, 0.74, 28).rotateX(Math.PI / 2);
    // Rod: I-beam with big and small ends, origin at the crank pin.
    const r = new Part('x', lib, [0, 0, 0]);
    const beam = poly([[-0.15, 0.24], [0.15, 0.24], [0.095, 1.28], [-0.095, 1.28]]);
    const slot = poly([[-0.085, 0.34], [0.085, 0.34], [0.045, 1.18], [-0.045, 1.18]]);
    r.add(extrude(beam, 0.09, 0.01), 'steel');
    for (const s of [-1, 1]) {
      r.add(extrude(poly([[-0.15, 0.24], [-0.09, 0.24], [-0.05, 1.28], [-0.095, 1.28]]), 0.08, 0.012), 'steel', 0, 0, s * 0.055);
      r.add(extrude(poly([[0.09, 0.24], [0.15, 0.24], [0.095, 1.28], [0.05, 1.28]]), 0.08, 0.012), 'steel', 0, 0, s * 0.055);
    }
    r.add(extrude(slot, 0.05, 0.005), 'darkSteel');
    const eye = new T.Shape(); eye.absarc(0, 0, 0.37, 0, TAU);
    const hole = new T.Path(); hole.absarc(0, 0, 0.262, 0, TAU, true); eye.holes.push(hole);
    r.add(extrude(eye, 0.22, 0.02, 40), 'steel');
    const small = new T.Shape(); small.absarc(0, 0, 0.175, 0, TAU);
    const sh = new T.Path(); sh.absarc(0, 0, 0.112, 0, TAU, true); small.holes.push(sh);
    r.add(extrude(small, 0.24, 0.02, 32), 'steel', 0, ROD, 0);
    for (const s of [-1, 1]) {
      r.add(box(0.13, 0.36, 0.2, 0.03), 'steel', s * 0.345, 0, 0);
      r.bolt(V(s * 0.35, -0.18, 0), V(0, -1, 0), 0.055, 'darkSteel');
    }
    r.build();
    for (let i = 0; i < 6; i++) {
      const g = new T.Group();
      g.position.z = zc(i);
      p.moving(body, 'machined', g);
      p.moving(pinG, 'steel', g);
      p.group.add(g);
      pistons.push(g);
      const rg = new T.Group();
      rg.position.z = zc(i);
      for (const m of r.meshes) p.moving(m.geometry, m.material === r.mats.get('steel') ? 'steel' : 'darkSteel', rg);
      p.group.add(rg);
      rods.push(rg);
    }
    p.build();
  }

  /* ---------- sump ---------- */
  {
    const p = part('pan', [0, -3.9, 0]);
    p.add(box(2.36, 0.12, 5.95, 0.04), 'castAlu', 0, -0.63, 0);
    p.add(extrude(poly([[-1.12, -0.66], [1.12, -0.66], [0.98, -1.12], [-0.98, -1.12]]), 5.8, 0.05), 'castAlu');
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
      p.add(box(0.07, 0.42, 0.06, 0.02), 'castAlu', s * 1.08, -0.88, -2.6 + i * 0.65, 0, 0, -s * 0.3);
      p.bolt(V(s * 1.13, -0.7, -2.6 + i * 0.65), V(0, -1, 0), 0.045);
    }
    p.add(box(1.98, 0.08, 3.0, 0.03), 'painted', 0, -1.14, -1.15);
    p.add(extrude(poly([[-0.94, -1.14], [0.94, -1.14], [0.8, -1.82], [-0.8, -1.82]]), 2.7, 0.12), 'painted', 0, 0, -1.2);
    p.add(box(1.3, 0.05, 2.0, 0.02), 'painted', 0, -1.83, -1.2);
    p.bolt(V(0.4, -1.84, -1.9), V(0, -1, 0), 0.09);
    p.build();
  }

  /* ---------- head gasket ---------- */
  {
    const p = part('gasket', [0, 0.45, 0]);
    const s = poly([[-2.94, -0.77], [2.94, -0.77], [2.94, 0.77], [-2.94, 0.77]], [0, 1, 2, 3, 4, 5].map((i) => [zc(i), 0, 0.436]));
    p.add(extrude(s, 0.02, 0, 48).rotateX(Math.PI / 2).rotateY(Math.PI / 2), 'gasket', 0, DECK + 0.01, 0);
    for (let i = 0; i < 6; i++) p.add(new T.TorusGeometry(0.445, 0.013, 8, 60).rotateX(Math.PI / 2), 'copper', 0, DECK + 0.015, zc(i));
    p.build();
  }

  /* ---------- cylinder head ---------- */
  {
    const p = part('head', [0, 0.95, 0]);
    const lower = poly([[-0.92, 2.23], [0.92, 2.23], [0.98, 2.5], [1.0, 2.95], [-1.0, 2.95], [-0.98, 2.5]]);
    p.add(extrude(lower, 5.88, 0.03), 'castAlu');
    for (const s of [-1, 1]) {
      p.add(extrude(poly([[s * 0.99, 2.93], [s * 1.2, 3.2], [s * 1.2, 3.54], [s * 1.08, 3.54], [s * 1.06, 3.25], [s * 0.86, 2.93]]), 5.88, 0.02), 'castAlu');
      p.add(box(0.13, 0.62, 5.8, 0.02), 'castAlu', s * 0.31, 3.24, 0);
      for (const z of [-2.88, 2.88]) p.add(box(0.98, 0.6, 0.12, 0.03), 'castAlu', s * 0.72, 3.22, z);
      for (let i = 0; i < 7; i++) {
        const z = (3 - i) * PITCH * 0.985;
        p.add(box(0.76, 0.32, 0.16, 0.03), 'castAlu', s * 0.72, 3.18, z);         // cam journal saddles
        p.add(box(0.07, 0.55, 0.1, 0.03), 'castAlu', s * 1.02, 2.72, z);          // outside ribs
        if (i < 6) p.bolt(V(s * 0.46, 2.95, z - 0.47), UPV, 0.08, 'darkSteel');    // head bolts
      }
      // Port bosses with studs.
      for (let i = 0; i < 6; i++) {
        p.add(box(0.16, 0.5, 0.66, 0.08), 'castAlu', s * 1.0, 2.7, zc(i));
        for (const q of [-1, 1]) p.rod(V(s * 1.05, 2.7 + q * 0.17, zc(i) + q * 0.26), V(s * 1.3, 2.7 + q * 0.17, zc(i) + q * 0.26), 0.028, 'bolt', 10);
      }
    }
    // Water outlet and rear lifting eye.
    p.rod(V(0.95, 2.55, 2.75), V(1.42, 2.62, 2.75), 0.17, 'castAlu', 28);
    p.tube([V(1.4, 2.62, 2.75), V(1.62, 2.68, 2.95), V(1.64, 2.72, 3.5), V(1.55, 2.78, 4.05)], 0.15, 'rubber', 40, 18);
    p.build();
  }
  /* ---------- valves, springs, buckets ---------- */
  const valves = [];
  {
    const p = part('valves', [0, 1.75, 0]);
    const LEN = 0.985;
    const stem = (rHead) => lathe([[0, 0], [rHead, 0], [rHead, 0.018], [rHead * 0.82, 0.05], [0.09, 0.11], [0.034, 0.2], [0.03, 0.3], [0.03, LEN], [0, LEN]], 36);
    const inG = stem(0.168), exG = stem(0.145);
    const bucket = lathe([[0, 0], [0.13, 0], [0.15, -0.012], [0.155, -0.03], [0.155, -0.22], [0.142, -0.22], [0.142, -0.03], [0, -0.03]].reverse(), 32);
    const coil = spring(0.105, 0.017, 5.5);
    for (let i = 0; i < 6; i++) for (const side of [1, -1]) for (const k of [-1, 1]) {
      const g = new T.Group();
      g.position.set(side * 0.2, 2.275, zc(i) + k * 0.185);
      g.rotation.z = -side * TILT;
      const v = new T.Group();
      p.moving(side > 0 ? inG : exG, side > 0 ? 'steel' : 'stainless', v);
      const b = p.moving(bucket, 'machined', v);
      b.position.y = LEN + 0.03;
      const s = p.moving(coil, 'darkSteel', g);
      s.position.y = 0.55;
      g.add(v);
      p.group.add(g);
      valves.push({ v, s, i, side });
    }
    p.build();
  }

  /* ---------- camshafts ---------- */
  {
    const p = part('cams', [0, 2.35, 0]);
    spin.cams = [];
    const profile = (() => {
      const pts = [];
      for (let k = 0; k < 90; k++) {
        const a = (k / 90) * TAU; // from the nose
        const d = Math.min(a, TAU - a);
        const h = d < rad(59) ? 0.5 + 0.5 * Math.cos((d / rad(59)) * Math.PI) : 0;
        const r = 0.17 + 0.084 * h;
        pts.push([Math.sin(a) * r, Math.cos(a) * r]);
      }
      return poly(pts);
    })();
    const lobe = extrude(profile, 0.15, 0.008);
    for (const side of [1, -1]) {
      const c = new Part('cams', lib, [0, 0, 0]);
      c.mats = p.mats;
      c.add(cylZ(0.12, 6.1, 32), 'darkSteel', 0, 0, 0.1);
      for (let i = 0; i < 7; i++) c.add(cylZ(0.145, 0.17, 32), 'machined', 0, 0, (3 - i) * PITCH * 0.985);
      for (let i = 0; i < 6; i++) {
        // At peak lift the nose points down the valve axis toward the bucket.
        const nose = Math.atan2(-side * Math.sin(TILT), -Math.cos(TILT)); // clockwise from up
        const a = nose - rad((fireAt[i] + (side > 0 ? IN_PEAK : EX_PEAK)) / 2);
        for (const k of [-1, 1]) c.add(lobe, 'machined', 0, 0, zc(i) + k * 0.185, 0, 0, -a);
      }
      c.build();
      c.group.position.set(side * CAM.x, CAM.y, 0);
      p.group.add(c.group);
      p.meshes.push(...c.meshes);
      spin.cams.push(c.group);
      // Bearing caps.
      for (let i = 0; i < 7; i++) {
        const z = (3 - i) * PITCH * 0.985;
        p.add(box(0.58, 0.13, 0.17, 0.05), 'castAlu', side * CAM.x, CAM.y + 0.19, z);
        for (const q of [-1, 1]) {
          p.add(box(0.14, 0.22, 0.17, 0.04), 'castAlu', side * CAM.x + q * 0.22, CAM.y + 0.09, z);
          p.bolt(V(side * CAM.x + q * 0.22, CAM.y + 0.25, z), UPV, 0.045);
        }
      }
    }
    p.build();
  }

  /* ---------- timing belt ---------- */
  let timingTex, timingPer;
  {
    const p = part('timing', [0, 0, 1.7]);
    const z = 3.2;
    const cog = (r, teeth, holes) => {
      const c = new Part('timing', lib, [0, 0, 0]);
      c.mats = p.mats;
      const s = new T.Shape();
      for (let k = 0; k <= teeth * 4; k++) {
        const a = (k / (teeth * 4)) * TAU, rr = r - (k % 4 < 2 ? 0 : 0.03);
        s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
      }
      for (let k = 0; k < holes; k++) {
        const h = new T.Path(), a = (k / holes) * TAU;
        h.absarc(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, r * 0.2, 0, TAU, true);
        s.holes.push(h);
      }
      c.add(extrude(s, 0.24, 0), 'steel');
      c.add(cylZ(r * 0.3, 0.3, 32), 'machined');
      if (holes) c.bolt(V(0, 0, 0.15), V(0, 0, 1), 0.1);
      c.build();
      p.group.add(c.group);
      p.meshes.push(...c.meshes);
      return c.group;
    };
    spin.crankCog = cog(0.3, 24, 0);
    spin.crankCog.position.set(0, 0, z);
    spin.camCogs = [1, -1].map((s) => {
      const g = cog(0.6, 48, 5);
      g.position.set(s * CAM.x, CAM.y, z);
      return g;
    });
    const pulleys = [[0, 0, 0.31, 1], [0.92, 1.35, 0.27, -1], [CAM.x, CAM.y, 0.61, 1], [-CAM.x, CAM.y, 0.61, 1], [-0.92, 1.35, 0.27, -1]];
    spin.idlers = [1, 4].map((k) => {
      const c = new Part('timing', lib, [0, 0, 0]);
      c.mats = p.mats;
      c.add(latheZ([[0, 0.14], [0.2, 0.14], [0.2, 0.11], [0.268, 0.11], [0.268, -0.11], [0.2, -0.11], [0, -0.11]].reverse(), 40), 'machined');
      c.bolt(V(0, 0, 0.13), V(0, 0, 1), 0.08);
      c.build();
      c.group.position.set(pulleys[k][0], pulleys[k][1], z);
      p.group.add(c.group);
      p.meshes.push(...c.meshes);
      return c.group;
    });
    const geo = beltGeometry(beltPath(pulleys), 0.2, 0.035, 0.08);
    timingPer = geo.userData.perUnit;
    timingTex = beltTexture();
    const mat = new T.MeshStandardMaterial({ map: timingTex, roughness: 0.75, side: T.DoubleSide });
    p.mats.set('belt', mat);
    const m = new T.Mesh(geo, mat);
    m.position.z = z;
    p.register(m);
    p.group.add(m);
    // Hydraulic tensioner.
    p.rod(V(-0.62, 0.62, z), V(-0.72, 1.05, z), 0.1, 'castAlu', 24);
    p.build();
  }

  /* ---------- cam covers ---------- */
  {
    const p = part('covers', [0, 3.1, 0]);
    for (const s of [1, -1]) {
      const sh = new T.Shape();
      const L = 0.34, R = 1.24;
      sh.moveTo(L, 3.56); sh.lineTo(R, 3.56); sh.lineTo(R, 3.72);
      sh.bezierCurveTo(R - 0.02, 4.0, 1.12, 4.13, 0.9, 4.15);
      sh.lineTo(0.66, 4.15);
      sh.bezierCurveTo(0.46, 4.13, 0.37, 4.05, L, 3.86);
      sh.lineTo(L, 3.56);
      const g = extrude(sh, 5.86, 0.06, 14);
      if (s < 0) g.rotateY(Math.PI);
      p.add(g, 'cover');
      p.add(box(1.0, 0.07, 5.96, 0.03), 'cover', s * 0.78, 3.59, 0);
      for (let k = 0; k < 4; k++) p.add(box(0.028, 0.06, 4.9, 0.013), 'cover', s * (0.66 + k * 0.09), 4.165, -0.15);
      for (let i = 0; i < 6; i++) p.bolt(V(s * 1.265, 3.62, 2.5 - i), UPV, 0.055);
    }
    // Oil filler cap and breather.
    p.add(cyl(0.2, 0.1, 36), 'painted', 0.79, 4.2, 2.35);
    p.add(cyl(0.17, 0.08, 10), 'painted', 0.79, 4.27, 2.35);
    p.add(box(0.05, 0.08, 0.3, 0.02), 'painted', 0.79, 4.33, 2.35);
    p.tube([V(-0.9, 4.13, -1.9), V(-0.9, 4.32, -2.0), V(-0.9, 4.36, -2.4), V(-0.9, 4.1, -3.05)], 0.05, 'rubber', 30, 12);
    p.build();
  }

  /* ---------- coils, plugs and the centre cover ---------- */
  const label = (p, lines, w, h, place, tw = 1024, th = 256, color) => {
    const mat = new T.MeshStandardMaterial({ map: textTexture(lines, tw, th, color), transparent: true, roughness: 0.4, metalness: 0.2 });
    const m = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    place(m);
    m.userData.part = p.id;
    m.renderOrder = 2;
    p.group.add(m);
    (p.labels ||= []).push(m);
  };
  {
    const p = part('coils', [0, 4.0, 0]);
    p.add(box(0.6, 0.34, 5.5, 0.09), 'plastic', 0, 3.86, -0.1);
    for (const s of [-1, 1]) p.add(box(0.035, 0.03, 5.1, 0.012), 'plastic', s * 0.23, 4.035, -0.1);
    for (const z of [2.42, 0.85, -0.95, -2.6]) p.bolt(V(0, 4.03, z), UPV, 0.05);
    label(p, [{ text: 'TWIN CAM 24 VALVE', font: '700 104px "Saira Condensed", sans-serif', y: 0.52, spacing: '10px' }], 1.5, 0.375,
      (m) => { m.position.set(0, 4.034, -0.05); m.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + Math.PI); });
    for (let i = 0; i < 6; i++) {
      const z = zc(i);
      p.add(box(0.26, 0.22, 0.42, 0.04), 'painted', 0, 3.58, z);
      p.add(cyl(0.085, 0.8, 24), 'rubber', 0, 3.1, z);
      p.add(cyl(0.052, 0.22, 20), 'ceramic', 0, 2.63, z);
      p.add(cyl(0.085, 0.09, 6), 'steel', 0, 2.5, z);
      p.add(cyl(0.056, 0.17, 20), 'steel', 0, 2.38, z);
      p.add(cyl(0.012, 0.05, 8), 'copper', 0, 2.28, z);
      p.add(box(0.014, 0.014, 0.075, 0.004), 'steel', 0, 2.242, z + 0.02);
    }
    p.build();
  }

  /* ---------- front covers ---------- */
  {
    const p = part('timingCover', [0, 0, 3.6]);
    const hull = (grow) => {
      const c = [[0.86 , CAM.y, 0.62 + grow], [-0.86, CAM.y, 0.62 + grow]];
      const s = new T.Shape();
      s.absarc(c[0][0], c[0][1], c[0][2], rad(-22), rad(90), false);
      s.absarc(c[1][0], c[1][1], c[1][2], rad(90), rad(202), false);
      s.lineTo(-1.14 - grow, 1.5);
      s.lineTo(-0.72 - grow, 0.2 - grow);
      s.lineTo(0.72 + grow, 0.2 - grow);
      s.lineTo(1.14 + grow, 1.5);
      s.closePath();
      return s;
    };
    p.add(extrude(hull(0.1), 0.42, 0.06, 30), 'plastic', 0, 0, 3.22);
    p.add(extrude(hull(-0.12), 0.07, 0.03, 30), 'plastic', 0, 0, 3.45);
    for (const s of [-1, 1]) {
      p.add(new T.TorusGeometry(0.4, 0.028, 10, 48), 'plastic', s * 0.86, CAM.y, 3.49);
      p.add(new T.TorusGeometry(0.28, 0.02, 10, 48), 'plastic', s * 0.86, CAM.y, 3.49);
      for (const [x, y] of [[1.42, 3.9], [1.22, 2.2], [0.95, 1.0]]) p.bolt(V(s * x, y, 3.42), V(0, 0, 1), 0.055);
    }
    for (let k = 0; k < 4; k++) p.add(box(1.5 - k * 0.12, 0.03, 0.03, 0.01), 'plastic', 0, 2.02 - k * 0.09, 3.49);
    label(p, [
      { text: '2JZ-GTE', font: 'italic 800 190px "Saira Condensed", sans-serif', y: 0.42, spacing: '4px' },
      { text: '3.0 LITRE  TWIN TURBO', font: '600 58px "Saira Condensed", sans-serif', y: 0.84, spacing: '8px' },
    ], 1.75, 0.6, (m) => m.position.set(0, 2.55, 3.492), 1024, 350);
    p.build();
  }

  /* ---------- accessory drive ---------- */
  let ribTex, ribPer;
  {
    const p = part('accessory', [0, 0, 5.2]);
    const z = 3.78;
    const pulleys = [[0, 0, 0.7, 1], [1.5, 0.62, 0.36, 1], [1.62, 1.72, 0.24, 1], [0.02, 1.52, 0.42, -1], [-1.42, 0.62, 0.4, 1]];
    spin.pulleys = pulleys.map(([x, y, r, s], i) => {
      const c = new Part('accessory', lib, [0, 0, 0]);
      c.mats = p.mats;
      const w = 0.14;
      const prof = [[0, 0.02], [r * 0.32, 0.02], [r * 0.36, -0.03], [r * 0.78, -0.03], [r * 0.82, w * 0.9], [r + 0.02, w * 0.9], [r + 0.02, w * 0.72]];
      for (let k = 0; k < 5; k++) prof.push([r - 0.03, w * (0.62 - k * 0.3)], [r - 0.005, w * (0.47 - k * 0.3)]);
      prof.push([r + 0.02, -w * 0.85], [r + 0.02, -w], [0, -w]);
      c.add(latheZ(prof.reverse(), 64), i ? 'darkSteel' : 'painted');
      const n = i === 0 ? 4 : 5;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU;
        c.add(cylZ(r * 0.1, 0.02, 20), i === 0 ? 'machined' : 'rubber', Math.cos(a) * r * 0.57, Math.sin(a) * r * 0.57, -0.02);
      }
      if (i === 0) c.add(new T.TorusGeometry(r * 0.83, 0.014, 8, 64), 'rubber', 0, 0, 0.1);
      c.bolt(V(0, 0, 0.02), V(0, 0, 1), i === 0 ? 0.17 : 0.1, 'bolt');
      c.build();
      c.group.position.set(x, y, z);
      p.group.add(c.group);
      p.meshes.push(...c.meshes);
      return { g: c.group, r, s };
    });
    const geo = beltGeometry(beltPath(pulleys), 0.2, 0.03, 0.09);
    ribPer = geo.userData.perUnit;
    ribTex = beltTexture();
    const mat = new T.MeshStandardMaterial({ map: ribTex, roughness: 0.7, side: T.DoubleSide });
    p.mats.set('belt', mat);
    const m = new T.Mesh(geo, mat);
    m.position.z = z;
    p.register(m);
    p.group.add(m);
    // Water pump nose.
    p.add(cylZ(0.2, 0.3, 32), 'castAlu', 0.02, 1.52, 3.56);
    // Alternator.
    p.add(latheZ([[0, -0.42], [0.34, -0.42], [0.42, -0.32], [0.42, 0.28], [0.34, 0.4], [0, 0.4]], 44), 'castAlu', 1.62, 1.72, 3.18);
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * TAU;
      p.add(box(0.03, 0.1, 0.5, 0.01), 'castAlu', 1.62 + Math.cos(a) * 0.425, 1.72 + Math.sin(a) * 0.425, 3.16, 0, 0, a + Math.PI / 2);
      p.add(box(0.05, 0.13, 0.02, 0.008), 'rubber', 1.62 + Math.cos(a) * 0.27, 1.72 + Math.sin(a) * 0.27, 3.585, 0, 0, a + Math.PI / 2);
    }
    // Power steering pump with reservoir neck.
    p.add(cylZ(0.34, 0.62, 40), 'castAlu', 1.5, 0.62, 3.26);
    p.add(cylZ(0.26, 0.2, 40), 'darkSteel', 1.5, 0.62, 2.88);
    p.rod(V(1.62, 0.86, 3.2), V(1.86, 1.12, 3.2), 0.07, 'steel', 18);
    // Air-conditioning compressor.
    p.add(latheZ([[0, -0.75], [0.33, -0.75], [0.4, -0.66], [0.4, 0.3], [0.44, 0.32], [0.44, 0.42], [0, 0.42]], 48), 'castAlu', -1.42, 0.62, 3.14);
    for (const q of [-0.5, -0.25, 0]) p.add(new T.TorusGeometry(0.405, 0.02, 8, 48), 'castAlu', -1.42, 0.62, 3.14 + q);
    p.build();
  }

  /* ---------- intake ---------- */
  {
    const p = part('intake', [2.7, 0.35, 0]);
    for (let i = 0; i < 6; i++) {
      const z = zc(i);
      p.tube([V(1.08, 2.7, z), V(1.35, 2.72, z), V(1.72, 2.86, z), V(1.98, 3.12, z), V(2.08, 3.42, z)], 0.175, 'castAlu', 36, 22);
      p.add(box(0.08, 0.52, 0.7, 0.05), 'castAlu', 1.14, 2.7, z);
      for (const q of [-1, 1]) p.bolt(V(1.18, 2.7 + q * 0.17, z + q * 0.26), V(1, 0, 0), 0.05);
      p.add(cyl(0.23, 0.12, 28, 0.19), 'castAlu', 2.08, 3.36, z);
    }
    // Surge tank.
    const tank = new T.Shape();
    tank.moveTo(1.72, 3.5);
    tank.bezierCurveTo(1.72, 3.3, 2.5, 3.3, 2.52, 3.55);
    tank.bezierCurveTo(2.54, 4.0, 2.34, 4.08, 2.1, 4.08);
    tank.bezierCurveTo(1.86, 4.08, 1.72, 3.9, 1.72, 3.5);
    p.add(extrude(tank, 5.3, 0.14, 24), 'castAlu', 0, 0, -0.1);
    for (let k = 0; k < 7; k++) p.add(box(0.5, 0.035, 0.04, 0.012), 'castAlu', 2.12, 4.085, 1.8 - k * 0.62);
    for (let k = 0; k < 3; k++) p.add(box(0.03, 0.045, 4.4, 0.012), 'castAlu', 1.96 + k * 0.16, 4.09, -0.1);
    // Throttle body with the butterfly showing.
    p.add(box(0.72, 0.72, 0.1, 0.06), 'machined', 2.12, 3.69, 2.6);
    p.add(latheZ([[0.27, -0.24], [0.35, -0.24], [0.35, 0.2], [0.33, 0.24], [0.27, 0.24], [0.27, -0.24]], 44), 'machined', 2.12, 3.69, 2.88);
    p.add(cylZ(0.265, 0.02, 40), 'copper', 2.12, 3.69, 2.92, 0.35, 0, 0);
    p.rod(V(1.72, 3.69, 2.9), V(2.55, 3.69, 2.9), 0.03, 'steel', 12);
    p.add(cyl(0.16, 0.05, 28).rotateZ(Math.PI / 2), 'darkSteel', 2.53, 3.69, 2.9);
    for (const x of [-1, 1]) for (const y of [-1, 1]) p.bolt(V(2.12 + x * 0.29, 3.69 + y * 0.29, 2.65), V(0, 0, 1), 0.045);
    // Stays down to the block.
    for (const z of [1.5, -1.6]) p.tube([V(2.2, 3.35, z), V(2.05, 2.4, z), V(1.25, 1.5, z)], 0.04, 'darkSteel', 24, 8);
    p.build();
  }

  /* ---------- fuel ---------- */
  {
    const p = part('fuel', [1.75, 1.7, 0]);
    p.add(cylZ(0.085, 5.3, 24), 'machined', 1.42, 3.42, 0);
    for (let i = 0; i < 6; i++) {
      const z = zc(i), a = V(1.4, 3.36, z), b = V(1.27, 2.84, z);
      p.rod(b, a, 0.065, 'plastic', 20);
      p.rod(a.clone().lerp(b, 0.05), a.clone().lerp(b, 0.24), 0.085, 'steel', 20);
      p.rod(a.clone().lerp(b, 0.72), a.clone().lerp(b, 1.0), 0.05, 'steel', 18, 0.04);
      p.add(box(0.2, 0.1, 0.12, 0.02), 'plastic', 1.5, 3.14, z);
      p.tube([V(1.58, 3.14, z), V(1.64, 3.2, z - 0.05), V(1.58, 3.5, z - 0.1)], 0.022, 'rubber', 14, 8);
      p.add(box(0.13, 0.14, 0.16, 0.03), 'machined', 1.42, 3.42, z);
    }
    p.add(cylZ(0.05, 5.2, 14), 'rubber', 1.58, 3.55, 0);
    p.add(cylZ(0.13, 0.24, 28), 'castAlu', 1.42, 3.42, -2.7);
    p.tube([V(1.42, 3.42, 2.62), V(1.44, 3.42, 2.8), V(1.5, 3.2, 2.86), V(1.6, 2.2, 2.6)], 0.035, 'steel', 26, 10);
    p.build();
  }

  /* ---------- exhaust manifold ---------- */
  const TX = -2.02, TY = 1.72, TZ = 1.2; // turbo axis; No.1 at +TZ, No.2 at -TZ
  {
    const p = part('manifold', [-1.5, 0.3, 0]);
    for (let i = 0; i < 6; i++) {
      const z = zc(i);
      p.add(box(0.09, 0.54, 0.74, 0.05), 'hotIron', -1.13, 2.7, z);
      p.tube([V(-1.1, 2.7, z), V(-1.32, 2.72, z), V(-1.52, 2.66, z * 0.985), V(-1.6, 2.56, z * 0.95)], 0.185, 'hotIron', 24, 20);
      for (const q of [-1, 1]) p.bolt(V(-1.18, 2.7 + q * 0.17, z + q * 0.26), V(-1, 0, 0), 0.05, 'darkSteel');
    }
    p.tube([V(-1.6, 2.56, 2.36), V(-1.62, 2.54, 1.2), V(-1.62, 2.54, 0), V(-1.62, 2.54, -1.2), V(-1.6, 2.56, -2.36)], 0.2, 'hotIron', 60, 22);
    for (const s of [1, -1]) {
      p.add(new T.SphereGeometry(0.2, 24, 16), 'hotIron', -1.6, 2.56, s * 2.36);
      p.add(cyl(0.18, 0.36, 28, 0.23), 'hotIron', -1.62, 2.36, s * 0.75);
      p.add(box(0.56, 0.09, 0.56, 0.04), 'hotIron', -1.62, 2.21, s * 0.75);
    }
    p.build();
  }

  /* ---------- turbochargers ---------- */
  spin.wheels = [];
  const turbo = (id, s, away) => {
    const p = part(id, away);
    const zT = s * (TZ - 0.45), zC = s * (TZ + 0.45);
    // Turbine housing: gas enters from the manifold flange above.
    p.put(volute(0.24, 0.17, 0.055, -1, 0, 0.42), 'hotIron', new T.Matrix4().makeTranslation(TX, TY, zT));
    const f = (g) => (s > 0 ? g : g.rotateY(Math.PI));
    p.add(f(latheZ([[0.2, -0.24], [0.27, -0.24], [0.28, -0.1], [0.36, 0.02], [0.3, 0.14], [0, 0.16]], 48)), 'hotIron', TX, TY, zT);
    p.add(box(0.5, 0.09, 0.5, 0.04), 'hotIron', TX + 0.41, TY + 0.43, zT);
    // Bearing housing with oil and coolant lines.
    p.add(f(latheZ([[0, -0.22], [0.3, -0.22], [0.3, -0.16], [0.17, -0.12], [0.16, 0.1], [0.31, 0.17], [0.31, 0.24], [0, 0.24]], 44)), 'castAlu', TX, TY, s * TZ);
    p.tube([V(TX, TY + 0.16, s * TZ), V(TX - 0.02, TY + 0.55, s * TZ), V(-1.7, 2.95, s * (TZ + 0.35)), V(-1.2, 3.05, s * (TZ + 0.5))], 0.028, 'steel', 40, 10);
    p.tube([V(TX, TY - 0.16, s * TZ), V(TX + 0.05, TY - 0.6, s * TZ), V(-1.6, 0.75, s * TZ), V(-1.12, 0.55, s * TZ)], 0.05, 'steel', 40, 12);
    // Compressor housing.
    p.put(volute(0.26, 0.165, 0.06, -1, Math.PI, 0.3), 'castAlu', new T.Matrix4().makeTranslation(TX, TY, zC));
    p.add(f(latheZ([[0, -0.17], [0.4, -0.17], [0.4, -0.1], [0.3, 0.06], [0.25, 0.14], [0.27, 0.44], [0.3, 0.46], [0.3, 0.52], [0.225, 0.52], [0.215, 0.12]], 52)), 'castAlu', TX, TY, zC);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.3;
      p.bolt(V(TX + Math.cos(a) * 0.36, TY + Math.sin(a) * 0.36, s * (TZ + 0.3)), V(0, 0, -s), 0.04);
    }
    // Rotating group.
    const g = new T.Group();
    g.position.set(TX, TY, 0);
    const c = p.moving(f(wheel(12, 0.2, 0.245, 0.2, 0.9)), 'blade', g);
    c.position.z = zC + s * 0.0;
    const t = p.moving(f(wheel(11, 0.18, 0.23, 0.18, -0.9)).rotateY(Math.PI), 'hotBlade', g);
    t.position.z = zT + s * 0.05;
    const nut = p.moving(cylZ(0.035, 1.3, 14), 'steel', g);
    nut.position.z = s * (TZ + 0.05);
    p.group.add(g);
    spin.wheels.push(g);
    // Actuator can with its rod.
    p.add(f(latheZ([[0, -0.13], [0.13, -0.13], [0.165, -0.1], [0.165, -0.015], [0.2, -0.015], [0.2, 0.015], [0.165, 0.015], [0.165, 0.09], [0.13, 0.12], [0, 0.12]], 40)), 'darkSteel', TX - 0.38, TY + 0.62, s * (TZ + 0.42));
    p.rod(V(TX - 0.38, TY + 0.62, s * (TZ + 0.34)), V(TX - 0.36, TY + 0.4, s * (TZ - 0.42)), 0.02, 'steel', 10);
    p.tube([V(TX - 0.38, TY + 0.62, s * (TZ + 0.5)), V(TX - 0.3, TY + 0.75, s * (TZ + 0.6)), V(TX - 0.45, TY + 0.35, s * (TZ + 0.68))], 0.022, 'rubber', 20, 8);
    p.build();
    return p;
  };
  turbo('turbo1', 1, [-3.0, 0, 0.7]);
  turbo('turbo2', -1, [-3.0, 0, -0.7]);

  /* ---------- charge pipes and downpipe ---------- */
  {
    const p = part('pipes', [-3.4, -1.7, 0]);
    const cx = TX - 0.425, z1 = TZ + 0.45;
    const run = [V(cx, 1.42, -z1), V(cx, 1.1, -z1), V(cx - 0.02, 0.86, -1.35), V(cx - 0.02, 0.82, 0), V(cx - 0.02, 0.82, 1.5), V(cx, 0.8, 3.1), V(cx, 0.8, 3.9)];
    p.tube(run, 0.17, 'machined', 90, 24);
    p.tube([V(cx, 1.42, z1), V(cx, 1.15, z1), V(cx, 0.88, z1 + 0.25), V(cx, 0.81, z1 + 0.6)], 0.17, 'machined', 30, 24);
    for (const z of [z1, -z1]) p.add(cyl(0.205, 0.26, 32), 'rubber', cx, 1.4, z);
    for (const z of [z1, -z1]) for (const y of [1.31, 1.49]) p.add(cyl(0.212, 0.035, 32), 'steel', cx, y, z);
    p.add(cylZ(0.205, 0.5, 32), 'rubber', cx, 0.8, 3.72);
    for (const z of [3.52, 3.92]) p.add(cylZ(0.214, 0.045, 32), 'steel', cx, 0.8, z);
    // Intake air control valve on the No.2 pipe.
    p.add(cylZ(0.24, 0.3, 36), 'castAlu', cx - 0.02, 0.82, 0.05);
    p.add(cyl(0.16, 0.12, 32), 'bolt', cx - 0.02, 1.22, 0.05);
    p.rod(V(cx - 0.02, 1.0, 0.05), V(cx - 0.02, 1.2, 0.05), 0.03, 'steel', 12);
    // Turbine outlets meet in the middle, then go down and back.
    p.add(cylZ(0.24, 1.02, 40), 'hotIron', TX, TY, 0);
    for (const s of [-1, 1]) p.add(cylZ(0.31, 0.08, 40), 'hotIron', TX, TY, s * 0.48);
    p.tube([V(TX, TY, 0), V(TX, 1.2, -0.02), V(-1.98, 0.45, -0.25), V(-1.85, -0.35, -0.95), V(-1.75, -0.75, -1.9), V(-1.7, -0.85, -3.2)], 0.235, 'stainless', 80, 28);
    p.add(cylZ(0.36, 0.08, 40), 'stainless', -1.7, -0.85, -3.2);
    p.build();
  }

  /* ---------- gas in the cylinders ---------- */
  const gas = [];
  {
    const g = new T.Group();
    root.add(g);
    for (let i = 0; i < 6; i++) {
      const m = new T.Mesh(cyl(0.415, 1, 40).translate(0, -0.5, 0), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0 }));
      m.position.set(0, DECK + 0.03, zc(i));
      m.raycast = () => {};
      g.add(m);
      gas.push(m);
    }
  }

  /* ---------- gas flow paths for the particles ---------- */
  const curve = (pts) => new T.CatmullRomCurve3(pts, false, 'centripetal');
  const swirl = (R, dir, at, z, n = 14, turns = 0.95) => {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = at + dir * t * turns * TAU, r = R * (1 - 0.62 * t);
      pts.push(V(TX + Math.cos(a) * r, TY + Math.sin(a) * r, z));
    }
    return pts;
  };
  const cx = TX - 0.425, flows = { ex1: [], ex2: [], in1: null, in2: null, runners: [] };
  for (let i = 0; i < 6; i++) for (const s of [1, -1]) {
    const z = zc(i), zT = s * (TZ - 0.45);
    const c = curve([
      V(-0.3, 2.35, z), V(-0.8, 2.66, z), V(-1.3, 2.72, z), V(-1.6, 2.56, z * 0.95), V(-1.62, 2.54, (z + zT) / 2), V(-1.62, 2.4, zT), V(-1.61, 2.0, zT),
      ...swirl(0.41, -1, 0, zT), V(TX, TY, s * 0.35), V(TX, TY - 0.15, 0), V(TX, 1.2, -0.02), V(-1.98, 0.45, -0.25), V(-1.85, -0.35, -0.95),
      V(-1.75, -0.75, -1.9), V(-1.7, -0.85, -3.2), V(-1.7, -0.88, -4.6),
    ]);
    flows[s > 0 ? 'ex1' : 'ex2'].push(c);
  }
  const comp = (s) => {
    const zC = s * (TZ + 0.45);
    return [V(TX + 0.1, TY + 0.15, zC + s * 2.2), V(TX, TY, zC + s * 1.0), V(TX, TY, zC + s * 0.2), ...swirl(0.42, -1, Math.PI, zC).reverse().map((v) => v), V(cx, 1.4, zC)];
  };
  flows.in1 = curve([...comp(1), V(cx, 1.0, TZ + 0.5), V(cx, 0.81, TZ + 1.1), V(cx, 0.8, 3.9), V(cx + 0.3, 0.7, 5.4)]);
  flows.in2 = curve([...comp(-1), V(cx, 1.05, -TZ - 0.4), V(cx - 0.02, 0.82, -1.0), V(cx - 0.02, 0.82, 1.5), V(cx, 0.8, 3.9), V(cx + 0.3, 0.7, 5.4)]);
  for (let i = 0; i < 6; i++) {
    const z = zc(i);
    flows.runners.push(curve([V(1.7, 3.3, 5.2), V(2.1, 3.69, 4.0), V(2.12, 3.69, 2.6), V(2.12, 3.72, (z + 2.6) / 2), V(2.1, 3.6, z), V(1.98, 3.12, z), V(1.72, 2.86, z), V(1.3, 2.7, z), V(0.8, 2.66, z), V(0.3, 2.35, z)]));
  }

  /* ---------- motion ---------- */
  const COLORS = { intake: new T.Color('#9fdcff'), squeeze: new T.Color('#ffffff'), burn: new T.Color('#ffd24a'), exhaust: new T.Color('#ff7a2e') };
  const tmp = new T.Color();
  let glow = 0;
  const strokes = new Array(6).fill(0);

  // deg: crank angle, 0..720. heat 0..1 lights the turbine side. gasAlpha shows the cylinder charge.
  function pose(deg, travel, heat, gasAlpha) {
    const th = rad(deg);
    spin.crank.rotation.z = -th;
    spin.crankCog.rotation.z = -th;
    for (const c of spin.cams) c.rotation.z = -th / 2;
    for (const c of spin.camCogs) c.rotation.z = -th / 2;
    for (const c of spin.idlers) c.rotation.z = th * (0.31 / 0.27);
    for (const q of spin.pulleys) q.g.rotation.z = -q.s * th * (0.7 / q.r);
    // Belts run clockwise with the crank; the path is built counter-clockwise.
    timingTex.offset.x = (th * 0.31 * timingPer) % 1;
    ribTex.offset.x = (th * 0.7 * ribPer) % 1;
    for (let i = 0; i < 6; i++) {
      const after = wrap(deg - fireAt[i], 720), a = rad(after);
      const px = Math.sin(a) * THROW, py = Math.cos(a) * THROW;
      const y = py + Math.sqrt(ROD * ROD - px * px);
      pistons[i].position.y = y;
      rods[i].position.x = px; rods[i].position.y = py;
      rods[i].rotation.z = Math.asin(px / ROD);
      strokes[i] = Math.floor(after / 180);
      const m = gas[i];
      m.visible = gasAlpha > 0.01;
      if (m.visible) {
        m.scale.y = Math.max(0.03, DECK + 0.03 - (y + CROWN));
        const k = (after % 180) / 180;
        let o = 0.35;
        if (strokes[i] === 0) { tmp.copy(COLORS.burn).lerp(COLORS.exhaust, k); o = 0.95 - 0.5 * k; }
        else if (strokes[i] === 1) { tmp.copy(COLORS.exhaust); o = 0.4 - 0.32 * k; }
        else if (strokes[i] === 2) { tmp.copy(COLORS.intake); o = 0.12 + 0.3 * k; }
        else { tmp.copy(COLORS.intake).lerp(COLORS.squeeze, k); o = 0.42 + 0.35 * k; }
        m.material.color.copy(tmp);
        m.material.opacity = o * gasAlpha;
      }
    }
    for (const q of valves) {
      const h = 0.083 * lift(wrap(deg - fireAt[q.i], 720), q.side > 0 ? IN_PEAK : EX_PEAK);
      q.v.position.y = -h;
      q.s.scale.y = 0.4 - h;
    }
    spin.wheels[0].rotation.z = -travel[0];
    spin.wheels[1].rotation.z = travel[1];
    if (Math.abs(glow - heat) > 0.002) {
      glow = heat;
      for (const p of parts.values()) for (const [n, m] of p.mats) {
        if (n === 'hotIron') m.emissiveIntensity = glow * 0.75;
        if (n === 'hotBlade') m.emissiveIntensity = glow * 1.4;
      }
    }
  }
  function paint() {
    for (const p of parts.values()) {
      p.paint();
      p.group.position.copy(p.away).multiplyScalar(p.move);
      if (p.labels) for (const l of p.labels) l.material.opacity = p.show * (1 - p.ghost);
    }
  }
  return { root, parts, pose, paint, flows, strokes };
}
const UPV = V(0, 1, 0);
