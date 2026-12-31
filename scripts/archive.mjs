// Turns the raw record and the rebuilt pictures into the one file the site reads.
import fs from 'node:fs'; import { execFileSync as run } from 'node:child_process';
const J = f => JSON.parse(fs.readFileSync(f)), LAB = process.env.OWA_LAB || process.env.HOME + '/projects/owa-lab', SAVED = process.env.OWA_SAVED || process.env.HOME + '/portfolio-site/public/images/projects';
const cal = J('data/calendar.json'), addr = J('data/addresses.json'), projects = J('data/projects.json'), log = {}; for (const j of fs.readFileSync(LAB + '/out/log.jsonl', 'utf8').trim().split('\n').map(l => JSON.parse(l))) if (!log[j.proj + j.sha]?.ok) log[j.proj + j.sha] = j;
const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], local = iso => new Date(new Date(iso).getTime() + 36e5), day = iso => Math.floor((local(iso) - Date.UTC(2026, 0, 1)) / 864e5);
const words = (iso, time) => { const d = local(iso), h = String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); return `${d.getUTCDate()} ${M[d.getUTCMonth()]}${time ? ', ' + h : ''}`; };
fs.mkdirSync('public/shots', { recursive: true }); fs.mkdirSync('public/thumbs', { recursive: true });
const seen = fs.existsSync('data/seen.json') ? J('data/seen.json') : {};
const stops = [], missing = [], art = [];
for (const s of J('data/stops.json')) {
  const r = s.sha && log[s.proj + s.sha], src = s.saved ? `${SAVED}/${s.saved}` : `${LAB}/out/shots/${s.proj}-${s.sha}.png`;
  if (!fs.existsSync(src) || (s.sha && !r?.ok)) { missing.push(s.id); continue; }
  const repo = projects[s.proj].repo.split('/').pop(), twin = s.sha && addr.find(a => a.repo === repo && a.state === 'gone' && a.sha?.startsWith(s.sha.slice(0, 7)));
  const at = s.deployed || r?.at || s.at + 'T11:00:00Z', dead = s.dead || (s.deadDay && addr.filter(a => a.repo === 'AskPay' && a.state === 'gone' && a.day === day(at)).map(a => a.url.replace('https://', ''))[0]) || twin?.url.replace('https://', '') || undefined;
  if (s.dead && addr.find(a => a.url === 'https://' + s.dead)?.state !== 'gone') throw Error(s.dead + ' is not recorded as gone');
  art.push([src, `public/shots/${s.id}.webp`, `public/thumbs/${s.id}.webp`]);
  stops.push({ id: s.id, proj: s.proj, name: projects[s.proj].name, sha: s.sha?.slice(0, 8), day: day(at), t: +new Date(at), when: words(at, !!s.sha), title: s.title, caption: s.caption, msg: r?.msg?.split('\n')[0], img: `/shots/${s.id}.webp`, thumb: `/thumbs/${s.id}.webp`, seen: seen[s.id]?.change, before: seen[s.id]?.before, dead, play: fs.existsSync(`public/play/${s.id}/index.html`) ? `/play/${s.id}/index.html` : undefined });
}
stops.sort((a, b) => a.t - b.t); stops.forEach(s => delete s.t);
const restored = fs.existsSync('data/restored') ? fs.readdirSync('data/restored').map(f => J('data/restored/' + f)).filter(r => fs.existsSync(`${LAB}/out/shots/${r.id}.png`)).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).map(r => { art.push([`${LAB}/out/shots/${r.id}.png`, `public/shots/${r.id}.webp`, `public/thumbs/${r.id}.webp`]); return { id: r.id, proj: r.proj, sha: r.sha, when: words(r.at), at: r.at, msg: r.msg, img: `/shots/${r.id}.webp`, thumb: `/thumbs/${r.id}.webp`, wrote: r.wrote, author: r.author, tries: r.tries.filter(t => t.files).map(t => ({ model: t.model, seconds: t.seconds, files: t.files, up: t.result === 'a screen', result: t.result.split('\n')[0].slice(0, 110) })), code: Object.entries(r.files).filter(([f]) => !r.changed.includes(f)).map(([file, code]) => ({ file, code })) }; }) : [];
run('python3', ['-c', `
import sys,json
from PIL import Image
for a,b,c in json.loads(sys.stdin.read()):
    im=Image.open(a).convert('RGB'); w,h=im.size; r=1.6
    if w/h>r: nw=int(h*r); x=0 if w>1200 else (w-nw)//2; im=im.crop((x,0,x+nw,h))
    else: nh=int(w/r); im=im.crop((0,0,w,nh))
    im.resize((1280,800),Image.LANCZOS).save(b,quality=80,method=6); im.resize((768,480),Image.LANCZOS).save(c,quality=74,method=6)
`], { input: JSON.stringify(art), stdio: ['pipe', 'inherit', 'inherit'] });
const count = s => addr.filter(a => a.state === s).length, dark = cal.days.slice(0, 60);
const findings = [
  { id: 'pulsar', title: 'PULSAR could not start for 79 days', text: 'From 5 August to 23 October its history has no file to start from, because I was rewriting it from the inside. My commit graph shows steady work. A visitor would have seen a blank page.', stops: ['pulsar-3', 'pulsar-4'] },
  { id: 'minutes', title: 'A business got its front door in 81 minutes', text: 'At 04:59 on 30 June, REOL Nexus still showed the starter kit it was made from. By 06:20 it had a name, a green, a gold and three services to book. In the commit list those are two ordinary lines.', stops: ['reol-1', 'reol-2'] },
  { id: 'key', title: 'Git saved my code, but not the services it leaned on', text: 'TrackR came back exactly as I left it, and its map now says API KEY REQUIRED. The company behind the map tiles has closed them since. A perfect rebuild can still have a hole in it.', stops: ['trackr-1', 'trackr-2'] },
  { id: 'pixels', title: 'I worked for an hour and the first screen did not move', text: 'On 23 June I redesigned Mealmagic, then added an oracle and a cooking mode. I rebuilt six of those later versions, and all of them open on the same picture, pixel for pixel. The work was real, but it sat one click too deep to be noticed.' + (seen['meal-4']?.same ? ' Gemini compared the first and the last without being told anything, and called them identical.' : ''), stops: ['meal-3', 'meal-4'] },
  { id: 'dark', title: 'The year began in the dark', text: `January has ${cal.days.slice(0, 31).reduce((a, b) => a + b, 0) === 1 ? 'one contribution' : cal.days.slice(0, 31).reduce((a, b) => a + b, 0) + ' contributions'}. July has ${cal.days.slice(181, 212).reduce((a, b) => a + b, 0)}. The street lights on this road are on only for days when I made something in public, so you drive the first weeks by headlight.`, days: [0, 59], alt: `The first 60 days of 2026, with ${dark.filter(Boolean).length} lit` },
];
const compared = ['meal-4', 'trackr-3', 'meal-2', 'mind-2'].filter(i => stops.find(s => s.id === i)?.seen);
const P = fs.existsSync('data/patterns.json') ? J('data/patterns.json') : null, dayOf = s => Math.round((Date.parse(s) - Date.UTC(2026, 0, 1)) / 864e5);
const patterns = P && { cuts: P.power_cuts.map(c => [dayOf(c.from_day), dayOf(c.to_day)]), comebacks: P.comebacks.map(c => ({ dark: [dayOf(c.went_dark), dayOf(c.came_back) - 1], burst: [dayOf(c.came_back), dayOf(c.burst_ended)], size: c.burst_size })), unseen: P.invisible_work.map(w => ({ proj: w.project, versions: w.versions_nobody_saw, minutes: w.minutes_spent })) };
const out = { restored, session: J('data/undrop.json'), patterns, compared, made: new Date().toISOString().slice(0, 10), totals: { all: addr.length, gone: count('gone'), login: count('login'), open: count('open'), none: count('none') }, days: cal.days, stops, projects, dead: addr.filter(a => ['gone', 'login'].includes(a.state)).map(a => ({ day: a.day, state: a.state })), findings, openSource: 'In 2026 Ebenezer also sent fixes to other people’s projects, including Hintents, Nester, PulsarTrack, Soroban Registry and Stellar Intel, where they were merged. Two of his entries to the BYTEX trading engine hackathon are shortlisted.' };
fs.writeFileSync('public/data/archive.json', JSON.stringify(out)); { const h = fs.readFileSync('index.html', 'utf8'); fs.writeFileSync('index.html', h.replace(/id="n-gone">\d+/, `id="n-gone">${out.totals.gone}`).replace(/id="n-all">\d+/, `id="n-all">${out.totals.all}`).replace(/\d+ of \d+ addresses/, `${out.totals.gone} of ${out.totals.all} addresses`)); }
console.log(stops.length, 'stops; missing:', missing.join(' ') || 'none', out.totals);
