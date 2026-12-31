// Photographed people, cut out and set in the bus. Each picture is bent by a shader: the chest breathes, the head turns as one solid
// piece on the neck, the eyelids close by borrowing the skin above them, and a hand waves from the wrist. Nobody here is a real person.
import * as T from 'three';
// all positions are pixels in the picture, from its top left. h: height in metres of the whole picture
export const RIDERS = {
  conductor: { w: 560, h: 1030, metres: 1.79, head: [232, 126, 92], neck: [230, 214], eyes: [[249, 138, 9, 6], [277, 141, 7, 6]], hand: [508, 416, 62, 466, 418], wave: 1.5, turn: .05, seed: 1 },
  braids: { w: 300, h: 543, metres: .97, head: [177, 82, 82], neck: [172, 164], eyes: [[167, 74, 11, 6], [197, 68, 8, 6]], hand: [240, 146, 64, 248, 226], wave: 1.3, turn: .04, seed: 4 },
  fila: { w: 280, h: 568, metres: 1.01, head: [150, 100, 100], neck: [148, 200], eyes: [[160, 122, 11, 6], [194, 125, 8, 6]], turn: .035, seed: 7 },
  student: { w: 262, h: 548, metres: .98, head: [190, 90, 84], neck: [180, 172], eyes: [[189, 90, 9, 6], [225, 90, 8, 6]], turn: .05, seed: 11 },
  gele: { w: 300, h: 563, metres: 1.0, head: [128, 95, 108], neck: [123, 200], eyes: [[121, 121, 11, 6], [160, 120, 9, 6]], turn: .035, seed: 15 },
};
const loader = new T.TextureLoader();
export function photoPerson(name) {
  const o = RIDERS[name], W = o.metres * o.w / o.h, H = o.metres, U = { map: { value: null }, size: { value: new T.Vector2(o.w, o.h) }, head: { value: new T.Vector3(...o.head) }, neck: { value: new T.Vector2(...o.neck) }, e1: { value: new T.Vector4(...o.eyes[0]) }, e2: { value: new T.Vector4(...o.eyes[1]) }, hand: { value: new T.Vector3(...(o.hand ? o.hand.slice(0, 3) : [-999, -999, 1])) }, wrist: { value: new T.Vector2(...(o.hand ? o.hand.slice(3) : [0, 0])) }, turn: { value: 0 }, nod: { value: 0 }, wave: { value: 0 }, blink: { value: 0 }, breath: { value: 0 }, light: { value: new T.Color(1, 1, 1) }, rim: { value: 0 }, show: { value: 1 } };
  const m = new T.Mesh(new T.PlaneGeometry(W, H).translate(0, H / 2, 0), new T.ShaderMaterial({ uniforms: U, transparent: true, side: T.DoubleSide, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform sampler2D map; uniform vec2 size,neck,wrist; uniform vec3 head,hand,light; uniform vec4 e1,e2; uniform float turn,nod,wave,blink,breath,rim,show;
    vec2 spin(vec2 p, vec2 c, float a){ p-=c; float s=sin(a),k=cos(a); return vec2(k*p.x-s*p.y, s*p.x+k*p.y)+c; }
    float dither(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
    void main(){ vec2 p = vec2(u.x, 1.-u.y)*size;
      // the head: everything above the neck moves together; only the neck itself stretches
      float w = (1.-smoothstep(neck.y-head.z*.18, neck.y+head.z*.34, p.y)) * (1.-smoothstep(head.z*1.25, head.z*1.7, abs(p.x-head.x)));
      p = mix(p, spin(p, neck, turn) + vec2(0., nod), w);
      // the chest rises a little with each breath
      float c = smoothstep(neck.y+head.z*.4, neck.y+head.z*1.1, p.y)*(1.-smoothstep(neck.y+head.z*2., neck.y+head.z*3.2, p.y)); p.y += breath*c*1.6; p.x += (p.x-neck.x)*breath*c*-.006;
      float h = 1.-smoothstep(hand.z*.86, hand.z*1.2, length((p-hand.xy)*vec2(1.,.92))); p = mix(p, spin(p, wrist, wave), h);
      // eyelids: the skin from just above slides down over the eye
      vec2 q = p; for(int i=0;i<2;i++){ vec4 e = i==0?e1:e2; vec2 d=(p-e.xy)/e.zw; float inside = 1.-smoothstep(.75,1.15,length(d*vec2(1.,.85))); float lid = step(d.y, -1.1+blink*2.2); q.y -= inside*lid*blink*e.w*1.75; }
      vec4 t = texture2D(map, vec2(q.x, size.y-q.y)/size); if(t.a<.02 || dither(gl_FragCoord.xy) > show) discard; vec3 col = t.rgb*light; col = min(col, vec3(.74)+col*.08);                                   // white cloth must not glow at dusk
      col += rim*vec3(1.,.62,.28)*(1.-smoothstep(.0,.9,t.a))*t.a; gl_FragColor = vec4(col, t.a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  loader.load(`/people/${name}.webp`, t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; U.map.value = t; m.visible = true; }); m.visible = false; m.renderOrder = 2; m.userData = { o, U }; return m;
}
const n = (t, s) => Math.sin(t * .41 + s * 3.7) * .5 + Math.sin(t * .93 + s * 1.9) * .32 + Math.sin(t * 1.7 + s * 6.1) * .18, rest = x => Math.sign(x) * Math.min(1, Math.abs(x) * 1.8) ** 2;
export function livePhoto(m, t, light, show, still, shade = 1) { const { o, U } = m.userData, s = o.seed; U.light.value.copy(light).multiplyScalar(shade); U.show.value = show; if (still) return;
  U.turn.value = rest(n(t, s)) * o.turn; U.nod.value = n(t * 1.3, s + 4) * 2.2; U.breath.value = Math.sin(t * 1.45 + s);
  const c = (t * .29 + s * .37) % 1; U.blink.value = c < .05 ? Math.sin(c / .05 * Math.PI) : 0; if (o.wave) { const g = Math.sin(t * .6 + s), k = g > .1 ? Math.min(1, (g - .1) * 3) : 0; U.wave.value = Math.sin(t * 6 + s) * .15 * k * o.wave; } }
