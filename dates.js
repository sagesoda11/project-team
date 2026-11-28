// dates.js — small date helpers.
// Dates are stored as "YYYY-MM-DD" strings in the user's LOCAL time zone.
// (Avoid date.toISOString() for this: it converts to UTC and can shift the day.)

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function fromDateKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function addDays(date, n) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + n);
  return copy;
}

// Every date key from startKey to endKey, inclusive.
function daysBetween(startKey, endKey) {
  const keys = [];
  let day = fromDateKey(startKey);
  let key = startKey;
  while (key <= endKey) {
    keys.push(key);
    day = addDays(day, 1);
    key = toDateKey(day);
  }
  return keys;
}

function formatLong(key) {
  return fromDateKey(key).toLocaleDateString(undefined, {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });
}

function formatShort(key) {
  return fromDateKey(key).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// "HH:MM" (24-hour) for a Date. Sorts correctly as plain text.
function timeKey(date = new Date()) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

// "14:30" -> "2:30 PM" (or 24-hour, depending on the phone's settings)
function formatClock(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function formatClockFromDate(date) {
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

// Shorthand used by the other files: $("some-id") finds an element.
const $ = (id) => document.getElementById(id);
