// Streak = days in a row (ending today, or yesterday if today has nothing yet) with at least one job-search action.
// Days are local calendar days, so this runs in the browser with the user's own time zone.
export const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export function streakStats(times: (string | Date)[], now = new Date()) {
  const days = new Set(times.map(t => dayKey(new Date(t))));
  const back = (n: number) => { const d = new Date(now); d.setDate(d.getDate() - n); return d; };
  let start = days.has(dayKey(now)) ? 0 : 1, current = 0;
  while (days.has(dayKey(back(start + current)))) current++;
  // Longest run anywhere in the history.
  const sorted = [...new Set(times.map(t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }))].sort((a, b) => a - b);
  let best = 0, run = 0, prev = NaN;
  for (const t of sorted) { run = Math.round((t - prev) / 864e5) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = t; }
  return { current, best: Math.max(best, current), today: days.has(dayKey(now)), days };
}
