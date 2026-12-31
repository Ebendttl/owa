// Collects the raw record of 2026: the contribution calendar and every deployment address, then visits each address.
// Needs the GitHub CLI, signed in. Usage: node scripts/collect.mjs [--visit]
import { execFileSync as run } from 'node:child_process';
import fs from 'node:fs';
const gh = q => { for (let i = 0; ; i++) try { return JSON.parse(run('gh', ['api', 'graphql', '-f', 'query=' + q], { encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] })).data; } catch (e) { if (i > 7) throw e; } };
const day = iso => Math.floor((new Date(new Date(iso).getTime() + 36e5) - Date.UTC(2026, 0, 1)) / 864e5); // Lagos is UTC+1
const OWNER = 'Ebendttl', REPOS = ['AskPay', 'DFund', 'MindPulse', 'PULSAR', 'PulseGrid', 'Stacks-Aegis', 'TradeLink', 'Vouch', 'chain-reaction', 'gatepass', 'iq-gen', 'iranti', 'payflow-protocol', 'pinpoint', 'reol-nexus', 'trackr'];

if (!fs.existsSync('data/calendar.json')) {
  const c = gh(`{user(login:"${OWNER}"){contributionsCollection(from:"2026-01-01T00:00:00Z",to:"2026-12-31T23:59:59Z"){contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`).user.contributionsCollection.contributionCalendar;
  const days = c.weeks.flatMap(w => w.contributionDays).filter(d => d.date.startsWith('2026')).map(d => d.contributionCount);
  fs.writeFileSync('data/calendar.json', JSON.stringify({ counted: new Date().toISOString(), total: c.totalContributions, days }));
}
let list = fs.existsSync('data/addresses.json') ? JSON.parse(fs.readFileSync('data/addresses.json')) : null;
if (!list) {
  const seen = new Map();
  for (const repo of REPOS) for (let after = ''; ;) {
    const d = gh(`{repository(owner:"${OWNER}",name:"${repo}"){deployments(first:100${after},orderBy:{field:CREATED_AT,direction:ASC}){pageInfo{hasNextPage endCursor} nodes{createdAt commitOid latestStatus{environmentUrl}}}}}`).repository.deployments;
    for (const n of d.nodes) { const u = n.latestStatus?.environmentUrl; if (u && n.createdAt >= '2026') seen.has(u) || seen.set(u, { url: u, repo, at: n.createdAt, sha: n.commitOid?.slice(0, 8), day: day(n.createdAt) }); }
    if (!d.pageInfo.hasNextPage) break; after = `,after:"${d.pageInfo.endCursor}"`;
  }
  list = [...seen.values()];
}
if (process.argv.includes('--visit')) {
  const todo = list.filter(a => !a.state || a.state === 'none');
  const visit = async a => { try { const r = await fetch(a.url, { redirect: 'manual', signal: AbortSignal.timeout(20000) }); a.state = r.headers.get('x-vercel-error') === 'DEPLOYMENT_NOT_FOUND' || r.status === 404 ? 'gone' : /vercel\.com\/(login|sso)/.test(r.headers.get('location') || '') || r.status === 401 ? 'login' : r.ok || r.status < 400 ? 'open' : 'none'; } catch { a.state = 'none'; } a.seen = new Date().toISOString(); };
  await Promise.all(Array.from({ length: 10 }, async () => { while (todo.length) await visit(todo.shift()); }));
}
fs.writeFileSync('data/addresses.json', JSON.stringify(list, null, 0).replaceAll('},{', '},\n{'));
console.log(list.length, 'addresses', list.reduce((o, a) => (o[a.state] = (o[a.state] || 0) + 1, o), {}));
