import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { makeDanfo } from './danfo.js';
import { live } from './people.js';
import { livePhoto } from './photo-people.js';
import { makeRoute } from './route.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const rand = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(2026);

// How the sky looks at a given level of activity: 0 is a power cut, 1 is the busiest week of the year.
const SKY = [
  { k: 0, top: '#03060b', mid: '#081019', low: '#0e1a24', sun: '#22323d', sunY: -.3, amb: .34, dir: .22, sea: '#04090d', fog: '#0a131b' },
  { k: .16, top: '#06131f', mid: '#12303f', low: '#43545a', sun: '#c96f3c', sunY: -.06, amb: .55, dir: .5, sea: '#0a1a22', fog: '#1c323c' },
  { k: .4, top: '#17435a', mid: '#6b8d8f', low: '#f2a65a', sun: '#ffd08a', sunY: .05, amb: .95, dir: 1.7, sea: '#1c4653', fog: '#b08c6b' },
  { k: .72, top: '#2f86ad', mid: '#8cc3cf', low: '#ffe0a3', sun: '#fff0c4', sunY: .2, amb: 1.4, dir: 2.6, sea: '#2a7286', fog: '#c6cdb9' },
  { k: 1, top: '#1f8fc4', mid: '#7fcbe2', low: '#ffedb8', sun: '#fffbe6', sunY: .42, amb: 1.75, dir: 3.3, sea: '#2b8ba3', fog: '#cfe0d6' },
].map(s => ({ ...s, ...Object.fromEntries(['top', 'mid', 'low', 'sun', 'sea', 'fog'].map(c => [c, new T.Color(s[c])])) }));
const PALETTE = ['top', 'mid', 'low', 'sun', 'sea', 'fog'];

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const glowTexture = () => canvasTexture(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });

export function createWorld(canvas, data, { quality = 'high', still = false } = {}) {
  const composerOn = quality === 'high', { stops, days, dead } = data, route = makeRoute(stops);
  const renderer = new T.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  let dpr = Math.min(devicePixelRatio || 1, quality === 'high' ? 1.75 : 1.25); renderer.setPixelRatio(dpr);
  // a graphics card of its own gets smoother edges; a built-in one keeps its frames
  const gl = renderer.getContext(), card = gl.getExtension('WEBGL_debug_renderer_info'), strong = card && /nvidia|radeon rx|geforce|apple m\d/i.test(gl.getParameter(card.UNMASKED_RENDERER_WEBGL));
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(44, 1, .1, 2600);
  scene.fog = new T.Fog(0x0a131b, 50, 620);

  // activity, smoothed over a fortnight, drives the light
  const top = Math.max(...days), soft = days.map((_, i) => { let s = 0, w = 0; for (let k = -8; k <= 8; k++) { const d = days[i + k]; if (d === undefined) continue; const g = Math.exp(-k * k / 26); s += Math.min(d, 45) * g; w += g; } return s / w; });
  const peak = Math.max(...soft), light = d => d < 0 ? .21 : d >= 365 ? .42 : Math.pow(soft[d] / peak, .62);
  const lightAt = s => { const d = route.dayAt(s); let v = light(d); const n = d < 365 ? route.start[Math.max(0, d) + 1] : 0, p = d >= 0 && d < 365 ? (s - route.start[d]) / (n - route.start[d]) : 0; v = mix(v, light(Math.min(365, d + 1)), clamp(p)); if (s > route.end - 40) v = mix(v, .13, ease(clamp((s - route.end + 40) / 90))); if (s < route.start[0] + 60) v = mix(.21, v, ease(clamp((s - 25) / 95))); return v; };

  const fill = new T.DirectionalLight(0xffe3b8, 0); scene.add(fill, fill.target); const hemi = new T.HemisphereLight(0xffffff, 0x20303a, 1), sun = new T.DirectionalLight(0xffffff, 1); scene.add(hemi, sun, sun.target);
  sun.castShadow = quality === 'high'; renderer.shadowMap.enabled = sun.castShadow; renderer.shadowMap.type = T.PCFShadowMap;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 90 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03;

  // sky
  const skyU = { top: { value: new T.Color() }, mid: { value: new T.Color() }, low: { value: new T.Color() }, sun: { value: new T.Color() }, dir: { value: new T.Vector3(0, .1, -1) }, night: { value: 0 }, time: { value: 0 } };
  const sky = new T.Mesh(new T.SphereGeometry(2000, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 v; uniform vec3 top,mid,low,sun,dir; uniform float night,time;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.98,78.23,37.71)))*43758.54); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); float a=h(vec3(i,1.)),b=h(vec3(i+vec2(1,0),1.)),c=h(vec3(i+vec2(0,1),1.)),d=h(vec3(i+1.,1.)); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
      void main(){ vec3 d = normalize(v); float y = d.y; vec3 c = mix(low, mid, smoothstep(-.02,.17,y)); c = mix(c, top, smoothstep(.1,.62,y));
        float s = max(dot(d, normalize(dir)),0.); c += sun*(pow(s,900.)*2.2 + pow(s,48.)*.34 + pow(s,7.)*.13);
        vec2 q = d.xz/(abs(y)+.13)*vec2(.8,2.1) + time*.004; float cl = n(q*1.1)*.55 + n(q*2.6)*.3 + n(q*6.)*.15; cl = smoothstep(.52,.95,cl)*smoothstep(.02,.2,y); c = mix(c, mix(low, sun, .35)*1.04, cl*.5*(1.-night*.8));
        vec3 g = floor(d*150.), sf = fract(d*150.)-.5; float st = step(.9925, h(g))*smoothstep(.06,.4,y)*smoothstep(.34,.0,length(sf)); c += st*night*night*night*(.3+.9*h(g+3.))*vec3(.92,.96,1.);
        gl_FragColor = vec4(c,1.);
#include <colorspace_fragment>
      }` }));
  sky.renderOrder = -10; scene.add(sky);

  // lagoon
  const seaU = { sea: { value: new T.Color() }, low: skyU.low, mid: skyU.mid, sun: skyU.sun, dir: skyU.dir, time: skyU.time, fogC: { value: new T.Color() }, lit: { value: 1 } };
  const sea = new T.Mesh(new T.PlaneGeometry(3600, 3600).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: seaU, fog: false,
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 w; uniform vec3 sea,low,mid,sun,dir,fogC; uniform float time,lit;
      vec2 r(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453)*2.-1.; }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f); return mix(mix(dot(r(i),f),dot(r(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(r(i+vec2(0,1)),f-vec2(0,1)),dot(r(i+1.),f-1.),u.x),u.y); }
      float hgt(vec2 p){ return n(p*.05+time*.05)*1.5 + n(p*.16-time*.09)*.7 + n(p*.5+time*.17)*.26; }
      void main(){ vec3 V = cameraPosition - w; float dist = length(V); V /= dist; float e=.35; vec2 p=w.xz; float k = 1./(1.+dist*.011);
        vec3 N = normalize(vec3((hgt(p-vec2(e,0))-hgt(p+vec2(e,0)))*k, 1.5, (hgt(p-vec2(0,e))-hgt(p+vec2(0,e)))*k));
        float fr = .03 + .97*pow(1.-max(dot(N,V),0.),4.); vec3 R = reflect(-V,N); vec3 rc = mix(low, mid, smoothstep(.0,.42,R.y));
        vec3 c = mix(sea, rc, clamp(fr,0.,.92)); float s = pow(max(dot(R,normalize(dir)),0.),220.); c += sun*s*1.5*lit; c += sun*pow(max(dot(R,normalize(dir)),0.),18.)*.09;
        c = mix(c, fogC, smoothstep(180.,900.,dist)*.9); gl_FragColor = vec4(c,1.);
#include <colorspace_fragment>
      }` }));
  sea.position.y = -7; scene.add(sea);

  // ---- the bridge ----
  const at = (s, side = 0, up = 0) => { const h = route.heading(s); return new T.Vector3(route.x(s) + Math.cos(h) * side, route.y(s) + up, -s - Math.sin(h) * side); };
  const ribbon = (a, b, up, from, to, mat, step = 6) => { const pos = [], uv = [], idx = []; let i = 0; for (let s = from; s <= to; s += step, i++) { const l = at(s, a, up), r = at(s, b, up); pos.push(l.x, l.y, l.z, r.x, r.y, r.z); uv.push(0, s / 12, 1, s / 12); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.frustumCulled = false; scene.add(m); return m; };
  const A = -140, B = route.length + 420;
  const asphalt = canvasTexture(512, 512, (g, w, h) => { g.fillStyle = '#3b3b39'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = 40 + rand() * 46; g.fillStyle = `rgba(${v},${v},${v - 3},.5)`; g.fillRect(rand() * w, rand() * h, 1.6, 1.6); } g.fillStyle = '#efe9d6'; g.fillRect(w * .035, 0, 7, h); g.fillRect(w * .955, 0, 7, h); g.fillStyle = '#ffc02e'; for (const x of [.5]) g.fillRect(w * x - 4, 0, 8, h * .46); });
  asphalt.wrapS = asphalt.wrapT = T.RepeatWrapping;
  const roadMat = new T.MeshStandardMaterial({ map: asphalt, roughness: .72, metalness: .08, side: T.DoubleSide }); const road = ribbon(-6, 6, 0, A, B, roadMat); road.receiveShadow = true;
  const concrete = new T.MeshStandardMaterial({ color: 0x6f6a5f, roughness: .95, side: T.DoubleSide });
  for (const s of [-1, 1]) { ribbon(s * 6, s * 7.1, .14, A, B, concrete); const wall = (x, y0, y1) => { const pos = [], idx = []; let i = 0; for (let q = A; q <= B; q += 6, i++) { const a = at(q, x, y0), b = at(q, x, y1); pos.push(a.x, a.y, a.z, b.x, b.y, b.z); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new T.Mesh(g, concrete); m.frustumCulled = false; scene.add(m); }; wall(s * 6, 0, .14); wall(s * 7.1, -1.5, .62); }
  const inst = (geo, mat, list, fn) => { const m = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D(); list.forEach((it, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); fn(o, it, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; scene.add(m); return m; };
  const range = (a, b, st) => Array.from({ length: Math.ceil((b - a) / st) }, (_, i) => a + i * st);
  inst(new T.BoxGeometry(1.4, 9, 1.4), concrete, range(A, B, 36).flatMap(s => [[s, -4], [s, 4]]), (o, [s, x]) => { o.position.copy(at(s, x, -5.2)); o.rotation.y = route.heading(s); });
  const dark = new T.MeshStandardMaterial({ color: 0x23241f, roughness: .6, metalness: .4 });
  inst(new T.CylinderGeometry(.035, .035, .55, 6), dark, range(A, B, 6).flatMap(s => s > -24 && s < 20 ? [[s, -7.05]] : [[s, -7.05], [s, 7.05]]), (o, [s, x]) => o.position.copy(at(s, x, .88)));
  ribbon(-7.1, -7.02, 1.14, A, B, dark); ribbon(7.02, 7.1, 1.14, 22, B, dark);

  // ---- street lights: one state per day, on only if there was a contribution ----
  const LAMP = 14, lamps = range(HEADSTART(), route.end, LAMP).map((s, i) => { const d = route.dayAt(s); return { s, side: i % 2 ? 1 : -1, on: d < 0 || days[d] > 0, n: d < 0 ? 12 : days[d] }; }).filter(l => !(l.s > -26 && l.s < 14) && !route.at.some((b, i) => l.side === (i % 2 ? -1 : 1) && l.s > b - 19 && l.s < b + 3)); // none in front of the letters or a billboard
  function HEADSTART() { return -120; }
  inst(new T.CylinderGeometry(.055, .1, 7.4, 8), dark, lamps, (o, l) => o.position.copy(at(l.s, l.side * 6.75, 3.7)));
  inst(new T.BoxGeometry(2.1, .07, .09), dark, lamps, (o, l) => { o.position.copy(at(l.s, l.side * 5.75, 7.36)); o.rotation.y = route.heading(l.s); });
  const litLamps = lamps.filter(l => l.on), headOff = new T.MeshStandardMaterial({ color: 0x4a4a44, roughness: .5 }), headOn = new T.MeshBasicMaterial({ color: 0xffd48a, toneMapped: false });
  const headGeo = new T.BoxGeometry(.74, .1, .24), place = (o, l) => { o.position.copy(at(l.s, l.side * 4.95, 7.3)); o.rotation.y = route.heading(l.s); };
  inst(headGeo, headOff, lamps.filter(l => !l.on), place); inst(headGeo, headOn, litLamps, place);
  const glow = glowTexture(), addMat = (c, o) => new T.MeshBasicMaterial({ map: glow, color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  const poolMat = addMat(0xffa544, .5), haloMat = addMat(0xffb45e, .6);
  inst(new T.PlaneGeometry(13, 11).rotateX(-Math.PI / 2), poolMat, litLamps, (o, l) => { o.position.copy(at(l.s, l.side * 3.2, .03)); o.scale.setScalar(.72 + Math.min(1, l.n / 26) * .5); });
  inst(new T.PlaneGeometry(2.6, 2.6), haloMat, litLamps, (o, l) => { o.position.copy(at(l.s, l.side * 4.95, 7.26)); o.rotation.y = route.heading(l.s); });

  // ---- drowned signs: every dead address, standing in the water at its own date ----
  const signTex = (bg, fg, a, b) => canvasTexture(384, 256, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.globalAlpha = .16; g.fillRect(0, 0, w, 34); g.globalAlpha = 1; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(20 + i * 20, 17, 5, 0, 7); g.fill(); } g.textAlign = 'center'; g.font = '900 104px Archivo, Arial'; g.fillText(a, w / 2, 168); g.font = '700 20px Archivo, Arial'; g.fillText(b, w / 2, 212); });
  const perDay = {}; const signs = dead.map(d => { const n = perDay[d.day] = (perDay[d.day] ?? -1) + 1, side = n % 2 ? 1 : -1, row = Math.floor(n / 2), span = Math.max(9, route.dayPos(d.day + 1) - route.dayPos(d.day)); return { ...d, s: route.dayPos(d.day) + ((row * 7.3) % (span * 1.6)), side: side * (19 + (row % 6) * 8.5 + rand() * 4), up: -4.6 + rand() * 2.4, tilt: (rand() - .5) * .34, lean: (rand() - .5) * .3, turn: (rand() - .5) * .7 }; });
  const goneMat = new T.MeshStandardMaterial({ map: signTex('#d8d3c4', '#c5241a', '404', 'DEPLOYMENT_NOT_FOUND'), roughness: .85, side: T.DoubleSide }), lockMat = new T.MeshStandardMaterial({ map: signTex('#3a3a34', '#ffb612', 'LOCKED', 'LOGIN REQUIRED'), roughness: .85, side: T.DoubleSide });
  goneMat.emissive = new T.Color(0xffffff); goneMat.emissiveMap = goneMat.map; goneMat.emissiveIntensity = .1;
  const putSign = (o, g) => { o.position.copy(at(g.s, g.side, g.up)); o.rotation.set(g.lean, route.heading(g.s) - Math.sign(g.side) * .35 + g.turn, g.tilt); };
  inst(new T.PlaneGeometry(6, 4), goneMat, signs.filter(g => g.state === 'gone'), putSign); inst(new T.PlaneGeometry(6, 4), lockMat, signs.filter(g => g.state !== 'gone'), putSign);
  inst(new T.CylinderGeometry(.1, .1, 7, 6), dark, signs, (o, g) => { o.position.copy(at(g.s, g.side, g.up - 4)); o.rotation.z = g.tilt; });

  // ---- skyline ----
  const towers = Array.from({ length: quality === 'low' ? 150 : 320 }, () => ({ s: A + rand() * (B - A + 900), side: (rand() < .5 ? -1 : 1) * (330 + rand() * 380), h: 12 + Math.pow(rand(), 2.6) * 104, w: 12 + rand() * 24 }));
  const winU = { night: skyU.night, fogC: seaU.fogC, low: skyU.low };
  inst(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), new T.ShaderMaterial({ uniforms: winU, fog: false,
    vertexShader: 'varying vec3 q; varying vec3 sz; varying float id; varying vec3 nn; varying float dist; void main(){ sz = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); q = position*sz; nn = normal; id = fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071); vec4 p = viewMatrix*instanceMatrix*vec4(position,1.); dist = -p.z; gl_Position = projectionMatrix*p; }',
    fragmentShader: `varying vec3 q,sz,nn; varying float id,dist; uniform float night; uniform vec3 fogC,low; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5); }
      void main(){ vec2 u = abs(nn.x)>.5 ? q.zy : q.xy; vec2 c = floor(u/vec2(2.6,3.2)), f = fract(u/vec2(2.6,3.2)); float w = step(.25,f.x)*step(f.x,.75)*step(.3,f.y)*step(f.y,.72)*step(abs(nn.y),.5); float on = step(.66, h(c+id*91.));
        vec3 b = fogC*mix(.62,.5,night) + low*.05; b = mix(b, fogC, smoothstep(300.,1100.,dist)*.8); vec3 col = b + w*on*night*vec3(1.,.72,.36)*.95*(1.-smoothstep(500.,1300.,dist)*.6); col += w*on*night*(1.-night)*-.5*vec3(1.,.72,.36); col -= w*(1.-night)*.035; gl_FragColor = vec4(col,1.);
#include <colorspace_fragment>
      }` }), towers, (o, b) => { o.position.copy(at(b.s, b.side, 0)); o.position.y = -8; o.scale.set(b.w, b.h, b.w * (.7 + rand() * .6)); });

  // canoes with a lantern, the way Makoko fishermen carry them
  const hull = new T.Shape(); hull.moveTo(-2.6, .45); hull.quadraticCurveTo(0, -.55, 2.6, .45); hull.quadraticCurveTo(0, .05, -2.6, .45);
  const boats = Array.from({ length: 34 }, () => ({ s: 40 + rand() * route.length, side: (rand() < .5 ? -1 : 1) * (24 + rand() * 70), r: rand() * 6.28 }));
  const boatMesh = inst(new T.ExtrudeGeometry(hull, { depth: .7, bevelEnabled: false }).translate(0, 0, -.35), new T.MeshStandardMaterial({ color: 0x3b2618, roughness: .9, side: T.DoubleSide }), boats, (o, b) => { o.position.copy(at(b.s, b.side, 0)); o.position.y = -6.9; o.rotation.y = b.r; o.scale.setScalar(1.3); });
  const lantern = addMat(0xffa640, .9); inst(new T.PlaneGeometry(2.4, 2.4), lantern, boats, (o, b) => { o.position.copy(at(b.s, b.side, 0)); o.position.y = -5.7; o.rotation.y = route.heading(b.s); });

  // ---- month gantries, in the green of Nigerian road signs ----
  const first = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334], monthTotals = first.map((f, i) => days.slice(f, first[i + 1] ?? 365).reduce((a, b) => a + b, 0));
  const green = new T.MeshStandardMaterial({ color: 0x2b2c27, metalness: .5, roughness: .5 });
  first.forEach((d, i) => { const s = route.dayPos(d) + 2, g = new T.Group(); g.position.copy(at(s)); g.rotation.y = route.heading(s); for (const x of [-7.5, 7.5]) { const m = new T.Mesh(new T.CylinderGeometry(.16, .2, 9.6, 10), green); m.position.set(x, 4.8, 0); g.add(m); } for (const y of [8.4, 9.4]) { const m = new T.Mesh(new T.CylinderGeometry(.08, .08, 15, 8), green); m.rotation.z = Math.PI / 2; m.position.y = y; g.add(m); }
    const map = canvasTexture(1024, 300, (c, w, h) => { c.fillStyle = '#0c5a34'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f5f2e6'; c.lineWidth = 9; c.beginPath(); c.roundRect(14, 14, w - 28, h - 28, 26); c.stroke(); c.fillStyle = '#f5f2e6'; c.font = '800 128px Archivo, Arial'; c.fillText(MONTHS[i], 56, 150); c.font = '600 60px Archivo, Arial'; c.fillText(monthTotals[i] + (monthTotals[i] === 1 ? ' contribution' : ' contributions'), 60, 238); });
    const p = new T.Mesh(new T.PlaneGeometry(9.4, 2.75), new T.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .34, roughness: .7 })); p.position.set(0, 8.5, .2); g.add(p); scene.add(g); });

  // ---- billboards ----
  const frameMat = new T.MeshStandardMaterial({ color: 0x15130e, roughness: .5, metalness: .3 }), BW = 8.6, BH = BW * 10 / 16;
  const blank = signTex('#efebdf', '#c5241a', '404', 'DEPLOYMENT_NOT_FOUND'), loader = new T.ImageBitmapLoader(), arrived = []; loader.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' });
  const boards = stops.map((st, i) => { const s = route.at[i], side = i % 2 ? -1 : 1, g = new T.Group(); g.position.copy(at(s, side * 12.2, 0)); g.rotation.y = route.heading(s) - side * .5;
    const fr = new T.Mesh(new T.BoxGeometry(BW + .34, BH + .34, .24), frameMat); fr.position.set(0, 5.1, -.15); g.add(fr);
    const mat = new T.ShaderMaterial({ transparent: false, uniforms: { a: { value: blank }, b: { value: blank }, t: { value: 0 }, gain: { value: .9 }, fogC: seaU.fogC }, vertexShader: 'varying vec2 u; varying float d; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); d=-p.z; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec2 u; varying float d; uniform sampler2D a,b; uniform float t,gain; uniform vec3 fogC; void main(){ float e = 1.-u.y; float k = smoothstep(t*1.06-.05, t*1.06-.05-.02, e); vec3 c = mix(texture2D(a,u).rgb*.62, texture2D(b,u).rgb*gain, k); c += vec3(1.,.72,.1)*smoothstep(.03,0.,abs(e-t*1.06+.05))*step(.001,t)*step(t,.995)*1.6; c = mix(c, fogC, smoothstep(120.,560.,d)*.85); gl_FragColor = vec4(c,1.);\n#include <colorspace_fragment>\n}' });
    const face = new T.Mesh(new T.PlaneGeometry(BW, BH), mat); face.position.set(0, 5.1, 0); face.userData.stop = i; g.add(face);
    for (const x of [-2.6, 2.6]) { const m = new T.Mesh(new T.CylinderGeometry(.14, .18, 12, 8), frameMat); m.position.set(x, -3.6, -.3); g.add(m); }
    const spill = new T.Mesh(new T.PlaneGeometry(17, 13), addMat(new T.Color(st.tint || '#ffcf7a'), 0)); spill.position.set(0, 4.8, -.6); g.add(spill);
    scene.add(g); return { s, side, g, face, mat, spill, loaded: false, wake: 0 }; });
  const loadBoard = i => { const b = boards[i]; if (!b || b.loaded || !stops[i].thumb) return; b.loaded = true; loader.load(stops[i].thumb, bmp => { const t = new T.Texture(bmp); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; arrived.push([b, t]); }); };
  const upload = () => { const a = arrived.shift(); if (!a) return; renderer.initTexture(a[1]); a[0].mat.uniforms.b.value = a[1]; a[0].ready = true; }; // one a frame, so the ride never stops for a picture

  // ---- the name, as letters standing in the lagoon behind the bus ----
  const nameMap = canvasTexture(2048, 900, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '900 100px Archivo, Arial'; try { c.fontStretch = 'ultra-expanded'; } catch { /* narrower letters are fine */ } c.letterSpacing = '-5px'; const k = 1960 / c.measureText('Ówà').width; c.letterSpacing = -5 * k + 'px'; c.font = `900 ${100 * k}px Archivo, Arial`; const m = c.measureText('Ówà'), f = Math.min(1, 880 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)); c.font = `900 ${100 * k * f}px Archivo, Arial`; c.fillText('Ówà', w / 2, h - 16 - m.actualBoundingBoxDescent * f); });
  const name = new T.Group(), letters = new T.Mesh(new T.PlaneGeometry(40, 40 * 900 / 2048).translate(0, 20 * 900 / 2048, 0), new T.MeshBasicMaterial({ map: nameMap, color: composerOn ? new T.Color(1.12, .43, .0) : new T.Color(0xffb612), transparent: true, toneMapped: false, fog: false, depthWrite: false })); name.add(letters); scene.add(name);
  for (const x of [-15, -7.5, 0, 7.5, 15]) for (const z of [-.5, .5]) { const m = new T.Mesh(new T.CylinderGeometry(.11, .11, 16, 6), dark); m.position.set(x * .8, -7.4, z - .7); name.add(m); }

  // ---- the end of the road: 2027 ----
  const gate = new T.Group(), gs = route.length + 52; gate.position.copy(at(gs)); gate.rotation.y = route.heading(gs); { const map = canvasTexture(2048, 640, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '900 590px Archivo, Arial'; c.fillText('2027', w / 2, 530); }); const m = new T.Mesh(new T.PlaneGeometry(30, 9.4), new T.MeshBasicMaterial({ map, color: composerOn ? new T.Color(1.25, .48, .0) : new T.Color(0xffb612), transparent: true, toneMapped: false, fog: false })); m.position.y = 11.4; gate.add(m); for (const x of [-13.5, 13.5]) { const c = new T.Mesh(new T.CylinderGeometry(.2, .26, 16, 10), dark); c.position.set(x, 1, -.2); gate.add(c); } } scene.add(gate);
  const SPARK = 900, sparkGeo = new T.BufferGeometry(), sp = new Float32Array(SPARK * 3), sv = [], sc = new Float32Array(SPARK * 3), cols = [0xffb612, 0xff4a2a, 0xfff2cf, 0x35b27a].map(c => new T.Color(c));
  for (let i = 0; i < SPARK; i++) { const u = rand() * 2 - 1, th = rand() * 6.283, r = Math.sqrt(1 - u * u) * (.75 + rand() * .3); sv.push(new T.Vector3(r * Math.cos(th), u, r * Math.sin(th))); cols[Math.floor(i / 150) % 4].toArray(sc, i * 3); } sparkGeo.setAttribute('position', new T.BufferAttribute(sp, 3)); sparkGeo.setAttribute('color', new T.BufferAttribute(sc, 3));
  const sparkMat = new T.PointsMaterial({ size: 1.5, map: glow, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }), sparks = new T.Points(sparkGeo, sparkMat); sparks.frustumCulled = false; sparks.visible = false; scene.add(sparks);

  // ---- the bus ----
  const bus = makeDanfo(), rig = new T.Group(); rig.add(bus); scene.add(rig); bus.rotation.y = Math.PI;
  const beam = new T.Mesh(new T.PlaneGeometry(9, 22).rotateX(-Math.PI / 2), addMat(0xffe2a6, .5)); beam.position.set(0, .05, -11.5); rig.add(beam);
  const shade = new T.Mesh(new T.PlaneGeometry(3.6, 6.6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: glow, color: 0x000000, transparent: true, opacity: .62, depthWrite: false })); shade.position.y = .025; rig.add(shade);
  const cabin = new T.PointLight(0xffa84a, 6, 10, 1.7); cabin.position.set(0, 1.92, .1); rig.add(cabin);

  const composer = quality === 'high' ? new EffectComposer(renderer, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: strong ? 4 : 0 })) : null; let bloom;
  if (composer) { composer.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new T.Vector2(256, 256), .5, .55, .82); composer.addPass(bloom); composer.addPass(new OutputPass()); }

  let W = 1, H = 1;
  // The letters sit in the middle on a tall screen. On a short one they move right, clear of the words beside them.
  function placeName() { const v = W < H, wide = 2 * Math.tan(camera.fov * Math.PI / 360) * 41.5 * W / H, pad = Math.max(Math.min(56, Math.max(16, W * .04)), (W - 1320) / 2), beside = !v && H < 800, from = (pad + 480) / W, room = beside ? (.975 - from) * wide : wide * (v ? 1.12 : .9), k = Math.min(1, room / 40), shift = beside ? (from + 20 * k / wide - .5) * wide : .6; letters.scale.setScalar(k); const q = at(v ? -.2 : -3.2 + shift, -27.5, 0); name.position.set(q.x, v ? 5.4 : 3.4, q.z); name.rotation.y = route.heading(-3) + Math.PI / 2; }
  function size() { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); if (composer) { composer.setPixelRatio(dpr); composer.setSize(W, H); } camera.aspect = W / H; camera.fov = W < H ? 60 : 44; camera.updateProjectionMatrix(); placeName(); }
  size();

  const state = { s: 0, goal: 0, focus: -1, k: 0, speed: 0, time: 0, look: new T.Vector3(), px: 0, py: 0, first: true };
  const tone = new T.Color(), cool = new T.Color(.66, .68, .78), cam = new T.Vector3(), tgt = new T.Vector3(), a = new T.Vector3(), b2 = new T.Vector3();
  function applySky(v) { let i = 0; while (i < SKY.length - 2 && v > SKY[i + 1].k) i++; const p = SKY[i], q = SKY[i + 1], t = clamp((v - p.k) / (q.k - p.k)), o = {}; PALETTE.forEach(c => o[c] = p[c].clone().lerp(q[c], t)); const n = 1 - ease(clamp((v - .1) / .34));
    skyU.top.value.copy(o.top); skyU.mid.value.copy(o.mid); skyU.low.value.copy(o.low); skyU.sun.value.copy(o.sun); seaU.sea.value.copy(o.sea); seaU.fogC.value.copy(o.fog); scene.fog.color.copy(o.fog); skyU.night.value = n; seaU.lit.value = 1 - n * .7;
    const hd = route.heading(state.s), sy = mix(p.sunY, q.sunY, t); skyU.dir.value.set(Math.sin(-hd) * 1 + .34, sy, -1).normalize(); hemi.intensity = mix(p.amb, q.amb, t); hemi.color.copy(o.mid).lerp(new T.Color(1, 1, 1), .35); hemi.groundColor.copy(o.sea).lerp(o.low, .3); sun.intensity = mix(p.dir, q.dir, t); sun.color.copy(o.sun).lerp(new T.Color(1, 1, 1), .25);
    poolMat.opacity = .08 + n * .44; haloMat.opacity = .14 + n * .56; beam.material.opacity = .05 + n * .42; lantern.opacity = .1 + n * .8; cabin.intensity = .55 + n * 2.6; bus.userData.glass.emissiveIntensity = n * n * .1; goneMat.emissiveIntensity = .06 + n * .16; if (bloom) { bloom.strength = .16 + n * .5; } return n; }

  function frame(dt) {
    upload();
    state.time += dt; skyU.time.value = state.time; const prev = state.s; state.s += (state.goal - state.s) * (state.first ? 1 : 1 - Math.exp(-dt * 4.6)); state.speed = dt ? mix(state.speed, (state.s - prev) / dt, .2) : 0;
    const s = state.s, n = applySky(lightAt(s)), hd = route.heading(s);
    rig.position.copy(at(s, 2.6)); rig.rotation.set(0, hd, 0); const mv = clamp(Math.abs(state.speed) / 60); bus.position.y = Math.sin(state.time * 21) * .008 * (still ? 0 : .4 + mv); bus.rotation.z = Math.sin(state.time * 2.3) * .006 * mv; bus.rotation.x = -clamp(state.speed / 900, -.03, .03);
    bus.userData.wheels.forEach(w => { w.rotation.x += (s - prev) / .4; }); const face = ease(clamp((1 - ease(clamp(s / 70)) - .62) / .2)), lamp = tone.setRGB(1.02, .9, .78).lerp(cool, n * .3); for (const m of bus.userData.photos) { m.visible = face > .01 && !!m.userData.U.map.value; if (m.visible) livePhoto(m, state.time, lamp, face, still, m === bus.userData.photos[0] ? 1 : .84); } const solid = face < .99 || !bus.userData.photos[0].userData.U.map.value; for (const p of bus.userData.people) p.visible = solid; if (solid) for (const p of bus.userData.people) live(p, state.time, p === bus.userData.man ? 0 : bus.rotation.z * 2, still);
    sky.position.set(rig.position.x, 0, rig.position.z); sea.position.x = rig.position.x; sea.position.z = rig.position.z;
    name.visible = state.s < 260; fill.target.position.copy(rig.position); fill.position.copy(camera.position).add(a.set(0, 5, 0)); fill.intensity = mix(.25, 1.9, 1 - ease(clamp(s / 110))) + n * .6; sun.target.position.copy(rig.position); sun.position.copy(rig.position).addScaledVector(skyU.dir.value.clone().setY(Math.max(.34, skyU.dir.value.y + .25)).normalize(), 40).add(a.set(12, 6, 26));
    // camera: beside the bus at the start, behind it on the road, square to a billboard at a stop
    const tall = W < H, open = 1 - ease(clamp(s / 70));
    cam.copy(at(s - mix(14.4, tall ? .2 : 3.2, open), mix(tall ? 1.6 : .1, 14, open), mix(tall ? 5.6 : 4.7, 1.9, open)));
    tgt.copy(at(s + mix(17, tall ? -.2 : -3.2, open), mix(tall ? .6 : .6, 2.6, open), mix(tall ? 2.6 : 2.3, tall ? 2.16 : 3.37, open)));
    // lean toward the nearest billboard as it comes up
    let near = -1, nd = 1e9; boards.forEach((b, i) => { const d = b.s - s; if (Math.abs(d - 13) < nd) { nd = Math.abs(d - 13); near = i; } if (d > -60 && d < 700) loadBoard(i); b.g.visible = d > -70 && d < 640; const wake = b.ready && d < 44 ? 1 : 0; b.wake += (wake - b.wake) * (1 - Math.exp(-dt * 2.6)); if (still) b.wake = b.ready && d < 60 ? 1 : 0; b.mat.uniforms.t.value = b.wake; b.mat.uniforms.gain.value = .92; b.spill.material.opacity = b.wake * n * .2; });
    if (near >= 0 && nd < 34 && state.k < .01) tgt.lerp(boards[near].face.getWorldPosition(a), .2 * ease(1 - nd / 34));
    state.k += ((state.focus >= 0 ? 1 : 0) - state.k) * (1 - Math.exp(-dt * 3.4)); if (state.k > .002) { const f = boards[state.focus >= 0 ? state.focus : state.last]; if (f) { f.face.getWorldPosition(b2); const nrm = a.set(0, 0, 1).applyQuaternion(f.g.quaternion), dist = tall ? 15 : 12.4; const e = ease(clamp(state.k)); cam.lerp(b2.clone().addScaledVector(nrm, dist).add(new T.Vector3(0, .1, 0)), e); tgt.lerp(b2, e); } }
    cam.x += state.px * .5 * (1 - state.k); cam.y += state.py * .24; camera.position.lerp(cam, state.first ? 1 : 1 - Math.exp(-dt * 9)); state.look.lerp(tgt, state.first ? 1 : 1 - Math.exp(-dt * 8)); camera.lookAt(state.look); state.first = false;
    const fire = s > route.end + 10 && !still; sparks.visible = fire; if (fire) { const T0 = 2.6; for (let i = 0; i < SPARK; i++) { const g = Math.floor(i / 150), t = ((state.time + g * .43) % T0) / T0, seed = Math.floor((state.time + g * .43) / T0) + g * 7, cx = Math.sin(seed * 12.9) * 34, cy = 20 + Math.abs(Math.sin(seed * 4.1)) * 13, r = 13 * (1 - Math.pow(1 - t, 3)); const o = at(route.length + 95, cx, cy); sp[i * 3] = o.x + sv[i].x * r; sp[i * 3 + 1] = o.y + sv[i].y * r - t * t * 7; sp[i * 3 + 2] = o.z + sv[i].z * r; const f = Math.pow(1 - t, 1.6), c = cols[g % 4]; sc[i * 3] = c.r * f; sc[i * 3 + 1] = c.g * f; sc[i * 3 + 2] = c.b * f; } sparkGeo.attributes.position.needsUpdate = sparkGeo.attributes.color.needsUpdate = true; }
    composer ? composer.render(dt) : renderer.render(scene, camera);
  }

  { sparks.visible = true; renderer.compile(scene, camera); sparks.visible = false; boards.slice(0, 5).forEach((_, i) => loadBoard(i)); }
  const ray = new T.Raycaster(), v2 = new T.Vector2();
  return {
    route, state, frame, size, boards,
    hit(x, y) { v2.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(v2, camera); const near = boards.filter(b => b.g.visible).map(b => b.face), h = ray.intersectObjects(near)[0]; if (h && h.distance < 120) return { stop: h.object.userData.stop }; return ray.intersectObject(bus, true)[0] ? { bus: true } : null; },
    focus(i) { state.last = i >= 0 ? i : state.focus; state.focus = i; if (i >= 0) loadBoard(i); },
    degrade() { if (dpr > 1) { dpr = Math.max(1, dpr - .35); size(); return true; } if (sun.castShadow) { sun.castShadow = false; return true; } return false; },
    // where a billboard's face is on the screen, so the page can grow a window out of it
    rect(i) { const f = boards[i].face; f.updateWorldMatrix(true, false); camera.updateMatrixWorld(); const xs = [], ys = []; for (const [u, v] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { a.set(u * BW, v * BH, 0).applyMatrix4(f.matrixWorld).project(camera); xs.push((a.x + 1) / 2 * W); ys.push((1 - a.y) / 2 * H); } const x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; },
    settled: i => state.k > .985 && (boards[i].wake > .97 || !boards[i].ready),
    info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, dpr }),
  };
}
