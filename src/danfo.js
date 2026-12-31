// The bus. Built from code: one side profile, extruded and bevelled, then dressed.
// To use a sculpted model instead, put danfo.glb in public/models and set USE_GLB in world.js.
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

  // side profile, nose at +z (forward), drawn in (z, y)
  const p = new T.Shape();
  p.moveTo(-L / 2, .42); p.lineTo(L / 2 - .12, .42); p.quadraticCurveTo(L / 2, .44, L / 2, .62);
  p.lineTo(L / 2 - .05, 1.12); p.quadraticCurveTo(L / 2 - .1, 1.26, L / 2 - .2, 1.36);
  p.lineTo(L / 2 - .68, 2.0); p.quadraticCurveTo(L / 2 - .8, 2.14, L / 2 - 1.05, 2.17);
  p.lineTo(-L / 2 + .34, 2.17); p.quadraticCurveTo(-L / 2 + .1, 2.15, -L / 2 + .06, 1.95);
  p.lineTo(-L / 2, 1.2); p.closePath();
  const shell = new T.ExtrudeGeometry(p, { depth: W - .2, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 5, curveSegments: 10 });
  shell.translate(0, 0, -(W - .2) / 2); shell.rotateY(-Math.PI / 2);
  const body = new T.Mesh(shell, paint); bus.add(body);

  const box = (w, h, d, m, x, y, z, r = .03) => { const o = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); o.position.set(x, y, z); bus.add(o); return o; };

  for (const s of [-1, 1]) {
    const x = s * (W / 2 + .006);
    box(.02, .1, L - .1, black, x, 1.16, 0, .008);           // the two danfo stripes
    box(.02, .1, L - .16, black, x, .98, 0, .008);
    [[1.12, .8], [.12, .92], [-.92, .92], [-1.83, .6]].forEach(([z, d]) => box(.03, .5, d, glass, s * (W / 2 + .004), 1.62, z, .06));
    for (const z of [1.42, -1.42]) {                           // wheels
      const arch = new T.Mesh(new T.CylinderGeometry(.47, .47, .06, 28, 1, false, 0, Math.PI), black);
      arch.rotation.set(0, 0, Math.PI / 2); arch.rotation.y = 0; arch.position.set(s * (W / 2 - .01), .42, z); arch.rotation.x = -Math.PI / 2 * 0; bus.add(arch);
      const w = new T.Group();
      const tyre = new T.Mesh(new T.TorusGeometry(.29, .11, 12, 28), rubber); tyre.rotation.y = Math.PI / 2; w.add(tyre);
      const hub = new T.Mesh(new T.CylinderGeometry(.21, .21, .12, 20), steel); hub.rotation.z = Math.PI / 2; w.add(hub);
      for (let i = 0; i < 6; i++) { const b = new T.Mesh(new T.BoxGeometry(.14, .035, .05), black); b.position.set(0, Math.sin(i / 5 * 6.283) * .12, Math.cos(i / 5 * 6.283) * .12); w.add(b); }
      w.position.set(s * (W / 2 - .06), .4, z); w.name = 'wheel'; bus.add(w);
    }
    box(.09, .2, .13, black, s * (W / 2 + .13), 1.5, 1.72, .03); // mirrors
  }
  // windscreen, laid on the slope
  const ws = new T.Mesh(new RoundedBoxGeometry(W - .3, .72, .03, 3, .05), glass); ws.position.set(0, 1.7, L / 2 - .4); ws.rotation.x = -.64; bus.add(ws);
  // nose
  box(W + .06, .17, .16, black, 0, .5, L / 2 + .05, .05); box(W + .06, .17, .16, black, 0, .5, -L / 2 - .06, .05);
  const lampOn = new T.MeshBasicMaterial({ color: 0xfff1c9, toneMapped: false }); const tailOn = new T.MeshBasicMaterial({ color: 0xff2a17, toneMapped: false });
  for (const s of [-1, 1]) {
    const h = new T.Mesh(new T.CylinderGeometry(.135, .135, .06, 24), lampOn); h.rotation.x = Math.PI / 2; h.position.set(s * .64, .84, L / 2 + .09); bus.add(h);
    const r = new T.Mesh(new T.TorusGeometry(.145, .025, 8, 24), steel); r.position.set(s * .64, .84, L / 2 + .11); bus.add(r);
    box(.16, .3, .04, tailOn, s * .78, .92, -L / 2 - .105, .02);
  }
  const plate = (txt, z, y, ry) => { const m = new T.Mesh(new T.PlaneGeometry(.62, .17), new T.MeshBasicMaterial({ color: 0x8c8a84, map: label(512, 140, (g, w, h) => { g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#12407a'; g.font = '700 92px Archivo, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 6); }) })); m.position.set(0, y, z); m.rotation.y = ry; bus.add(m); };
  plate('LAG 2026', L / 2 + .14, .56, 0); plate('LAG 2026', -L / 2 - .15, .56, Math.PI);

  // back: window, and the slogan every danfo carries
  const back = new T.Group(); back.position.set(0, 0, -L / 2 - .105); back.rotation.y = Math.PI; bus.add(back);
  const rear = new T.Mesh(new RoundedBoxGeometry(W - .42, .5, .03, 3, .06), glass); rear.position.set(0, 1.62, -.015); rear.rotation.x = -.09; back.add(rear);
  const slogan = new T.Mesh(new T.PlaneGeometry(1.34, .42), new T.MeshStandardMaterial({ transparent: true, roughness: .6, map: label(1024, 320, (g, w) => { g.fillStyle = '#14110a'; g.textAlign = 'center'; g.font = '900 175px Archivo, Arial'; g.fillText('ÓWÀ', w / 2, 165); g.font = '800 78px Archivo, Arial'; g.fillText('THE OPPOSITE OF 404', w / 2, 275); }) }));
  slogan.position.set(0, 1.04, .012); back.add(slogan);

  // roof rack with a few loads
  for (const x of [-.7, .7]) box(.04, .04, 3, steel, x, 2.38, -.3, .01);
  for (const z of [-1.7, -.9, -.1, .7, 1.1]) box(1.44, .035, .035, steel, 0, 2.38, z, .01);
  for (const x of [-.7, .7]) for (const z of [-1.7, -.3, 1.1]) box(.035, .16, .035, steel, x, 2.3, z, .01);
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
  man.scale.x = -1; man.position.set(-W / 2 - .12, .36, .62); man.rotation.z = .2; bus.add(man);

  bus.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  bus.userData = { wheels: bus.children.filter(c => c.name === 'wheel'), glass, wave, man, tailOn };
  return bus;
}
