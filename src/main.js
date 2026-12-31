import gsap from 'gsap';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { makeRoute } from './route.js';
import { openChat, setupChat } from './chat.js';
import { makeSound } from './sound.js';
import { buildRestorations, buildUndrop } from './showpieces.js';
gsap.registerPlugin(ScrollToPlugin); gsap.ticker.lagSmoothing(0); // a slow device drops frames, it never makes the ride longer

const $ = id => document.getElementById(id), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, plain = new URLSearchParams(location.search).has('flat');
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dateOf = d => new Date(Date.UTC(2026, 0, 1 + d)), dayName = d => `${dateOf(d).getUTCDate()} ${MONTH[dateOf(d).getUTCMonth()]}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const data = await fetch('/data/archive.json').then(r => r.json());
const { stops, days, projects } = data, route = makeRoute(stops), PX = 2.5;
$('n-gone').textContent = data.totals.gone; $('n-all').textContent = data.totals.all;
buildDepot(); buildRestorations(data); buildPairs(); buildRhythm(); buildFindings();

// ---------- the ride ----------
let world = null, current = -1, open = -1, riding = null, sound = null;
const ride = $('top'), canvas = $('world');
const flat = () => { document.documentElement.classList.add('no3d'); toHash(); };
// a link such as /#rhythm must still land there once the ride has its real length
function toHash() { const el = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (el && el !== ride) requestAnimationFrame(() => el.scrollIntoView({ behavior: 'instant' })); }
addEventListener('scroll', onScroll, { passive: true });
if (calm || plain) flat(); else start().catch(e => { console.warn('The 3D ride could not start:', e.message); flat(); });

async function start() {
  const probe = document.createElement('canvas').getContext('webgl2'); if (!probe) throw Error('no WebGL 2'); probe.getExtension('WEBGL_lose_context')?.loseContext();
  const [{ createWorld }] = await Promise.all([import('./world.js'), document.fonts.load('900 80px Archivo'), document.fonts.load('700 40px Archivo')]);
  const small = Math.min(innerWidth, innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4;
  const asked = new URLSearchParams(location.search).get('quality');
  world = createWorld(canvas, data, { quality: asked || (small ? 'mid' : 'high') }); window.__owa = world;
  ride.style.height = `calc(${Math.round((route.length) * PX)}px + 100vh)`;
  toHash(); sound = makeSound(); drawGraph(); onScroll(); world.state.s = world.state.goal;
  addEventListener('resize', () => { world.size(); drawGraph(); onScroll(); });
  let last = performance.now(), slow = 0, n = 0, seen = true;
  new IntersectionObserver(e => { seen = e[0].isIntersecting; last = performance.now(); }).observe(ride);
  const loop = t => { requestAnimationFrame(loop); if (!seen || document.hidden || window.__owaPause) { last = t; return; } const dt = Math.min(.14, (t - last) / 1000); last = t; world.frame(dt); sound.update(world.state.speed, days[clamp(route.dayAt(world.state.s), 0, 364)]); slow += dt; if (++n === 80) { if (slow / n > .027) world.degrade(); slow = n = 0; } };
  requestAnimationFrame(loop);
  gsap.from('.lede, .why, .hero .row > *', { y: 14, autoAlpha: 0, duration: .6, stagger: .07, delay: .45, ease: 'power3.out', clearProps: 'all' });
}

const max = () => ride.offsetHeight - innerHeight, sAt = () => clamp((scrollY - ride.offsetTop) / Math.max(1, max())) * route.length, yFor = s => ride.offsetTop + clamp(s / route.length) * max();
function onScroll() {
  document.querySelector('.bar').classList.toggle('solid', scrollY > ride.offsetTop + max() + innerHeight - 70);
  if (!world) return; const s = sAt(); world.state.goal = s;
  $('hero').style.opacity = clamp(1 - (s - 6) / 34); $('hero').style.pointerEvents = s > 26 ? 'none' : ''; $('hero').inert = s > 30;
  const d = route.dayAt(s), moving = s > 40 && s < route.end; $('hud').hidden = !moving; $('end').hidden = s < route.end + 8; $('seek').value = Math.round(s / route.length * 1000); $('here').style.transform = `translateX(${s / route.length * $('graph').clientWidth}px)`;
  if (moving) { const k = clamp(d, 0, 364); $('day').textContent = dayName(k); $('did').textContent = days[k] ? plural(days[k], 'contribution') : dark(k); $('seek').setAttribute('aria-valuetext', dayName(k)); const i = nextStop(s); current = i; $('next').textContent = i < 0 ? 'No more stops' : near(i, s) ? `Get off at ${stops[i].name}` : `Next stop: ${stops[i].name}`; }
}
function dark(k) { let a = k, b = k; while (a > 0 && !days[a - 1]) a--; while (b < 364 && !days[b + 1]) b++; const n = b - a + 1; return n === 1 ? 'No light. Nothing shipped today' : `No light. Day ${k - a + 1} of ${n} in the dark`; }
const near = (i, s) => Math.abs(route.at[i] - 13 - s) < 20;
const nextStop = s => { for (let i = 0; i < stops.length; i++) if (route.at[i] - 13 > s - 18) return i; return stops.length - 1; };

export function rideTo(i, then = true) {
  close(false); if (!world) { show(i); return; }
  const y = yFor(route.at[i] - 13), far = Math.abs(y - scrollY); riding?.kill(); sound?.horn();
  riding = gsap.to(window, { scrollTo: { y, autoKill: true }, duration: clamp(.5 + far / 5200, .5, 3.6), ease: far > 3000 ? 'power3.inOut' : 'power2.inOut', onComplete: () => { world.focus(i); if (!then) return; const t0 = performance.now(), wait = () => { if (world.state.focus !== i) return gsap.ticker.remove(wait); if (world.settled(i) || performance.now() - t0 > 3200) { gsap.ticker.remove(wait); show(i, world.rect(i)); } }; gsap.ticker.add(wait); } });
}
$('start').onclick = () => { riding?.kill(); riding = gsap.to(window, { scrollTo: { y: yFor(150), autoKill: true }, duration: 3, ease: 'power2.inOut' }); };
$('owa').onclick = () => { if (current >= 0) rideTo(current); };
$('seek').oninput = e => { riding?.kill(); world?.focus(-1); scrollTo({ top: yFor(e.target.value / 1000 * route.length), behavior: 'instant' }); };
canvas.onpointermove = e => { if (!world) return; world.state.px = (e.clientX / innerWidth - .5) * 2; world.state.py = -(e.clientY / innerHeight - .5) * 2; canvas.classList.toggle('hot', !!world.hit(e.clientX, e.clientY)); };
canvas.onclick = e => { const h = world?.hit(e.clientX, e.clientY); if (!h) return; h.bus ? sound.horn() : rideTo(h.stop); };
$('sound').onclick = () => { const on = sound?.toggle(); $('sound').textContent = on ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', !!on); };

// the year as a line: a bar for each day, a mark for each stop
function drawGraph() {
  const c = $('graph'), w = c.clientWidth, h = 46, r = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d'); c.width = w * r; c.height = h * r; g.scale(r, r); const top = Math.sqrt(Math.max(...days)), x = s => s / route.length * w;
  days.forEach((n, d) => { const a = x(route.start[d]), b = Math.max(1, x(route.start[d + 1]) - a - .6); g.fillStyle = n ? 'rgba(255,255,255,.82)' : 'rgba(255,255,255,.26)'; const v = n ? 3 + Math.sqrt(n) / top * 27 : 2; g.fillRect(a, 33 - v, b, v); });
  g.fillStyle = '#ffb612'; route.at.forEach(s => { g.beginPath(); g.arc(x(s), 41, 2.6, 0, 7); g.fill(); });
}

// ---------- a stop ----------
const box = $('stop'), sheet = box.querySelector('.sheet');
export function show(i, from) {
  const s = stops[i], p = projects[s.proj]; open = i; box.returnFocusTo ??= document.activeElement;
  $('s-title').textContent = s.title; $('s-cap').textContent = s.caption; $('s-date').textContent = s.when; $('s-msg').textContent = s.msg ? `“${s.msg}”` : 'Picture saved during the year'; $('s-sha').textContent = s.sha || ''; $('s-sha').href = s.sha ? `${p.repo}/commit/${s.sha}` : p.repo; $('s-sha').closest('div').hidden = !s.sha;
  $('s-seen').textContent = s.seen || ''; $('s-seen').parentElement.hidden = !s.seen;
  $('s-url').textContent = s.dead || `${s.name}${s.sha ? ' at commit ' + s.sha : ''}`; $('s-dead').textContent = s.dead ? 'DEPLOYMENT_NOT_FOUND' : 'This version is not online anywhere else';
  $('s-note').hidden = true; $('s-live').hidden = true; $('s-live').removeAttribute('src'); $('s-img').src = s.img; $('s-img').alt = `${s.name} as it looked on ${s.when}`; $('s-play').hidden = !s.play; $('s-play').textContent = 'Open the old version';
  $('s-prev').disabled = i === 0; $('s-next').disabled = i === stops.length - 1; then(true);
  if (!box.open) box.showModal(); sheet.scrollTop = 0;
  if (from && !calm) { const v = $('view').getBoundingClientRect(), r = sheet.getBoundingClientRect(), k = from.w / v.width; gsap.fromTo(sheet, { x: from.x - r.left - (v.left - r.left) * k, y: from.y - r.top - (v.top - r.top) * k, scale: k, transformOrigin: '0 0' }, { x: 0, y: 0, scale: 1, duration: .75, ease: 'expo.inOut', clearProps: 'transform' }); gsap.from(['.chrome', '.about', '.moves'], { autoAlpha: 0, duration: .35, delay: .5, clearProps: 'all' }); }
}
function then(yes) { $('view').classList.toggle('gone', !yes); $('t-then').setAttribute('aria-pressed', yes); $('t-now').setAttribute('aria-pressed', !yes); if (!yes) $('s-live').hidden = true; }
function close(focusBack = true) { if (box.open) box.close(); $('s-live').removeAttribute('src'); world?.focus(-1); open = -1; if (focusBack) box.returnFocusTo?.focus?.({ preventScroll: true }); box.returnFocusTo = null; }
$('t-now').onclick = () => then(false); $('t-then').onclick = () => then(true); $('s-close').onclick = () => close(); box.addEventListener('cancel', e => { e.preventDefault(); close(); }); box.onclick = e => { if (e.target === box) close(); };
const step = d => { const i = open + d; if (i < 0 || i >= stops.length) return; const inRide = world && scrollY < ride.offsetTop + max() + innerHeight * .5; if (inRide) { const f = box.returnFocusTo; rideTo(i); box.returnFocusTo = f; } else show(i); };
$('s-prev').onclick = () => step(-1); $('s-next').onclick = () => step(1);
$('s-play').onclick = () => { const f = $('s-live'); if (f.hidden) { then(true); f.className = 'waiting'; f.onload = () => { f.className = ''; }; f.src = stops[open].play; f.hidden = false; $('s-play').textContent = 'Back to the picture'; $('s-note').hidden = false; } else { f.hidden = true; f.removeAttribute('src'); $('s-play').textContent = 'Open the old version'; $('s-note').hidden = true; } };
$('s-ask').onclick = () => { const s = stops[open]; close(false); openChat(`Tell me about ${s.name} on ${s.when.split(',')[0]}`); };
addEventListener('keydown', e => { if (!box.open || e.target.matches('input')) return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });

// ---------- the flat archive ----------
function buildDepot() {
  const names = [...new Set(stops.map(s => s.proj))]; const all = document.createElement('button'); all.textContent = 'Everything'; all.setAttribute('aria-pressed', 'true'); $('filters').append(all, ...names.map(n => { const b = document.createElement('button'); b.textContent = projects[n].name; b.dataset.p = n; b.setAttribute('aria-pressed', 'false'); return b; }));
  $('filters').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('filters').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('grid').querySelectorAll('li').forEach(l => l.hidden = !!b.dataset.p && l.dataset.p !== b.dataset.p); };
  $('grid').append(...stops.map((s, i) => { const li = document.createElement('li'); li.dataset.p = s.proj; li.innerHTML = '<button class="card"><span class="pic"><img loading="lazy" width="640" height="400"></span><b></b><time></time><em></em></button>'; const im = li.querySelector('img'); im.src = s.thumb; im.alt = ''; li.querySelector('b').textContent = s.title; li.querySelector('time').textContent = `${s.name}, ${s.when}`; li.querySelector('em').textContent = s.caption; li.firstChild.onclick = () => show(i); return li; }));
}
function buildPairs() {
  if (!data.compared?.length) { $('compared').hidden = true; return; }
  for (const id of data.compared) { const i = stops.findIndex(s => s.id === id), s = stops[i], b = stops.find(x => x.id === s.before); const el = document.createElement('article'); el.className = 'pair';
    el.innerHTML = '<button class="two"><span><img loading="lazy" alt="" width="768" height="480"></span><span><img loading="lazy" alt="" width="768" height="480"></span></button><div><h3></h3><dl><div><dt>My commit said</dt><dd class="said"></dd></div><div><dt>Gemini saw</dt><dd class="saw"></dd></div></dl></div>';
    const [x, y] = el.querySelectorAll('img'); x.src = b.thumb; y.src = s.thumb; el.querySelector('h3').textContent = `${s.name}, ${b.when} to ${s.when.split(', ').at(-1)}`; el.querySelector('.said').textContent = s.msg; el.querySelector('.saw').textContent = s.seen; const go = el.querySelector('button'); go.setAttribute('aria-label', `Open ${s.title}`); go.onclick = () => show(i); $('pairs').append(el); }
}
function buildRhythm() {
  const P = data.patterns; if (!P) { $('rhythm').hidden = true; return; }
  const long = [...P.cuts].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0], back = P.comebacks[0], run = P.unseen[0], len = ([a, b]) => b - a + 1;
  const shapes = [['dark{3,}', `${P.cuts.length} power cuts`, `Three or more days with nothing made in public. The longest lasted ${len(long)} days, from ${dayName(long[0])} to ${dayName(long[1])}.`]];
  if (back) shapes.push(['dark{3,} burst{2,}', P.comebacks.length === 1 ? 'One real comeback' : `${P.comebacks.length} comebacks`, `After ${len(back.dark)} dark days, ${back.size} contributions landed in ${plural(len(back.burst), 'day')}, starting on ${dayName(back.burst[0])}.`]);
  if (run) shapes.push(['seen same+', `${P.unseen.length} runs of unseen work`, `Versions whose opening picture never changed. The longest was ${projects[run.proj].name}, with ${run.versions} in a row over ${run.minutes} minutes.`]);
  $('shapes').append(...shapes.map(([code, title, text]) => { const d = document.createElement('div'); d.innerHTML = '<code></code><h3></h3><p></p>'; d.children[0].textContent = code; d.children[1].textContent = title; d.children[2].textContent = text; return d; }));
  const c = $('beat'); c.setAttribute('aria-label', `${P.cuts.length} dark stretches across 2026, the longest ${len(long)} days, and the comeback in June`);
  const draw = () => { const w = c.clientWidth, h = c.clientHeight; if (!w) return; const r = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d'); c.width = w * r; c.height = h * r; g.scale(r, r); const x = d => d / 365 * w, base = h - 30, top = Math.max(...days), W = Math.max(1, w / 365 - (w > 700 ? 1 : .2)), mid = base / 2 + 14;
    P.cuts.forEach(([a, b]) => { g.fillStyle = '#062029'; g.fillRect(x(a), 34, x(b + 1) - x(a), base - 34); });
    days.forEach((n, d) => { const hot = back && d >= back.burst[0] && d <= back.burst[1], v = n ? 3 + Math.sqrt(n / top) * (base - 44) / 2 : 1; g.fillStyle = hot ? '#ffb612' : n ? '#9fd3dc' : '#3f7380'; g.fillRect(x(d), mid - v, W, v * 2); });
    g.font = '650 14px Archivo, Arial'; g.fillStyle = '#fff'; g.fillText(`${len(long)} days dark`, x(long[0]), 22); if (back) { g.fillStyle = '#ffb612'; const s = 'The comeback', m = g.measureText(s).width; g.fillText(s, Math.min(w - m, x(back.burst[0])), 22); }
    g.fillStyle = '#a9c6cc'; g.font = '600 13px Archivo, Arial'; for (let m = 0; m < 12; m += w < 640 ? 3 : 1) g.fillText(MONTH[m].slice(0, 3), x((Date.UTC(2026, m, 1) - Date.UTC(2026, 0, 1)) / 864e5), h - 6); };
  document.fonts.ready.then(draw); new ResizeObserver(draw).observe(c);
}
function buildFindings() {
  for (const f of data.findings) { const el = document.createElement('article'); el.className = 'find'; const t = document.createElement('div'); const h = document.createElement('h3'); h.textContent = f.title; const p = document.createElement('p'); p.textContent = f.text; t.append(h, p); const pics = document.createElement('div');
    if (f.days) { pics.className = 'dark-days'; pics.setAttribute('role', 'img'); pics.setAttribute('aria-label', f.alt); for (let d = f.days[0]; d <= f.days[1]; d++) { const i = document.createElement('i'); if (days[d]) i.className = 'on'; pics.append(i); } } else { pics.className = 'pics'; for (const id of f.stops) { const i = stops.findIndex(s => s.id === id); if (i < 0) continue; const b = document.createElement('button'); b.setAttribute('aria-label', `Open ${stops[i].title}`); const im = document.createElement('img'); im.src = stops[i].img; im.loading = 'lazy'; im.alt = ''; b.append(im); b.onclick = () => show(i); pics.append(b); } }
    el.append(t, pics); $('findings').querySelector('.finds').append(el); }
}
buildUndrop(data, () => sound?.horn());
// ---------- the footer: the year as a string of lights ----------
{
  const c = $('f-canvas'), bus = $('f-bus'), range = $('f-range'), topDay = Math.max(...days); let at = days.indexOf(topDay);
  const draw = () => { const w = c.clientWidth, h = c.clientHeight; if (!w) return; const r = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d'); c.width = w * r; c.height = h * r; g.scale(r, r); const x = d => 5 + d / 364 * (w - 10), y = h - 30, tall = y - 12, thin = Math.max(.7, Math.min(1.4, w / 940));
    g.fillStyle = '#2b261a'; g.fillRect(0, y, w, 6); g.fillStyle = '#5b523b'; for (let k = 0; k < w; k += 18) g.fillRect(k, y + 2.5, 9, 1);
    days.forEach((n, d) => { const top = n ? y - 16 - Math.sqrt(n / topDay) * (tall - 16) : y - 9, on = d === at; g.fillStyle = n ? (on ? '#fff' : '#7d6a34') : '#4a4331'; g.fillRect(x(d) - thin / 2, top, thin, y - top); if (!n) return; const s = 1 + Math.sqrt(n / topDay) * 1.9, glow = g.createRadialGradient(x(d), top, 0, x(d), top, s * 5); glow.addColorStop(0, 'rgba(255,182,18,.5)'); glow.addColorStop(1, 'rgba(255,182,18,0)'); g.fillStyle = glow; g.fillRect(x(d) - s * 5, top - s * 5, s * 10, s * 10); g.fillStyle = on ? '#fff' : '#ffcf66'; g.beginPath(); g.arc(x(d), top, s, 0, 7); g.fill(); });
    g.fillStyle = '#b9b09a'; g.font = '600 13px Archivo, Arial'; const step = w < 640 ? 3 : 1; for (let m = 0; m < 12; m += step) { const d = (Date.UTC(2026, m, 1) - Date.UTC(2026, 0, 1)) / 864e5; g.fillText(MONTH[m].slice(0, 3), x(d), h - 2); }
    bus.style.transform = `translateX(${Math.max(46, Math.min(w - 46, x(at)))}px)`; };
  const pick = d => { at = d; range.value = d; $('f-day').textContent = dayName(d); $('f-did').textContent = days[d] ? plural(days[d], 'contribution') : 'No contributions, so the light is off'; range.setAttribute('aria-valuetext', `${dayName(d)}, ${plural(days[d], 'contribution')}`); draw(); };
  range.oninput = () => pick(+range.value); range.onpointermove = e => { if (e.pointerType === 'mouse') { const b = range.getBoundingClientRect(); pick(Math.round(clamp((e.clientX - b.left - 5) / (b.width - 10)) * 364)); } };
  $('f-ride').onclick = () => { if (world) { riding?.kill(); world.focus(-1); riding = gsap.to(window, { scrollTo: { y: yFor(route.dayPos(at) + 4), autoKill: true }, duration: 2.4, ease: 'power3.inOut' }); } else show(stops.map((s, i) => [Math.abs(s.day - at), i]).sort((a, b) => a[0] - b[0])[0][1]); };
  pick(at); document.fonts.ready.then(draw); new ResizeObserver(draw).observe($('f-canvas')); $('f-ask').onclick = () => openChat();
}
setupChat(data, i => { if (world) { rideTo(i); } else show(i); });
$('ask').onclick = () => openChat();
