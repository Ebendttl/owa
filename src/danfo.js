// The bus, built from code after the vans that work Lagos roads: upright nose, raked screen, two black
// stripes, engine vents, a sliding side door on its rail, a roof rack with loads, and a conductor.
import * as T from 'three';
import { makePerson } from './people.js';
import { photoPerson } from './photo-people.js';
import { CONDUCTOR, DRIVER, PASSENGERS } from './crew.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const YELLOW = 0xffb612, INK = 0x14110a;

function label(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function makeDanfo() {
  const bus = new T.Group();
  const paint = new T.MeshPhysicalMaterial({ color: YELLOW, roughness: .42, metalness: .05, clearcoat: .6, clearcoatRoughness: .3 });
  // The shell is one smooth skin. Its windows, screens and doorway are cut out as it is drawn, so you see in, and through.
  paint.side = T.DoubleSide; paint.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vAt;
float hole(vec2 p, vec2 a, vec2 b, float r){ vec2 c=(a+b)*.5, h=(b-a)*.5-r, q=abs(p-c)-h; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
bool open(vec3 p){ if(abs(p.x)>.86){ vec2 s=p.zy; if(hole(s,vec2(-1.42,1.36),vec2(-.32,1.93),.06)<0.) return true;
  float k=clamp((s.y-1.36)/.57,0.,1.); if(s.x>1.02&&s.y>1.36&&s.y<1.93&&s.x<1.98-.36*k) return true;
  if(p.x<0.){ if(hole(s,vec2(-.27,.5),vec2(.9,1.97),.07)<0.) return true; } else if(hole(s,vec2(-.18,1.36),vec2(.88,1.93),.06)<0.) return true; }
  if(p.z>1.72&&p.y>1.33&&p.y<1.95&&abs(p.x)<.77) return true; if(p.z<-2.1&&p.y>1.39&&p.y<1.85&&abs(p.x)<.7) return true; return false; }`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(open(vAt)) discard;').replace('#include <color_fragment>', '#include <color_fragment>\nif(!gl_FrontFacing) diffuseColor.rgb = vec3(.33,.29,.2);'); };
  const black = new T.MeshStandardMaterial({ color: INK, roughness: .55 });
  const rubber = new T.MeshStandardMaterial({ color: 0x0c0b09, roughness: .95 });
  const steel = new T.MeshStandardMaterial({ color: 0xb9b4a6, roughness: .35, metalness: .7 });
  const glass = new T.MeshStandardMaterial({ color: 0xa9cdd4, roughness: .12, metalness: .1, transparent: true, opacity: .2, depthWrite: false, emissive: 0xffa23a, emissiveIntensity: 0, side: T.DoubleSide });
  const L = 4.7, W = 1.86;

  // side profile, nose at +z (forward), drawn in (z, y): an upright nose, a raked screen and a long flat roof
  const F = L / 2, p = new T.Shape();
  p.moveTo(-F, .44); p.lineTo(F - .06, .44); p.quadraticCurveTo(F + .02, .46, F + .02, .6);
  p.lineTo(F, 1.08); p.quadraticCurveTo(F - .01, 1.2, F - .07, 1.27);
  p.lineTo(F - .56, 1.98); p.quadraticCurveTo(F - .66, 2.1, F - .88, 2.12);
  p.quadraticCurveTo(0, 2.19, -F + .36, 2.12); p.quadraticCurveTo(-F + .14, 2.1, -F + .1, 1.94);
  p.lineTo(-F + .01, 1.22); p.closePath();
  const shell = new T.ExtrudeGeometry(p, { depth: W - .2, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 6, curveSegments: 12 });
  shell.translate(0, 0, -(W - .2) / 2); shell.rotateY(-Math.PI / 2);
  bus.add(new T.Mesh(shell, paint));

  const box = (w, h, d, m, x, y, z, r = .03) => { const o = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); o.position.set(x, y, z); bus.add(o); return o; };
  const seam = new T.MeshStandardMaterial({ color: 0x7c5405, roughness: .9 }), hubcap = new T.MeshStandardMaterial({ color: 0x8f8b80, roughness: .42, metalness: .65 }), amber = new T.MeshStandardMaterial({ color: 0xff7a14, roughness: .4, emissive: 0xff5a00, emissiveIntensity: .25 });
  // a window outline; the front one follows the rake of the screen
  const outline = (z0, z1, rake, grow, S = T.Shape, y0 = 1.36, y1 = 1.93) => { const s = new S(), r = .06; y0 -= grow; y1 += grow; z0 -= grow; z1 += grow; s.moveTo(z0 + r, y0); s.lineTo(z1 - r, y0); s.quadraticCurveTo(z1, y0, z1 - .02, y0 + r); s.lineTo(z1 - rake + .02, y1 - r); s.quadraticCurveTo(z1 - rake, y1, z1 - rake - r, y1); s.lineTo(z0 + r, y1); s.quadraticCurveTo(z0, y1, z0, y1 - r); s.lineTo(z0, y0 + r); s.quadraticCurveTo(z0, y0, z0 + r, y0); return s; };
  const plate2 = (s, depth, m, x) => { const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2); g.rotateY(-Math.PI / 2); const o = new T.Mesh(g, m); o.position.x = x; bus.add(o); return o; };
  const seal = (z0, z1, rake, x, grow = .035, y0, y1) => { const s = outline(z0, z1, rake, grow, T.Shape, y0, y1); s.holes.push(outline(z0, z1, rake, -.012, T.Path, y0, y1)); plate2(s, .05, rubber, x); };

  for (const s of [-1, 1]) {
    const x = s * (W / 2 + .004);
    for (const [y, h] of [[1.2, .115], [.84, .085]]) if (s > 0) box(.02, h, L - .13, black, x, y, -.01, .008); else { box(.02, h, 1.98, black, x, y, -1.29, .008); box(.02, h, 1.36, black, x, y, 1.61, .008); } // the two danfo stripes, broken by the doorway
    const curb = s < 0;                                          // the side people get on
    [[1.02, 1.98, .36], ...(curb ? [] : [[-.18, .88, 0]]), [-1.42, -.32, 0]].forEach(([a, b, k]) => { seal(a, b, k, x - s * .012); if (!k) { plate2(outline(a, (a + b) / 2 + .02, 0, -.01), .01, glass, x - s * .02); box(.02, .57, .022, rubber, x - s * .018, 1.645, (a + b) / 2 + .02, .005); } });
    box(.022, .56, .02, rubber, x + s * .008, 1.645, 1.3, .006); // quarter light in the front door
    for (let i = 0; i < 8; i++) box(.02, .024, .3, black, x, 1.4 + i * .064, -1.76 + i * .008, .006); // engine vents behind the last window
    for (const z of curb ? [1.98 - .06] : [.94, -.25, 1.98 - .06]) box(.012, z > 1.5 ? .66 : 1.36, .014, seam, x - s * .001, z > 1.5 ? .86 : 1.24, z, .004); // door gaps
    box(.03, .03, 1.5, seam, x, 1.29, -1.05, .01);               // the rail the side door slides on
    box(.05, .045, .17, black, x + s * .012, 1.08, 1.12, .02); if (!curb) box(.05, .13, .06, black, x + s * .012, 1.1, .76, .02); // handles
    box(.02, .06, .11, amber, x, 1.02, 1.62, .01);
    for (const z of [1.38, -1.36]) {                             // wheels
      const arch = new T.Mesh(new T.TorusGeometry(.42, .05, 10, 28, Math.PI), black); arch.rotation.y = Math.PI / 2; arch.position.set(s * (W / 2 - .01), .4, z); bus.add(arch);
      const well = new T.Mesh(new T.CircleGeometry(.41, 28, 0, Math.PI), rubber); well.rotation.y = s * Math.PI / 2; well.position.set(s * (W / 2 + .003), .4, z); bus.add(well);
      const w = new T.Group();
      const tyre = new T.Mesh(new T.TorusGeometry(.265, .105, 14, 32), rubber); tyre.rotation.y = Math.PI / 2; tyre.scale.z = 1.25; w.add(tyre);
      const disc = new T.Mesh(new T.CylinderGeometry(.215, .225, .13, 28), hubcap); disc.rotation.z = Math.PI / 2; w.add(disc);
      const cap = new T.Mesh(new T.CylinderGeometry(.075, .095, .19, 20), steel); cap.rotation.z = Math.PI / 2; w.add(cap);
      for (let i = 0; i < 10; i++) { const b = new T.Mesh(new T.CylinderGeometry(.021, .021, .142, 10), black), a = i / 10 * 6.283; b.rotation.z = Math.PI / 2; b.position.set(0, Math.sin(a) * .155, Math.cos(a) * .155); w.add(b); }
      w.position.set(s * (W / 2 - .05), .37, z); w.name = 'wheel'; bus.add(w);
    }
    box(.05, .05, .06, black, s * (W / 2 + .05), 1.4, 1.84, .02); box(.1, .24, .15, black, s * (W / 2 + .13), 1.47, 1.84, .035); // mirrors
  }
  // the side door, slid back on its rail over the rear window, and the step below the doorway
  { const d = new T.Shape(), a = -1.5, b = -.34, y0 = .5, y1 = 1.98, r = .08; d.moveTo(a + r, y0); d.lineTo(b - r, y0); d.quadraticCurveTo(b, y0, b, y0 + r); d.lineTo(b, y1 - r); d.quadraticCurveTo(b, y1, b - r, y1); d.lineTo(a + r, y1); d.quadraticCurveTo(a, y1, a, y1 - r); d.lineTo(a, y0 + r); d.quadraticCurveTo(a, y0, a + r, y0); d.holes.push(outline(-1.38, -.46, 0, 0, T.Path)); const g = new T.ExtrudeGeometry(d, { depth: .035, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 3 }); g.rotateY(-Math.PI / 2); const flat = paint.clone(); flat.onBeforeCompile = () => {}; const o = new T.Mesh(g, flat); o.position.x = -W / 2 - .04; bus.add(o); const x = -W / 2 - .094; seal(-1.38, -.46, 0, x, .03); box(.016, .115, 1.14, black, x, 1.2, -.92, .006); box(.016, .085, 1.14, black, x, .84, -.92, .006); box(.045, .16, .045, black, x - .012, 1.08, -.44, .018); }
  box(.2, .035, 1.16, black, -W / 2 - .03, .455, .315, .012); box(.03, 1.5, .035, rubber, -W / 2 + .02, 1.23, -.27, .01); box(.03, 1.5, .035, rubber, -W / 2 + .02, 1.23, .9, .01); box(.03, .035, 1.18, rubber, -W / 2 + .02, 1.975, .315, .01);
  // inside: floor, benches, dashboard, wheel, grab rail
  { const vinyl = new T.MeshStandardMaterial({ color: 0x6d2a24, roughness: .62 }), floor = new T.MeshStandardMaterial({ color: 0x2b2a27, roughness: .95 }), dash = new T.MeshStandardMaterial({ color: 0x201f1d, roughness: .8 });
    box(W - .14, .05, L - .5, floor, 0, .47, -.1, .01); box(W - .16, .3, .34, dash, 0, 1.16, 1.74, .08);
    const bench = (x, w, z) => { box(w, .14, .46, vinyl, x, .84, z + .1, .05); box(w, .62, .13, vinyl, x, 1.17, z - .17, .055); box(w * .9, .32, .06, dash, x, .64, z + .1, .02); };
    bench(.46, .5, .98); bench(-.46, .5, .98); bench(.26, 1.08, .1); bench(0, W - .22, -.66); bench(0, W - .22, -1.36);
    const wheel = new T.Group(), rim = new T.Mesh(new T.TorusGeometry(.185, .016, 10, 32), black); wheel.add(rim); for (const a of [0, 2.1, 4.2]) { const s = new T.Mesh(new T.BoxGeometry(.018, .18, .012), black); s.position.set(Math.sin(a) * .09, Math.cos(a) * .09, 0); s.rotation.z = -a; wheel.add(s); } wheel.position.set(.46, 1.27, 1.46); wheel.rotation.x = -.62; bus.add(wheel);
    const rail = new T.Mesh(new T.CylinderGeometry(.013, .013, 2.4, 8), steel); rail.rotation.x = Math.PI / 2; rail.position.set(.1, 1.98, -.4); bus.add(rail); }
  // windscreen in its rubber seal, wipers, and the grille line
  { const g = new T.Group(); g.position.set(0, 1.635, F - .215); g.rotation.x = -.605; bus.add(g); const add = (w, h, d, m, y, z, r = .06) => { const o = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); o.position.set(0, y, z); g.add(o); return o; };
    { for (const y of [-.355, .355]) add(W - .24, .05, .035, rubber, y, .1, .02); for (const x of [-1, 1]) { const o = add(.05, .74, .035, rubber, 0, .1, .02); o.position.x = x * (W / 2 - .135); } add(W - .3, .68, .012, glass, 0, .108, .01); } for (const x of [-.38, .22]) { const o = add(.62, .014, .014, black, -.27, .135, .006); o.position.x = x; o.rotation.z = .1; } }
  box(W - .5, .05, .02, black, 0, 1.02, F + .115, .008); box(W - .5, .05, .02, black, 0, .94, F + .115, .008);
  // nose
  box(W + .1, .2, .2, black, 0, .5, L / 2 + .07, .06); box(W + .1, .2, .2, black, 0, .5, -L / 2 - .08, .06); for (const s of [-1, 1]) { box(.06, .18, .34, black, s * (W / 2 + .02), .5, L / 2 - .1, .03); box(.06, .18, .34, black, s * (W / 2 + .02), .5, -L / 2 + .08, .03); }
  const lampOn = new T.MeshBasicMaterial({ color: 0xfff1c9, toneMapped: false }); const tailOn = new T.MeshBasicMaterial({ color: 0xff2a17, toneMapped: false });
  for (const s of [-1, 1]) {
    const h = new T.Mesh(new T.CylinderGeometry(.12, .12, .05, 28), lampOn); h.rotation.x = Math.PI / 2; h.position.set(s * .64, .9, L / 2 + .12); bus.add(h);
    const r = new T.Mesh(new T.TorusGeometry(.135, .024, 10, 28), steel); r.position.set(s * .64, .9, L / 2 + .13); bus.add(r);
    box(.16, .3, .04, tailOn, s * .78, .92, -L / 2 - .105, .02);
  }
  const plate = (txt, z, y, ry) => { const m = new T.Mesh(new T.PlaneGeometry(.62, .17), new T.MeshBasicMaterial({ color: 0x8c8a84, map: label(512, 140, (g, w, h) => { g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#12407a'; g.font = '700 92px Archivo, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 6); }) })); m.position.set(0, y, z); m.rotation.y = ry; bus.add(m); };
  plate('LAG 2026', L / 2 + .18, .5, 0); plate('LAG 2026', -L / 2 - .19, .5, Math.PI);

  // back: window, and the slogan every danfo carries
  const back = new T.Group(); back.position.set(0, 0, -L / 2 - .105); back.rotation.y = Math.PI; bus.add(back);
for (const y of [-.255, .255]) { const o = new T.Mesh(new RoundedBoxGeometry(W - .38, .045, .035, 2, .015), rubber); o.position.set(0, 1.62 + y, -.02 - y * .09); back.add(o); } for (const x of [-1, 1]) { const o = new T.Mesh(new RoundedBoxGeometry(.045, .53, .035, 2, .015), rubber); o.position.set(x * (W / 2 - .21), 1.62, -.02); back.add(o); } { const o = new T.Mesh(new T.PlaneGeometry(W - .44, .49), glass); o.position.set(0, 1.62, -.012); o.rotation.x = -.09; back.add(o); }
  const slogan = new T.Mesh(new T.PlaneGeometry(1.34, .42), new T.MeshStandardMaterial({ transparent: true, roughness: .6, map: label(1024, 320, (g, w) => { g.fillStyle = '#14110a'; g.textAlign = 'center'; g.font = '900 175px Archivo, Arial'; g.fillText('ÓWÀ', w / 2, 165); g.font = '800 78px Archivo, Arial'; g.fillText('THE OPPOSITE OF 404', w / 2, 275); }) }));
  slogan.position.set(0, 1.04, .012); back.add(slogan);

  // roof rack: two rails high, on short legs
  for (const y of [2.33, 2.43]) { for (const x of [-.72, .72]) box(.03, .03, 3.3, steel, x, y, -.3, .012); for (const z of [-1.94, 1.34]) box(1.46, .03, .03, steel, 0, y, z, .012); }
  for (const z of [-1.3, -.7, -.1, .5]) box(1.44, .025, .04, steel, 0, 2.31, z, .01);
  for (const x of [-.72, .72]) for (const z of [-1.94, -.85, .24, 1.34]) box(.04, .3, .04, steel, x, 2.29, z, .012);
  box(.7, .34, .5, new T.MeshStandardMaterial({ color: 0x1f5fa8, roughness: .9 }), -.25, 2.57, -1.2, .1);
  box(.56, .26, .8, new T.MeshStandardMaterial({ color: 0xb23a26, roughness: .9 }), .3, 2.53, -.35, .09);

  // the crew and the passengers
  const floorY = .495, people = [], seat = (o, x, z, face = 0) => { const p = makePerson({ detail: .62, ...o, q: o.q ?? 15 }); p.position.set(x, floorY, z); p.rotation.y = face; bus.add(p); people.push(p); return p; };
  seat(DRIVER, .46, .95); for (const o of PASSENGERS) seat(o, o.at[0], o.at[1], o.face ?? 0);
  // the conductor stands on the step in the doorway, one hand on the roof edge, leaning out over the road
  const man = makePerson(CONDUCTOR); man.position.set(-W / 2 - .035, .475, .5); man.rotation.set(0, -Math.PI / 2 + .22, 0); const lean = new T.Group(); lean.add(man); bus.add(lean); man.userData.always = false; man.children[0].rotation.x = .1; people.push(man);

  // seen from the kerb, the same people as photographs: [who, across the bus, along it, feet or seat height]
  const photos = [['conductor', -W / 2 - .13, .36, .455], ['gele', -.5, 1.36, .9], ['fila', -.12, .2, .9], ['braids', -.62, -.7, .9], ['student', -.36, -1.1, .9]].map(([who, x, z, y]) => { const m = photoPerson(who); m.position.set(x, y, z); m.rotation.y = -Math.PI / 2; bus.add(m); return m; });
  bus.traverse(o => { if (o.isMesh) o.castShadow = o.material !== glass && !photos.includes(o); }); people.forEach(p => { if (p !== man) p.traverse(o => { o.castShadow = false; }); });
  bus.userData = { wheels: bus.children.filter(c => c.name === 'wheel'), glass, people, photos, man, tailOn };
  return bus;
}
