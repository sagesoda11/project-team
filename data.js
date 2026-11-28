// data.js — the ONLY file that knows where data is stored.
//
// Right now everything is saved in the browser's localStorage, on this device only.
// When the backend is ready, replace the body of each function with a
// fetch() call to the server. Every function is already async, so the
// rest of the app (which uses `await getEntry(...)` etc.) won't need to change.
//
// Daily entry shape (agree on this with the backend team):
// {
//   date: "2026-11-21",                 // YYYY-MM-DD, local date
//   sleepHours: 6.5,                    // number, or null if not logged
//   sleepQuality: "poor",               // "poor" | "fair" | "good" | null
//   nightWakings: 2,                    // number
//   wandered: false,                    // got up / wandered during the night
//   mood: { patient: 3, caregiver: 2 }, // 1 (very low) to 5 (very good), or null if not logged
//   missedMeds: 1,                      // manual counter
//   skillCounts: { "Using the TV remote": 2 },  // times each lost skill was noticed that day
//   notes: "Restless after dinner"
// }
// (Older entries that used `forgottenSkills: ["..."]` are converted automatically on read.)
//
// Reminder shape: { id, time: "08:00", label: "Donepezil 10 mg", category: "medication" }
//
// Dose log shape (what happened to each reminder on each day):
// { "2026-11-21": { "<reminderId>": { status: "given"|"skipped"|"done"|"pending",
//                                     at: ISO time, label, category, time, snoozeUntil?: ms } } }


const ENTRIES_KEY = "cc_entries";
const REMINDERS_KEY = "cc_reminders";
const DOSES_KEY = "cc_doses";
const SAVED_KEY = "cc_saved";
const NOTIFIED_KEY = "cc_notified";

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value)); // throws if the browser blocks storage; app.js shows a message
}

// crypto.randomUUID only exists on https and localhost; this also works when testing over Wi-Fi.
function uid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return "id-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

// Fills in anything an older or partial entry is missing.
function normalizeEntry(e) {
  const skillCounts = { ...(e.skillCounts || {}) };
  if (!e.skillCounts) {
    for (const s of e.forgottenSkills || []) skillCounts[s] = 1;
  }
  return {
    date: e.date,
    sleepHours: e.sleepHours ?? null,
    sleepQuality: e.sleepQuality ?? null,
    nightWakings: e.nightWakings ?? 0,
    wandered: !!e.wandered,
    mood: { patient: e.mood?.patient ?? null, caregiver: e.mood?.caregiver ?? null },
    missedMeds: e.missedMeds ?? 0,
    skillCounts,
    notes: e.notes ?? "",
  };
}

// ---------- Daily entries ----------

async function getAllEntries() {
  const raw = readJSON(ENTRIES_KEY, {}); // object keyed by date
  const out = {};
  for (const [date, entry] of Object.entries(raw)) out[date] = normalizeEntry(entry);
  return out;
}

async function getEntry(date) {
  const all = await getAllEntries();
  return all[date] || null;
}

async function getEntriesInRange(startDate, endDate) {
  // YYYY-MM-DD strings sort correctly as plain text, so string comparison works.
  const all = await getAllEntries();
  return Object.values(all)
    .filter((e) => e.date >= startDate && e.date <= endDate)
    .sort((a, b) => a.date.localeCompare(b.date));
}

async function saveEntry(entry) {
  const all = readJSON(ENTRIES_KEY, {});
  all[entry.date] = normalizeEntry(entry);
  writeJSON(ENTRIES_KEY, all);
  return all[entry.date];
}

async function deleteEntry(date) {
  const all = readJSON(ENTRIES_KEY, {});
  delete all[date];
  writeJSON(ENTRIES_KEY, all);
}

// ---------- Reminders ----------

async function getReminders() {
  return readJSON(REMINDERS_KEY, []);
}

async function saveReminder(reminder) {
  const list = await getReminders();
  const withId = { ...reminder, id: reminder.id || uid() };
  list.push(withId);
  writeJSON(REMINDERS_KEY, list);
  return withId;
}

async function deleteReminder(id) {
  const list = await getReminders();
  writeJSON(REMINDERS_KEY, list.filter((r) => r.id !== id));
}

// ---------- Dose log: given / skipped / done, per reminder per day ----------

async function getDoseDay(date) {
  return readJSON(DOSES_KEY, {})[date] || {};
}

async function getDosesInRange(startDate, endDate) {
  const all = readJSON(DOSES_KEY, {});
  const out = [];
  for (const [date, day] of Object.entries(all)) {
    if (date < startDate || date > endDate) continue;
    for (const [id, rec] of Object.entries(day)) out.push({ date, id, ...rec });
  }
  return out;
}

function doseRecord(reminder, status, extra = {}) {
  return {
    status,
    at: new Date().toISOString(),
    label: reminder.label,
    category: reminder.category,
    time: reminder.time,
    ...extra,
  };
}

async function setDose(date, reminder, status) {
  const all = readJSON(DOSES_KEY, {});
  all[date] = all[date] || {};
  all[date][reminder.id] = doseRecord(reminder, status);
  writeJSON(DOSES_KEY, all);
}

async function snoozeDose(date, reminder, untilMs) {
  const all = readJSON(DOSES_KEY, {});
  all[date] = all[date] || {};
  all[date][reminder.id] = doseRecord(reminder, "pending", { snoozeUntil: untilMs });
  writeJSON(DOSES_KEY, all);
}

async function clearDose(date, reminderId) {
  const all = readJSON(DOSES_KEY, {});
  if (all[date]) {
    delete all[date][reminderId];
    if (Object.keys(all[date]).length === 0) delete all[date];
  }
  writeJSON(DOSES_KEY, all);
}

// ---------- Library bookmarks ----------

async function getSaved() {
  return readJSON(SAVED_KEY, []);
}

async function toggleSaved(id) {
  const saved = await getSaved();
  const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
  writeJSON(SAVED_KEY, next);
  return next.includes(id);
}

// ---------- Which alerts were already shown (so each one only fires once) ----------

async function hasNotified(key) {
  const n = readJSON(NOTIFIED_KEY, {});
  return n.date === toDateKey(new Date()) && (n.keys || []).includes(key);
}

async function markNotified(key) {
  const today = toDateKey(new Date());
  let n = readJSON(NOTIFIED_KEY, {});
  if (n.date !== today) n = { date: today, keys: [] };
  if (!n.keys.includes(key)) n.keys.push(key);
  writeJSON(NOTIFIED_KEY, n);
}

// ---------- Testing helpers ----------

async function clearAllData() {
  for (const key of [ENTRIES_KEY, REMINDERS_KEY, DOSES_KEY, SAVED_KEY, NOTIFIED_KEY]) {
    localStorage.removeItem(key);
  }
}

async function loadSampleData() {
  const skills = ["Using the TV remote", "Getting dressed", "Recognizing family", "Using utensils"];
  const qualities = ["poor", "fair", "good"];
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const today = new Date();

  const reminders = [
    { id: uid(), time: "08:00", label: "Morning medications", category: "medication" },
    { id: uid(), time: "10:00", label: "Glass of water", category: "hydration" },
    { id: uid(), time: "12:30", label: "Lunch, offer fluids", category: "diet" },
    { id: uid(), time: "15:00", label: "Seated stretches (as advised by the doctor)", category: "exercise" },
    { id: uid(), time: "18:00", label: "Evening medications", category: "medication" },
    { id: uid(), time: "21:00", label: "Bedtime medications", category: "medication" },
  ];

  const entries = {};
  for (let i = 0; i < 45; i++) {
    if (Math.random() < 0.2) continue; // some days not logged, like real life
    const date = toDateKey(addDays(today, -i));
    const noticed = Math.random() < 0.3 ? { [pick(skills)]: 1 + Math.floor(Math.random() * 3) } : {};
    entries[date] = {
      date,
      sleepHours: Math.round((4 + Math.random() * 5) * 2) / 2,
      sleepQuality: pick(qualities),
      nightWakings: Math.floor(Math.random() * 5),
      wandered: Math.random() < 0.15,
      mood: { patient: 1 + Math.floor(Math.random() * 5), caregiver: 1 + Math.floor(Math.random() * 5) },
      missedMeds: Math.random() < 0.25 ? 1 : 0,
      skillCounts: noticed,
      notes: "",
    };
  }

  const doses = {};
  for (let i = 1; i <= 14; i++) {
    const date = toDateKey(addDays(today, -i));
    doses[date] = {};
    for (const r of reminders) {
      if (Math.random() < 0.1) continue; // not recorded that day
      const isMed = r.category === "medication";
      doses[date][r.id] = doseRecord(r, isMed ? (Math.random() < 0.88 ? "given" : "skipped") : "done");
    }
  }

  writeJSON(ENTRIES_KEY, entries);
  writeJSON(REMINDERS_KEY, reminders);
  writeJSON(DOSES_KEY, doses);
}
