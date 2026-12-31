// People, sculpted in code. Each is a few merged meshes with coloured vertices, so a full bus stays cheap to draw.
// A person faces +z, stands on y = 0, and is posed by saying where the elbows, wrists, knees and feet are.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = new T.Color(), V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tint = (g, hex, k = 1) => { C.set(hex).multiplyScalar(k); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) C.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
let detail = 1; // passengers are seen from further away, so they are made of fewer triangles
const ball = (r, p, s = [1, 1, 1], q = 14) => { q = Math.max(5, Math.round(q * detail)); const g = new T.SphereGeometry(r, q, Math.round(q * .75)); g.scale(...s); g.translate(p.x, p.y, p.z); return g; };
// a limb from a to b, thicker at one end, with round joints
const limb = (a, b, r1, r2, q = 12) => { const Q = Math.max(5, Math.round(q * detail)), d = b.clone().sub(a), l = d.length(), g = new T.CylinderGeometry(r2, r1, l, Q, 1, true); g.translate(0, l / 2, 0); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate(a.x, a.y, a.z); return [g, ball(r1, a, undefined, q), ball(r2, b, undefined, q)]; };
// a body lofted through ellipses: [height, half width, half depth, forward]
const loft = (rings, q = 22) => { const pos = [], idx = []; rings.forEach(([y, w, d, f = 0], i) => { for (let k = 0; k < q; k++) { const a = k / q * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = .82; pos.push(Math.sign(c) * Math.abs(c) ** e * w, y, Math.sign(s) * Math.abs(s) ** e * d + f); if (i) { const p = (i - 1) * q, n = (k + 1) % q; idx.push(p + k, i * q + k, p + n, p + n, i * q + k, i * q + n); } } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };

const skinMat = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .55, sheen: .35, sheenRoughness: .5, sheenColor: new T.Color(0xffa070) }), clothMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), hairMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .97 }), wetMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .12 });
const mesh = (list, m) => { const o = new T.Mesh(mergeGeometries(list), m); return o; };

// ---- the head: a sphere pushed into a skull, a jaw, cheeks and eye sockets ----
const HW = .079, HH = .118, HD = .1, EY = .018, EX = .0315, EZ = .0815;
function skull(v, o, grow = 1) {
  let { x, y, z } = v; const front = Math.max(0, z), low = Math.max(0, -y);
  let w = HW * (1 - o.jaw * sm(.15, 1, low)) * (1 + .03 * sm(.0, .5, y)), h = HH * (1 + .05 * low), d = HD;
  let X = x * w, Y = y * h, Z = z * d; if (z > 0) Z *= .94; else Z *= 1.03;
  Z += front * (.012 * sm(.45, .95, low)); Y -= front * .006 * sm(.7, 1, low);                                    // chin
  const at = (px, py, r) => Math.exp(-(((Math.abs(X) - px) ** 2) + ((Y - py) ** 2)) / (r * r)) * front;
  Z -= .011 * at(EX, EY, .017); Z += .0055 * at(.02, EY + .021, .017); Z += .006 * at(.046, -.018, .02); Z -= .004 * at(.048, -.055, .02); Z += .005 * at(0, -.052, .024); // sockets, brow, cheekbones, hollows, mouth
  return v.set(X * grow, Y * grow, Z * grow);
}
const probe = new T.Vector3(); function on(o, X, Y, lift = 0) { let x = X / HW, y = Y / HH; for (let i = 0; i < 9; i++) { probe.set(x, y, Math.sqrt(Math.max(.02, 1 - x * x - y * y))); skull(probe, o); x += (X - probe.x) / HW * .9; y += (Y - probe.y) / HH * .9; } return V(X, Y, probe.z + lift); }
function makeHead(o, q) {
  const head = new T.Group(), skin = [], s = o.skin, v = new T.Vector3(), add = (g, k = 1, c = s) => skin.push(tint(g, c, k));
  const base = new T.SphereGeometry(1, q, Math.round(q * .8)), P = base.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); skull(v, o); P.setXYZ(i, v.x, v.y, v.z); } base.computeVertexNormals(); add(base);
  // nose: a bridge that grows out of the brow, a rounded tip and two wings; ears; lips
  { const top = on(o, 0, EY + .008, -.0045), tip = on(o, 0, -.0155, .009); limb(top, tip, .0062, .0088, 14).forEach(g => add(g)); add(ball(.0104, on(o, 0, -.0165, .0072), [1.12, .86, .95], 16)); for (const k of [-1, 1]) { add(ball(.0074, on(o, k * .0112, -.0192, .002), [1.05, .86, 1.15], 14)); add(ball(.0027, on(o, k * .0062, -.0242, .0085), [1.3, .6, 1], 8), .28); } }
  for (const k of [-1, 1]) { add(ball(.0205, V(k * .078, -.004, -.006), [.34, 1.32, .8])); add(ball(.012, V(k * .0838, -.002, -.001), [.34, 1.25, .7]), .72); }
  { const m = on(o, 0, -.049); add(ball(.0195, V(0, -.0462, m.z - .0035), [1.06, .2, .36], 18), .96, o.lip); add(ball(.0185, V(0, -.0535, m.z - .0035), [1, .27, .4], 18), 1.16, o.lip); add(ball(.0185, V(0, -.0497, m.z + .0005), [1, .045, .2], 16), .3); }
  limb(V(0, -.075, -.018), V(0, -.175, -.03), .046, .052, 16).forEach(g => add(g, .9));
  head.add(mesh(skin, skinMat));
  // eyes, and lids that turn on the same axis so they can close
  const eye = []; for (const k of [-1, 1]) { eye.push(tint(ball(.0128, V(k * EX, EY, EZ - .0035), undefined, 16), 0xece4d8), tint(ball(.0069, V(k * EX, EY, EZ + .0072), [1, 1, .36], 16), 0x3a1c0e), tint(ball(.0037, V(k * EX, EY, EZ + .0089), [1, 1, .3], 12), 0x050302), tint(ball(.0014, V(k * EX + .0022, EY + .0026, EZ + .0098), undefined, 7), 0xffffff)); } head.add(mesh(eye, wetMat));
  const lid = []; for (const k of [-1, 1]) { const g = new T.SphereGeometry(.0142, 14, 8, 0, 6.2832, 0, 1.5); g.translate(k * EX, 0, 0); lid.push(tint(g, s, .84)); const l = new T.TorusGeometry(.0142, .0011, 5, 16, Math.PI); l.rotateX(Math.PI / 2); l.translate(k * EX, .0008, 0); lid.push(tint(l, 0x0c0705)); } const lids = mesh(lid, skinMat); lids.position.set(0, EY, EZ - .0035); lids.rotation.x = -.42; head.add(lids);
  const low = []; for (const k of [-1, 1]) { const g = new T.SphereGeometry(.0139, 14, 6, 0, 6.2832, 2.25, .9); g.translate(k * EX, EY, EZ - .0035); low.push(tint(g, s, .9)); } head.add(mesh(low, skinMat));
  // hair, brows, beard
  const hair = [], H = (g, k = 1) => hair.push(tint(g, o.hairColor ?? 0x0d0908, k));
  for (const k of [-1, 1]) { const y = EY + .0215, a = on(o, k * .0155, y - .001, .0006), b = on(o, k * .034, y + .0035, .0006), c = on(o, k * .0495, y - .003, .0004); H(limb(a, b, .0021, .0025, 8)[0]); limb(b, c, .0025, .0009, 8).forEach(g => H(g)); }
  if (['short', 'low', 'braids'].includes(o.hair)) { const n = q + 26, g = new T.SphereGeometry(1, n, n - 6), p = g.attributes.position, thick = { short: .15, low: .035, braids: .06 }[o.hair];
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const x = Math.abs(v.x), y = v.y, z = v.z, line = z > .1 ? .6 - .1 * sm(.35, .75, x) - .42 * sm(.62, .86, x) : z > -.2 ? .1 - .3 * sm(.1, -.2, z) * 1 : -.38;       // where hair starts, going round the head
      const in_ = sm(line - .05, line + .06, y) * (1 - .9 * sm(.86, .98, x) * sm(.12, -.05, y) * sm(-.35, .2, z)), curl = o.hair === 'low' ? 0 : (Math.sin(v.x * 31 + v.y * 9) * Math.sin(y * 33 + 1) * Math.sin(z * 35 + 2)) * .022 + (o.hair === 'braids' ? Math.abs(Math.sin(Math.atan2(v.x, -z + .4) * 9)) * .03 : 0);
      skull(v, o, .975 + in_ * (.025 + thick * (.55 + .45 * sm(.2, 1, y)) + curl)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); H(g);
    if (o.hair === 'braids') for (let i = 0; i < 15; i++) { const a = -1.75 + i / 14 * 3.5, x = Math.sin(a) * .083, z = -Math.cos(a) * .088 - .008; H(limb(V(x, .01, z), V(x * 1.12, -.2 - Math.abs(Math.cos(i)) * .03, z * 1.02), .0085, .0055, 6)[0], .85 + (i % 3) * .2); } }
  if (o.beard) { for (const k of [-1, 1]) { const a = on(o, k * .0015, -.0368, .0006), b = on(o, k * .0135, -.0385, .0006), c = on(o, k * .0235, -.047, .0002); H(limb(a, b, .0021, .0024, 8)[0]); limb(b, c, .0024, .001, 8).forEach(g => H(g)); }
    for (let i = 0; i < 70; i++) { const a = i * 2.39996, r = Math.sqrt(i / 70), x = Math.cos(a) * r * .0235, y = -.0885 + Math.sin(a) * r * .0165; H(ball(.0048 * (1.15 - r * .45), on(o, x, y, .0012 * (1 - r)), undefined, 6)); } H(ball(.0034, on(o, 0, -.0655, .0004), [1.2, 1, .6], 8)); }
  head.add(mesh(hair, hairMat));
  const cloth = [];
  if (o.gele) { const cs = [o.gele, 0xd9a63a]; for (let i = 0; i < 6; i++) { const t = new T.TorusGeometry(.098 + i * .006, .021, 9, 26); t.scale(1, 1.12, 1); t.rotateX(Math.PI / 2 - .32 - i * .05); t.rotateZ((i % 2 ? .16 : -.16)); t.translate(0, .068 + i * .017, -.012 - i * .006); cloth.push(tint(t, cs[i % 3 === 2 ? 1 : 0], .85 + i * .05)); } cloth.push(tint(ball(.05, V(.05, .17, .02), [1.5, .9, .5], 12), o.gele, 1.1), tint(ball(.05, V(-.045, .185, -.01), [1.2, 1.1, .5], 12), o.gele, .95)); }
  if (o.fila) { const g = loft([[.045, .0835, .104, -.004], [.09, .083, .102, -.006], [.128, .072, .09, -.01], [.142, .045, .06, -.012], [.145, .001, .001, -.012]]); g.rotateZ(.1); cloth.push(tint(g, o.fila)); const b = loft([[.043, .0855, .106, -.004], [.058, .0855, .106, -.004]]); b.rotateZ(.1); cloth.push(tint(b, 0xd9a63a)); }
  if (o.phones) { const t = new T.TorusGeometry(.1, .006, 7, 22, Math.PI); t.translate(0, .02, -.004); cloth.push(tint(t, 0x16181c)); for (const k of [-1, 1]) cloth.push(tint(ball(.026, V(k * .094, .0, -.004), [.5, 1.2, 1], 12), 0xc7352b)); }
  if (o.glasses) for (const k of [-1, 1]) { const t = new T.TorusGeometry(.0185, .0017, 6, 22); t.scale(1.12, .92, 1); t.translate(k * .0325, EY - .001, .0965); cloth.push(tint(t, 0x111111)); cloth.push(tint(limb(V(k * .053, EY + .002, .095), V(k * .083, EY + .004, .0), .0014, .0014, 5)[0], 0x111111)); }
  if (o.glasses) cloth.push(tint(limb(V(-.012, EY + .003, .0975), V(.012, EY + .003, .0975), .0014, .0014, 5)[0], 0x111111));
  if (cloth.length) head.add(mesh(cloth, clothMat));
  head.scale.setScalar(o.headScale ?? 1.1); head.userData.lids = lids; return head;
}

function hand(wrist, dir, up, curl = .25) { const out = [], d = dir.clone().normalize(), side = new T.Vector3().crossVectors(d, up).normalize(), n = new T.Vector3().crossVectors(side, d).normalize(), palm = wrist.clone().addScaledVector(d, .045); const g = new T.SphereGeometry(1, 12, 9); g.scale(.036, .047, .017); g.applyMatrix4(new T.Matrix4().makeBasis(side, d, n)); g.translate(palm.x, palm.y, palm.z); out.push(g);
  for (let i = 0; i < 4; i++) { const a = palm.clone().addScaledVector(side, (i - 1.5) * .0172).addScaledVector(d, .034), l = [.05, .06, .057, .043][i], m = a.clone().addScaledVector(d, l * .55 * (1 - curl * .5)).addScaledVector(n, -l * curl * .5), e = m.clone().addScaledVector(d, l * .5 * (1 - curl)).addScaledVector(n, -l * curl * .8); out.push(...limb(a, m, .0088, .0082, 7), ...limb(m, e, .0082, .0068, 7)); }
  const t = palm.clone().addScaledVector(side, -.032).addScaledVector(d, -.012), k = t.clone().addScaledVector(side, -.02).addScaledVector(d, .034).addScaledVector(n, -.012); out.push(...limb(t, k, .0108, .0085, 7)); return out; }

/** pose: { hip, elbowL, wristL, elbowR, wristR, kneeL, footL, kneeR, footR } as [x, y, z]; L is the person's own left (+x) */
export function makePerson(o) {
  detail = o.detail ?? 1;
  const me = new T.Group(), body = new T.Group(); me.add(body); const b = { jaw: .3, lip: 0x7a3f38, build: 1, q: 26, ...o }, p = o.pose, hip = p.hip ?? .93, w = b.build, S = [], K = [];
  const v = a => V(...a), cl = (g, c, k = 1) => (Array.isArray(g) ? g : [g]).forEach(x => K.push(tint(x, c, k))), sk = g => g.forEach(x => S.push(tint(x, b.skin)));
  const chest = b.chest ?? 0;
  cl(loft([[hip - .1, .001, .001], [hip - .095, .07 * w, .075 * w], [hip - .05, .14 * w, .1 * w], [hip + .03, .142 * w, .106 * w], [hip + .06, .143 * w, .107 * w]]), b.trousers);
  cl(loft([[hip + .02, .147 * w, .112 * w], [hip + .12, .138 * w, .103 * w, .004], [hip + .24, .152 * w, .11 * w + chest * .6, .008 + chest * .4], [hip + .33, .171 * w, .113 * w + chest, .006 + chest * .5], [hip + .405, .192 * w, .1 * w, -.002], [hip + .45, .172 * w, .084 * w, -.008], [hip + .487, .096, .068, -.014], [hip + .503, .05, .05, -.016]], 26), b.shirt);
  { const c = new T.TorusGeometry(.054, .0095, 8, 24); c.rotateX(Math.PI / 2 + .18); c.translate(0, hip + .503, -.014); cl(c, b.collar ?? b.shirt, b.collar ? 1 : .78); }
  const shL = V(.183 * w, hip + .42, -.006), shR = V(-.183 * w, hip + .42, -.006), bare = !!b.shortSleeves;
  const arm = (sh, e, wr, up, wave) => { const el = v(e), wp = v(wr), d = wp.clone().sub(el); cl(limb(sh, el, .06 * w, .046 * w), b.shirt); const lower = { s: [], k: [] }; if (bare) { const mid = sh.clone().lerp(el, .62); sk(limb(mid, el, .043 * w, .037 * w)); lower.s.push(...limb(el, wp, .037 * w, .026)); } else { lower.k.push(...limb(el, wp, .046 * w, .034)); const c = new T.CylinderGeometry(.034, .035, .03, 14); c.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); const cp = wp.clone().addScaledVector(d.clone().normalize(), -.008); c.translate(cp.x, cp.y, cp.z); lower.k.push(c); } lower.s.push(...limb(wp.clone().addScaledVector(d.clone().normalize(), -.02), wp.clone().addScaledVector(d.clone().normalize(), .02), .024, .025), ...hand(wp, d, up, wave ? .08 : b.grip ?? .5));
    if (!wave) { lower.k.forEach(g => K.push(tint(g, b.shirt))); lower.s.forEach(g => S.push(tint(g, b.skin))); return; }
    const piv = new T.Group(); piv.position.copy(el); const back = g => g.translate(-el.x, -el.y, -el.z); if (lower.k.length) piv.add(mesh(lower.k.map(g => tint(back(g), b.shirt)), clothMat)); piv.add(mesh(lower.s.map(g => tint(back(g), b.skin)), skinMat)); body.add(piv); me.userData.wave = piv; };
  arm(shL, p.elbowL, p.wristL, v(p.upL ?? [0, 0, 1]), o.wave === 'L'); arm(shR, p.elbowR, p.wristR, v(p.upR ?? [0, 0, 1]), o.wave === 'R');
  for (const [k, n, f] of [[1, p.kneeL, p.footL], [-1, p.kneeR, p.footR]]) { if (!n) continue; const kn = v(n), ft = v(f); cl(limb(V(k * .078 * w, hip - .01, 0), kn, .083 * w, .058 * w), b.trousers); cl(limb(kn, ft, .057 * w, .044), b.trousers); const s = new T.SphereGeometry(1, 14, 10); s.scale(.046, .04, .115); s.translate(ft.x, ft.y - .052, ft.z + .042); cl(s, b.shoes ?? 0x191512); const sole = new T.CylinderGeometry(1, 1, .018, 18); sole.scale(.049, 1, .12); sole.translate(ft.x, ft.y - .084, ft.z + .042); cl(sole, 0xe7e2d5); }
  if (S.length) body.add(mesh(S, skinMat)); body.add(mesh(K, clothMat)); if (b.extra) body.add(mesh(b.extra(hip).map(([g, c]) => tint(g, c)), clothMat));
  const head = makeHead(b, b.q); head.position.set(0, hip + .665, -.006); body.add(head);
  Object.assign(me.userData, { head, body, seed: b.seed ?? 0, look: b.look ?? [0, 0], lively: b.lively ?? 1 }); return me;
}

const noise = (t, s) => Math.sin(t * .37 + s * 5.1) * .5 + Math.sin(t * .83 + s * 2.3) * .3 + Math.sin(t * 1.61 + s * 7.7) * .2;
/** Breathing, blinking, looking around, swaying with the road, waving. */
export function live(p, t, sway = 0, still = false) {
  const u = p.userData, s = u.seed; if (still) return; const hold = x => Math.sign(x) * Math.min(1, Math.abs(x) * 1.9) ** 2;       // glance, then rest
  u.head.rotation.y = u.look[0] + hold(noise(t * u.lively, s)) * .55; u.head.rotation.x = u.look[1] + noise(t * .8, s + 3) * .1; u.head.rotation.z = noise(t * .5, s + 9) * .07 - sway * .5;
  const c = (t * .31 + s * 1.7) % 1.25, blink = c < .045 ? Math.sin(c / .045 * Math.PI) : 0; u.head.userData.lids.rotation.x = -.42 + blink * 1.45;
  u.body.scale.set(1 + Math.sin(t * 1.5 + s) * .004, 1, 1 + Math.sin(t * 1.5 + s) * .012); u.body.rotation.z = sway + noise(t * .6, s + 1) * .018;
  if (u.wave) { const g = Math.max(0, Math.sin(t * .55 + s)), k = u.always ? 1 : g > .35 ? 1 : g / .35; u.wave.rotation.z = Math.sin(t * 5.2 + s) * .34 * k; u.wave.rotation.x = Math.sin(t * 2.1 + s) * .06; }
}
export { V, limb, ball, loft, tint };
