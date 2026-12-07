// Human-friendly dates for the admin UI ("Today 16:15", "3 days ago").
// Pure functions so they can be unit tested; render them on the client only,
// because the server does not know the merchant's time zone.

function toDate(value) {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function lang(locale) {
  return String(locale || "").toLowerCase().startsWith("tr") ? "tr-TR" : "en-US";
}

function startOfDay(date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

/** "Just now", "5 min ago", "Today 16:15", "Yesterday 09:02", "3 days ago", "7 Dec 2026". */
export function formatRelativeTime(value, locale = "en", now = new Date()) {
  const date = toDate(value);
  if (!date) return "";
  const tr = lang(locale) === "tr-TR";
  const diffMs = now.getTime() - date.getTime();
  const minutes = Math.round(diffMs / 60000);
  const time = date.toLocaleTimeString(lang(locale), { hour: "2-digit", minute: "2-digit" });

  if (diffMs >= 0 && minutes < 1) return tr ? "Az önce" : "Just now";
  if (diffMs >= 0 && minutes < 60) return tr ? `${minutes} dk önce` : `${minutes} min ago`;

  const dayDiff = Math.round((startOfDay(now) - startOfDay(date)) / 86400000);
  if (dayDiff === 0) return tr ? `Bugün ${time}` : `Today ${time}`;
  if (dayDiff === 1) return tr ? `Dün ${time}` : `Yesterday ${time}`;
  if (dayDiff > 1 && dayDiff < 7) return tr ? `${dayDiff} gün önce` : `${dayDiff} days ago`;
  return date.toLocaleDateString(lang(locale), {
    day: "numeric",
    month: "short",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

/** Full date and time for tooltips: "7 Ara 2026 16:15". */
export function formatFullDate(value, locale = "en") {
  const date = toDate(value);
  if (!date) return "";
  return date.toLocaleString(lang(locale), { dateStyle: "medium", timeStyle: "short" });
}
