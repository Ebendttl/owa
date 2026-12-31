// The bus, built from code after the vans that work Lagos roads: upright nose, raked screen, two black
// stripes, engine vents, a sliding side door on its rail, a roof rack with loads, and a conductor.
import * as T from 'three';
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
  const black = new T.MeshStandardMaterial({ color: INK, roughness: .55 });
  const rubber = new T.MeshStandardMaterial({ color: 0x0c0b09, roughness: .95 });
  const steel = new T.MeshStandardMaterial({ color: 0xb9b4a6, roughness: .35, metalness: .7 });
  const glass = new T.MeshStandardMaterial({ color: 0x1a2629, roughness: .32, metalness: .25, emissive: 0xffa23a, emissiveIntensity: .25 });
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
  // a slanted pane: the front door window follows the rake of the screen
  const pane = (z0, z1, rake, grow, m, x) => { const s = new T.Shape(), y0 = 1.36 - grow, y1 = 1.93 + grow, r = .06; z0 -= grow; z1 += grow; s.moveTo(z0 + r, y0); s.lineTo(z1 - r, y0); s.quadraticCurveTo(z1, y0, z1 - .02, y0 + r); s.lineTo(z1 - rake + .02, y1 - r); s.quadraticCurveTo(z1 - rake, y1, z1 - rake - r, y1); s.lineTo(z0 + r, y1); s.quadraticCurveTo(z0, y1, z0, y1 - r); s.lineTo(z0, y0 + r); s.quadraticCurveTo(z0, y0, z0 + r, y0); const g = new T.ExtrudeGeometry(s, { depth: .014, bevelEnabled: false }); g.translate(0, 0, -.007); g.rotateY(-Math.PI / 2); const o = new T.Mesh(g, m); o.position.x = x; bus.add(o); };

  for (const s of [-1, 1]) {
    const x = s * (W / 2 + .004);
    box(.02, .115, L - .16, black, x, 1.2, -.02, .008);         // the two danfo stripes
    box(.02, .085, L - .1, black, x, .84, 0, .008);
    [[1.02, 1.98, .36], [-.18, .88, 0], [-1.42, -.32, 0]].forEach(([a, b, k]) => { pane(a, b, k, .035, rubber, x); pane(a, b, k, 0, glass, x + s * .006); });
    box(.022, .56, .02, rubber, x + s * .008, 1.645, 1.3, .006); // quarter light in the front door
    for (let i = 0; i < 8; i++) box(.02, .024, .3, black, x, 1.4 + i * .064, -1.76 + i * .008, .006); // engine vents behind the last window
    for (const z of [.94, -.25, 1.98 - .06]) box(.012, z > 1.5 ? .66 : 1.36, .014, seam, x - s * .001, z > 1.5 ? .86 : 1.24, z, .004); // door gaps
    box(.03, .03, 1.5, seam, x, 1.29, -1.05, .01);               // the rail the side door slides on
    box(.05, .045, .17, black, x + s * .012, 1.08, 1.12, .02); box(.05, .13, .06, black, x + s * .012, 1.1, .76, .02); // handles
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
  // windscreen in its rubber seal, wipers, and the grille line
  { const g = new T.Group(); g.position.set(0, 1.635, F - .215); g.rotation.x = -.605; bus.add(g); const add = (w, h, d, m, y, z, r = .06) => { const o = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); o.position.set(0, y, z); g.add(o); return o; };
    add(W - .22, .76, .03, rubber, 0, .1, .014); add(W - .3, .68, .03, glass, 0, .112, .014); for (const x of [-.38, .22]) { const o = add(.62, .014, .014, black, -.27, .135, .006); o.position.x = x; o.rotation.z = .1; } }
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
  const rear = new T.Mesh(new RoundedBoxGeometry(W - .42, .5, .03, 3, .06), glass); rear.position.set(0, 1.62, -.015); rear.rotation.x = -.09; back.add(rear);
  const slogan = new T.Mesh(new T.PlaneGeometry(1.34, .42), new T.MeshStandardMaterial({ transparent: true, roughness: .6, map: label(1024, 320, (g, w) => { g.fillStyle = '#14110a'; g.textAlign = 'center'; g.font = '900 175px Archivo, Arial'; g.fillText('ÓWÀ', w / 2, 165); g.font = '800 78px Archivo, Arial'; g.fillText('THE OPPOSITE OF 404', w / 2, 275); }) }));
  slogan.position.set(0, 1.04, .012); back.add(slogan);

  // roof rack: two rails high, on short legs
  for (const y of [2.33, 2.43]) { for (const x of [-.72, .72]) box(.03, .03, 3.3, steel, x, y, -.3, .012); for (const z of [-1.94, 1.34]) box(1.46, .03, .03, steel, 0, y, z, .012); }
  for (const z of [-1.3, -.7, -.1, .5]) box(1.44, .025, .04, steel, 0, 2.31, z, .01);
  for (const x of [-.72, .72]) for (const z of [-1.94, -.85, .24, 1.34]) box(.04, .3, .04, steel, x, 2.29, z, .012);
  box(.7, .34, .5, new T.MeshStandardMaterial({ color: 0x1f5fa8, roughness: .9 }), -.25, 2.57, -1.2, .1);
  box(.56, .26, .8, new T.MeshStandardMaterial({ color: 0xb23a26, roughness: .9 }), .3, 2.53, -.35, .09);

  // the conductor, leaning out of the side door
  const skin = new T.MeshStandardMaterial({ color: 0x5a3521, roughness: .75 }), shirt = new T.MeshStandardMaterial({ color: 0xf2efe6, roughness: .85 }), jean = new T.MeshStandardMaterial({ color: 0x1d2f4a, roughness: .9 });
  const man = new T.Group();
  const cap = (r, l, m, x, y, z, rx = 0, rz = 0) => { const o = new T.Mesh(new T.CapsuleGeometry(r, l, 6, 14), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); man.add(o); return o; };
  cap(.16, .36, shirt, 0, .95, 0); cap(.085, .5, jean, -.02, .42, .07); cap(.085, .5, jean, -.02, .42, -.09);
  const head = new T.Mesh(new T.SphereGeometry(.135, 20, 16), skin); head.position.set(.03, 1.42, 0); man.add(head);
  const hat = new T.Mesh(new T.SphereGeometry(.145, 20, 10, 0, 6.3, 0, 1.45), new T.MeshStandardMaterial({ color: 0xc8261c, roughness: .8 })); hat.position.set(.03, 1.45, 0); man.add(hat);
  cap(.05, .42, skin, -.2, 1.22, .1, 0, 1.15);
  const wave = new T.Group(); wave.position.set(.12, 1.14, .06); const arm = new T.Mesh(new T.CapsuleGeometry(.05, .5, 6, 12), skin); arm.position.set(.26, .12, 0); arm.rotation.z = -1.1; wave.add(arm); man.add(wave);
  man.scale.x = -1; man.position.set(-W / 2 - .14, .34, .34); man.rotation.z = .2; bus.add(man);

  bus.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  bus.userData = { wheels: bus.children.filter(c => c.name === 'wheel'), glass, wave, man, tailOn };
  return bus;
}
