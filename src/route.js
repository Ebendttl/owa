// Where a date sits on the road. Quiet days are short; a day with stops is stretched to fit them.
export const DAY = 7, GAP = 44, HEAD = 60, TAIL = 110;
export function makeRoute(stops, days = 365) {
  const per = new Array(days).fill(0); stops.forEach(s => per[s.day]++);
  const start = [HEAD]; for (let d = 0; d < days; d++) start.push(start[d] + Math.max(DAY, per[d] * GAP));
  const seen = {};
  const at = stops.map(s => { const n = seen[s.day] = (seen[s.day] ?? -1) + 1; return start[s.day] + (n + .5) * Math.max(DAY, per[s.day] * GAP) / per[s.day]; });
  const end = start[days], length = end + TAIL;
  const dayAt = s => { if (s < start[0]) return -1; if (s >= end) return days; let a = 0, b = days; while (b - a > 1) { const m = (a + b) >> 1; start[m] <= s ? a = m : b = m; } return a; };
  const x = s => 34 * Math.sin(s * .0021) + 15 * Math.sin(s * .0057 + 1), y = s => 1.2 * Math.sin(s * .004);
  const heading = s => Math.atan2(x(s - 1) - x(s + 1), 2);           // rotation.y that turns -z to point down the road
  return { start, at, end, length, dayAt, x, y, heading, dayPos: d => start[Math.max(0, Math.min(days, d))] };
}
