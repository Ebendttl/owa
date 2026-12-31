// Who is on the bus. The conductor is modelled on Ebenezer: short hair, moustache and goatee, a navy sweatshirt.
export const CONDUCTOR = { skin: 0x7a4326, lip: 0x7d4840, jaw: .33, hair: 'short', beard: true, shirt: 0x16245c, trousers: 0x23272f, shoes: 0xe9e6dd, wave: 'R', seed: 1, look: [-.22, .02], q: 36, headScale: 1.12, grip: .85,
  pose: { hip: .93, elbowL: [.33, 1.42, .09], wristL: [.3, 1.63, .1], upL: [-1, 0, .2], elbowR: [-.36, 1.24, .1], wristR: [-.47, 1.47, .17], upR: [0, .2, 1], kneeL: [.1, .5, .05], footL: [.11, .1, -.02], kneeR: [-.11, .52, .13], footR: [-.13, .1, .1] } };
const sit = (l, r, extra = {}) => ({ hip: .45, elbowL: l[0], wristL: l[1], elbowR: r[0], wristR: r[1], kneeL: [.1, .45, .42], footL: [.1, .1, .44], kneeR: [-.1, .45, .42], footR: [-.1, .1, .44], ...extra });
const lapL = [[.25, .64, .04], [.12, .56, .26]], lapR = [[-.25, .64, .04], [-.12, .56, .26]];
export const DRIVER = { skin: 0x5a3220, lip: 0x64352c, jaw: .24, build: 1.12, hair: 'low', beard: false, shirt: 0xb9c4c9, collar: 0xe4e9ea, shortSleeves: true, trousers: 0x3a3630, seed: 4, lively: .7, look: [0, .04], grip: .95, pose: sit([[.27, .68, .18], [.16, .76, .44]], [[-.27, .68, .18], [-.16, .76, .44]], { upL: [0, 1, .2], upR: [0, 1, .2] }) };
export const PASSENGERS = [
  { at: [-.45, .98], skin: 0x8d5533, lip: 0x9a4a48, jaw: .36, build: .9, chest: .02, hair: 'none', gele: 0x8e2442, shirt: 0xb8862e, collar: 0x8e2442, trousers: 0x8e2442, seed: 7, look: [-.5, 0], pose: sit(lapL, lapR) },
  { at: [.48, .1], skin: 0x6b3a22, jaw: .3, hair: 'low', fila: 0x2f5d8c, beard: true, hairColor: 0x8d8a86, shirt: 0xf0ece0, trousers: 0xf0ece0, build: 1.08, seed: 11, look: [-.35, 0], pose: sit(lapL, lapR) },
  { at: [-.02, .1], skin: 0x54301e, jaw: .32, hair: 'short', glasses: true, shirt: 0x2f7d5b, collar: 0xf0ece0, shortSleeves: true, trousers: 0x2c3340, seed: 2, look: [-.6, 0], pose: sit(lapL, lapR) },
  { at: [-.6, -.66], face: -.45, skin: 0x7b4629, lip: 0x9c4541, jaw: .38, build: .88, chest: .018, hair: 'braids', shirt: 0xe0633f, shortSleeves: true, trousers: 0x2c3340, seed: 5, look: [-.45, 0], lively: 1.2, wave: 'R', pose: sit(lapL, [[-.29, .92, .16], [-.35, 1.14, .24]], { upR: [0, .2, 1] }) },
  { at: [.02, -.66], skin: 0x8a5230, jaw: .3, hair: 'short', shirt: 0x6b3f8f, trousers: 0x24262b, phones: true, seed: 9, look: [0, .25], pose: sit(lapL, lapR) },
  { at: [.56, -.66], skin: 0x633820, lip: 0x8a3f3c, jaw: .37, build: .9, chest: .018, hair: 'braids', hairColor: 0x3a1712, shirt: 0xf2c9c4, trousers: 0x3b4a63, seed: 13, look: [.5, 0], pose: sit(lapL, lapR) },
  { at: [-.58, -1.36], face: -.2, skin: 0x5e351f, jaw: .27, hair: 'low', beard: true, shirt: 0x3e8fa3, shortSleeves: true, trousers: 0x26282c, seed: 3, look: [-.5, 0], pose: sit(lapL, [[-.3, .86, .1], [-.36, .88, .33]], { upR: [0, 1, 0] }) },
  { at: [0, -1.36], skin: 0x7e4a2c, jaw: .33, hair: 'short', shirt: 0xd8d2c2, trousers: 0x2c3340, seed: 15, look: [-.3, 0], pose: sit(lapL, lapR) },
  { at: [.58, -1.36], skin: 0x6a3d25, jaw: .3, hair: 'low', shirt: 0x9c2f2a, collar: 0x9c2f2a, trousers: 0x2c3340, seed: 17, look: [.4, 0], pose: sit(lapL, lapR) },
];
