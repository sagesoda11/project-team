// dates.js — small date helpers.
// Dates are stored as "YYYY-MM-DD" strings in the user's LOCAL time zone.
// (Avoid date.toISOString() for this: it converts to UTC and can shift the day.)

export function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function fromDateKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date, n) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + n);
  return copy;
}

export function formatLong(key) {
  return fromDateKey(key).toLocaleDateString(undefined, {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });
}

export function formatShort(key) {
  return fromDateKey(key).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
