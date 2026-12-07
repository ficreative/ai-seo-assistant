import { useEffect, useState } from "react";
import { formatFullDate, formatRelativeTime } from "../format.js";

/**
 * Relative date ("Today 16:15") with the full date on hover. Rendered after hydration so the
 * merchant's own time zone is used and server/client markup never disagree.
 */
export function RelativeTime({ value, locale = "en" }) {
  const [now, setNow] = useState(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  if (!value) return null;
  if (!now) return <span suppressHydrationWarning>&nbsp;</span>;
  return <time dateTime={new Date(value).toISOString()} title={formatFullDate(value, locale)}>{formatRelativeTime(value, locale, now)}</time>;
}
