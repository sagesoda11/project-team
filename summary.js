// summary.js — turns logged days into numbers a doctor can read quickly.

import { getEntriesInRange } from "./data.js";
import { toDateKey, addDays, formatShort } from "./dates.js";
import { MOOD_LABELS } from "./log.js";

let currentDays = 7;

export function initSummary() {
  for (const btn of document.querySelectorAll(".range")) {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".range").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentDays = Number(btn.dataset.days);
      renderSummary();
    });
  }
  document.getElementById("print-summary").addEventListener("click", () => window.print());
}

function average(nums) {
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}

export async function renderSummary() {
  const today = new Date();
  const startKey = toDateKey(addDays(today, -(currentDays - 1)));
  const endKey = toDateKey(today);
  const entries = await getEntriesInRange(startKey, endKey);
  const box = document.getElementById("summary-content");

  if (entries.length === 0) {
    box.innerHTML = `<p>No entries between ${formatShort(startKey)} and ${formatShort(endKey)}.</p>`;
    return;
  }

  const avgSleep = average(entries.map((e) => e.sleepHours));
  const avgPatient = average(entries.map((e) => e.mood.patient));
  const avgCaregiver = average(entries.map((e) => e.mood.caregiver));
  const missedTotal = entries.reduce((sum, e) => sum + (e.missedMeds || 0), 0);
  const missedDays = entries.filter((e) => e.missedMeds > 0).length;

  // Count how many days each forgotten skill appeared.
  const skillCounts = {};
  for (const e of entries) {
    for (const s of e.forgottenSkills || []) skillCounts[s] = (skillCounts[s] || 0) + 1;
  }
  const skillRows = Object.entries(skillCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([skill, n]) => `<tr><td>${escapeHTML(skill)}</td><td>${n} day${n === 1 ? "" : "s"}</td></tr>`)
    .join("");

  const moodLabel = (x) => `${x.toFixed(1)} / 5 (${MOOD_LABELS[Math.round(x)]})`;

  box.innerHTML = `
    <p class="summary-range">${formatShort(startKey)} – ${formatShort(endKey)} ·
      ${entries.length} of ${currentDays} days logged</p>
    <dl class="stats">
      <div><dt>Average sleep</dt><dd>${avgSleep.toFixed(1)} hours</dd></div>
      <div><dt>Missed medication doses</dt><dd>${missedTotal} (on ${missedDays} day${missedDays === 1 ? "" : "s"})</dd></div>
      <div><dt>Patient's average mood</dt><dd>${moodLabel(avgPatient)}</dd></div>
      <div><dt>Caregiver's average mood</dt><dd>${moodLabel(avgCaregiver)}</dd></div>
    </dl>
    <h3>Forgotten or lost skills</h3>
    ${skillRows
      ? `<table class="skills-table"><thead><tr><th>Skill</th><th>Days noted</th></tr></thead><tbody>${skillRows}</tbody></table>`
      : "<p>None logged in this period.</p>"}
  `;
}

function escapeHTML(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}
