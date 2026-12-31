// Everything you hear is made here: a small engine, water, and a horn. Off until asked for.
export function makeSound() {
  let c, engine, sea, out, on = false, lp;
  const init = () => { c = new AudioContext(); out = c.createGain(); out.gain.value = 0; out.connect(c.destination); lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 190; engine = c.createGain(); engine.gain.value = .1; engine.connect(lp).connect(out);
    init.osc = [38, 57.4, 76.6].map((f, i) => { const o = c.createOscillator(); o.type = i ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.connect(engine); o.start(); return [o, f]; });
    const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = (b + (Math.random() * 2 - 1) * .02) / 1.02; d[i] = b * 3.2; } const src = c.createBufferSource(); src.buffer = n; src.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = .4; sea = c.createGain(); sea.gain.value = .16; src.connect(bp).connect(sea).connect(out); src.start(); };
  return {
    toggle() { if (!c) init(); c.resume(); on = !on; out.gain.setTargetAtTime(on ? .75 : 0, c.currentTime, .25); if (on) this.horn(); return on; },
    horn() { if (!on) return; const t = c.currentTime + .05; for (const [at, len] of [[0, .12], [.2, .34]]) { const g = c.createGain(); g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(.11, t + at + .015); g.gain.setValueAtTime(.11, t + at + len); g.gain.exponentialRampToValueAtTime(.0008, t + at + len + .12); g.connect(out); for (const f of [392, 494]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(t + at); o.stop(t + at + len + .15); } } },
    update(speed, today) { if (!on) return; const v = Math.min(1, Math.abs(speed) / 160), t = c.currentTime; init.osc.forEach(([o, f]) => o.frequency.setTargetAtTime(f * (1 + v * 1.1), t, .12)); lp.frequency.setTargetAtTime(170 + v * 520 + Math.min(today, 40) * 3, t, .2); engine.gain.setTargetAtTime(.08 + v * .1, t, .15); },
  };
}
