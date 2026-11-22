// data.js — the ONLY file that knows where data is stored.
//
// Right now everything is saved in the browser's localStorage.
// When the backend is ready, replace the body of each function with a
// fetch() call to the server. Every function is already async, so the
// rest of the app (which uses `await getEntry(...)` etc.) won't need to change.
//
// Entry shape (agree on this with the backend team):
// {
//   date: "2026-11-21",            // YYYY-MM-DD, local date
//   sleepHours: 6.5,
//   mood: { patient: 3, caregiver: 2 },   // 1 (very low) to 5 (very good)
//   missedMeds: 1,
//   forgottenSkills: ["Using the TV remote"],
//   notes: "Restless after dinner"
// }

import { toDateKey, addDays } from "./dates.js";

const ENTRIES_KEY = "cc_entries";
const REMINDERS_KEY = "cc_reminders";

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// ---------- Daily entries ----------

export async function getAllEntries() {
  return readJSON(ENTRIES_KEY, {}); // object keyed by date
}

export async function getEntry(date) {
  const all = await getAllEntries();
  return all[date] || null;
}

export async function getEntriesInRange(startDate, endDate) {
  // YYYY-MM-DD strings sort correctly as plain text, so string comparison works.
  const all = await getAllEntries();
  return Object.values(all)
    .filter((e) => e.date >= startDate && e.date <= endDate)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export async function saveEntry(entry) {
  const all = await getAllEntries();
  all[entry.date] = entry;
  writeJSON(ENTRIES_KEY, all);
  return entry;
}

export async function deleteEntry(date) {
  const all = await getAllEntries();
  delete all[date];
  writeJSON(ENTRIES_KEY, all);
}

// ---------- Reminders ----------
// Reminder shape: { id: "abc123", time: "08:00", label: "Donepezil 10 mg", category: "medication" }

export async function getReminders() {
  return readJSON(REMINDERS_KEY, []);
}

export async function saveReminder(reminder) {
  const list = await getReminders();
  const withId = { ...reminder, id: reminder.id || crypto.randomUUID() };
  list.push(withId);
  writeJSON(REMINDERS_KEY, list);
  return withId;
}

export async function deleteReminder(id) {
  const list = await getReminders();
  writeJSON(REMINDERS_KEY, list.filter((r) => r.id !== id));
}

// ---------- Testing helpers ----------

export async function clearAllData() {
  localStorage.removeItem(ENTRIES_KEY);
  localStorage.removeItem(REMINDERS_KEY);
}

export async function loadSampleData() {
  const skills = ["Using the TV remote", "Buttoning a shirt", "Recognizing a neighbor", "Using a fork"];
  const all = {};
  const today = new Date();
  for (let i = 0; i < 45; i++) {
    if (Math.random() < 0.2) continue; // some days not logged, like real life
    const date = toDateKey(addDays(today, -i));
    all[date] = {
      date,
      sleepHours: Math.round((4 + Math.random() * 5) * 2) / 2,
      mood: { patient: 1 + Math.floor(Math.random() * 5), caregiver: 1 + Math.floor(Math.random() * 5) },
      missedMeds: Math.random() < 0.25 ? 1 : 0,
      forgottenSkills: Math.random() < 0.3 ? [skills[Math.floor(Math.random() * skills.length)]] : [],
      notes: "",
    };
  }
  writeJSON(ENTRIES_KEY, all);
  writeJSON(REMINDERS_KEY, [
    { id: crypto.randomUUID(), time: "08:00", label: "Morning medications", category: "medication" },
    { id: crypto.randomUUID(), time: "12:00", label: "Glass of water with lunch", category: "hydration" },
    { id: crypto.randomUUID(), time: "20:00", label: "Evening medications", category: "medication" },
  ]);
}
