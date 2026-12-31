import { answer } from './conductor.js';
const $ = id => document.getElementById(id); let data, go, history = [];
export function setupChat(d, onGo) {
  data = d; go = onGo; $('chat-close').onclick = () => { $('chat').hidden = true; $('ask').focus(); };
  $('chips').append(...['Which day was busiest?', 'What broke this year?', 'Take me to PULSAR’s rewrite', 'How were these rebuilt?', 'What is AskPay?'].map(t => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => ask(t); return b; }));
  $('chat-form').onsubmit = e => { e.preventDefault(); const t = $('q').value.trim(); if (t) { $('q').value = ''; ask(t); } };
  $('chat').addEventListener('keydown', e => { if (e.key === 'Escape') $('chat-close').click(); });
}
export function openChat(question) { const c = $('chat'); c.hidden = false; if (!$('log').children.length) say('Welcome aboard! Ask me about any project, any date, or how the year went. I can take you straight to the stop.'); question ? ask(question) : $('q').focus(); }
function say(text, who = 'him', stops = []) { const m = document.createElement('div'); m.className = 'msg ' + who; m.textContent = text; $('log').append(m); if (stops.length) { const g = document.createElement('div'); g.className = 'go'; for (const id of stops) { const i = data.stops.findIndex(s => s.id === id); if (i < 0) continue; const b = document.createElement('button'); b.textContent = `Ride to ${data.stops[i].name}, ${data.stops[i].when.split(',')[0]}`; b.onclick = () => { if (innerWidth < 900) $('chat').hidden = true; go(i); }; g.append(b); } $('log').append(g); } $('log').scrollTop = 1e6; return m; }
async function ask(q) {
  say(q, 'me'); const wait = say('…'); let r = null;
  try { const res = await fetch('/api/conductor', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q, history: history.slice(-6) }), signal: AbortSignal.timeout(14000) }); if (res.ok && res.headers.get('content-type')?.includes('json')) r = await res.json(); } catch { /* the built-in answers take over */ }
  if (r?.text) $('chat-mode').textContent = 'Answering with Gemini, from the archive'; else { r = answer(q, data); $('chat-mode').textContent = 'Answering from the archive on this page'; }
  wait.remove(); say(r.text, 'him', r.stops || []); history.push({ q, a: r.text });
}
