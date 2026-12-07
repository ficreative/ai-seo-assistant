// Turns hourly audit snapshots into one point per day (the last score of each day),
// so a 90-day range reads as a clean line instead of the first 30 hourly samples.

function dayKey(date) {
  const d = new Date(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function dailyScoreSeries(snapshots = []) {
  const byDay = new Map();
  for (const snapshot of snapshots) {
    if (!snapshot?.createdAt) continue;
    const key = dayKey(snapshot.createdAt);
    const existing = byDay.get(key);
    if (!existing || new Date(snapshot.createdAt) >= new Date(existing.createdAt)) {
      byDay.set(key, { day: key, createdAt: new Date(snapshot.createdAt).toISOString(), averageScore: Number(snapshot.averageScore) || 0 });
    }
  }
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
}
