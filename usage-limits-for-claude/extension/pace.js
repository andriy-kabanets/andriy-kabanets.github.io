// Shared helpers: labels + linear pace forecast.
// Forecast assumes usage so far in the current window continues at the same average rate.

const UW_LABELS = {
  five_hour: "Session (5 h)",
  seven_day: "Weekly — all models",
  seven_day_opus: "Weekly — Opus",
  seven_day_sonnet: "Weekly — Sonnet",
  seven_day_oauth_apps: "Weekly — apps",
  extra_usage: "Extra usage — monthly limit",
};
const UW_ORDER = Object.keys(UW_LABELS);

function uwLabel(key) {
  return UW_LABELS[key] || key.replace(/_/g, " ");
}

function uwWindowMs(key) {
  if (key.startsWith("five_hour")) return 5 * 3600e3;
  if (key.startsWith("seven_day")) return 7 * 24 * 3600e3;
  return null;
}

// Returns null when there is not enough signal, otherwise:
// { projected: % expected at reset, hitAt: Date | null (when 100% is reached before reset) }
function uwPace(item, now = Date.now()) {
  const len = uwWindowMs(item.key);
  if (!len || !item.resetsAt || item.used <= 0) return null;
  const reset = new Date(item.resetsAt).getTime();
  const start = reset - len;
  const elapsed = now - start;
  if (elapsed < len * 0.05 || elapsed >= len) return null; // too early or window over
  const rate = item.used / elapsed; // % per ms
  const projected = item.used + rate * (reset - now);
  const hitAt = projected > 100 ? new Date(now + (100 - item.used) / rate) : null;
  return { projected, hitAt };
}

function uwTime(d) {
  return new Date(d).toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" });
}
