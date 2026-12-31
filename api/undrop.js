// Every visitor may delete my year. Snowflake gives them a copy of their own that shares the same storage (a zero-copy clone), really
// drops it, really fails to find it, and really brings it back with UNDROP. None of these needs a warehouse, so it costs next to nothing.
import crypto from 'node:crypto';
const { SNOWFLAKE_ACCOUNT: ACC = '', SNOWFLAKE_SITE_KEY: PEM = '', SNOWFLAKE_SITE_USER: USER = 'OWA_SITE' } = process.env, hits = new Map(); let jwt = null;
const b64 = x => Buffer.from(x).toString('base64url');
export function token(now = Date.now()) {
  if (jwt && jwt.until > now + 60_000) return jwt.value; const key = crypto.createPrivateKey(PEM.replace(/\\n/g, '\n')), who = `${ACC.toUpperCase()}.${USER.toUpperCase()}`, print = 'SHA256:' + crypto.createHash('sha256').update(crypto.createPublicKey(key).export({ type: 'spki', format: 'der' })).digest('base64'), iat = Math.floor(now / 1000), head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' })), body = b64(JSON.stringify({ iss: `${who}.${print}`, sub: who, iat, exp: iat + 3000 }));
  jwt = { until: now + 3_000_000, value: `${head}.${body}.${crypto.sign('RSA-SHA256', Buffer.from(`${head}.${body}`), key).toString('base64url')}` }; return jwt.value; }
async function sql(statement) { const pat = !PEM && process.env.SNOWFLAKE_TOKEN, base = `https://${ACC}.snowflakecomputing.com/api/v2/statements`, headers = { authorization: `Bearer ${pat || token()}`, 'content-type': 'application/json', accept: 'application/json', 'X-Snowflake-Authorization-Token-Type': pat ? 'PROGRAMMATIC_ACCESS_TOKEN' : 'KEYPAIR_JWT' }, t = Date.now(); let r = await fetch(base, { method: 'POST', headers, body: JSON.stringify({ statement, timeout: 20 }), signal: AbortSignal.timeout(12000) }), j = await r.json(); for (let i = 0; r.status === 202 && i < 20; i++) { await new Promise(s => setTimeout(s, 250)); r = await fetch(`${base}/${j.statementHandle}`, { headers }); j = await r.json(); } if (r.status === 401 || r.status === 403) throw Error('Snowflake did not let the site in: ' + j.message); return { sql: statement, ok: r.ok, said: r.ok ? (j.data?.[0]?.length === 1 ? j.data[0][0] : j.message) : j.message.replace(/^SQL compilation error:\s*/, '').split('\n')[0].replace(/ Your primary role.*/, ''), query: j.statementHandle, ms: Date.now() - t, rows: j.data }; }
const show = ({ rows, ...x }) => x, allowed = ip => { const now = Date.now(), h = (hits.get(ip) || []).filter(t => now - t < 60_000); h.push(now); hits.set(ip, h); if (hits.size > 5000) hits.clear(); return h.length <= 15; };
export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store'); if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' }); if (!ACC || !(PEM || process.env.SNOWFLAKE_TOKEN)) return res.status(503).json({ error: 'Snowflake is not connected.' });
  if (!allowed(String(req.headers['x-forwarded-for'] || 'local').split(',')[0])) return res.status(429).json({ error: 'Too many tries. Wait a minute.' });
  const { step, id } = req.body || {}; if (step !== 'copy' && !/^[A-F0-9]{12}$/.test(id || '')) return res.status(400).json({ error: 'Unknown copy.' });
  const me = step === 'copy' ? crypto.randomBytes(6).toString('hex').toUpperCase() : id, T = `OWA.VISITORS.YEAR_${me}`, look = () => sql(`describe table ${T}`), count = async () => { const r = await sql(`show tables like 'YEAR_${me}' in schema OWA.VISITORS`); return r.rows?.[0] ? +r.rows[0].find((v, i) => i > 5 && /^\d+$/.test(v || '')) : null; };
  try {
    if (step === 'copy') { const a = await sql(`create table ${T} clone OWA.YEAR.DAYS`); if (!a.ok) throw Error(a.said); return res.status(200).json({ id: me, steps: [show(a)], days: await count() }); }
    if (step === 'drop') { const a = await sql(`drop table ${T}`), b = await look(); return res.status(200).json({ id: me, steps: [show(a), show(b)], days: 0 }); }
    if (step === 'undrop') { const a = await sql(`undrop table ${T}`), days = a.ok ? await count() : 0; if (a.ok) await sql(`drop table ${T}`); return res.status(200).json({ id: me, steps: [show(a)], days }); } // tidied away afterwards
    return res.status(400).json({ error: 'Unknown step.' });
  } catch (e) { console.warn('undrop:', e.message); return res.status(502).json({ error: 'Snowflake did not answer.' }); }
}
