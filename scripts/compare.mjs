// Shows Gemini two versions of the same product, without the commit message, and asks what changed.
// The page then sets that beside what the commit said. Needs GEMINI_API_KEY. Usage: node scripts/compare.mjs
import fs from 'node:fs'; import { MODELS } from '../api/conductor.js';
const key = process.env.GEMINI_API_KEY; if (!key) { console.error('Set GEMINI_API_KEY first.'); process.exit(1); }
const a = JSON.parse(fs.readFileSync('public/data/archive.json')), file = 'data/seen.json', seen = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
const img = s => ({ inlineData: { mimeType: 'image/webp', data: fs.readFileSync('public' + s.img).toString('base64') } });
const ask = 'These are two pictures of the same website, the earlier one first. You are not told why it changed. In one plain sentence of at most 28 words, say what a visitor would notice. If they look the same, say so. Describe only what is visible.';
for (const [i, s] of a.stops.entries()) {
  const before = a.stops.slice(0, i).reverse().find(x => x.proj === s.proj && x.sha); if (!s.sha || !before || seen[s.id]) continue;
  for (const model of MODELS.slice(1).concat(MODELS[0])) try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, signal: AbortSignal.timeout(40000), body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: ask }, img(before), img(s)] }], generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: { change: { type: 'STRING' }, same: { type: 'BOOLEAN' } }, required: ['change', 'same'] } } }) });
    if (!r.ok) throw Error(model + ' ' + r.status); const o = JSON.parse((await r.json()).candidates[0].content.parts.filter(p => !p.thought).map(p => p.text).join('')); seen[s.id] = { ...o, model, before: before.id }; fs.writeFileSync(file, JSON.stringify(seen, null, 1)); console.log(s.id, '|', o.change); break;
  } catch (e) { console.warn(s.id, e.message); }
}
