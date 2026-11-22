// log.js — the daily logging form: fills it from saved data, saves it back.

import { getEntry, saveEntry, deleteEntry, getAllEntries } from "./data.js";
import { formatLong } from "./dates.js";

export const MOOD_LABELS = ["", "Very low", "Low", "Okay", "Good", "Very good"];

let currentDate = null;
let skills = []; // forgotten skills for the day being edited
let onChange = () => {};

const $ = (id) => document.getElementById(id);

export function initLog(handleChange) {
  onChange = handleChange;

  for (const id of ["sleep", "mood-patient", "mood-caregiver"]) {
    $(id).addEventListener("input", updateOutputs);
  }
  $("meds-minus").addEventListener("click", () => stepMeds(-1));
  $("meds-plus").addEventListener("click", () => stepMeds(1));
  $("skill-add").addEventListener("click", addSkill);
  $("skill-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); addSkill(); }
  });
  $("log-form").addEventListener("submit", handleSave);
  $("log-delete").addEventListener("click", handleDelete);
}

export async function openLog(date) {
  currentDate = date;
  $("log-date").textContent = formatLong(date);

  const entry = await getEntry(date);
  $("sleep").value = entry?.sleepHours ?? 7;
  $("mood-patient").value = entry?.mood?.patient ?? 3;
  $("mood-caregiver").value = entry?.mood?.caregiver ?? 3;
  $("missed-meds").value = entry?.missedMeds ?? 0;
  $("notes").value = entry?.notes ?? "";
  skills = [...(entry?.forgottenSkills ?? [])];

  $("log-delete").hidden = !entry;
  $("log-status").textContent = "";
  updateOutputs();
  renderSkills();
  await refreshSkillSuggestions();
}

function updateOutputs() {
  $("sleep-out").textContent = `${$("sleep").value} hours`;
  $("mood-patient-out").textContent = MOOD_LABELS[$("mood-patient").value];
  $("mood-caregiver-out").textContent = MOOD_LABELS[$("mood-caregiver").value];
}

function stepMeds(delta) {
  const input = $("missed-meds");
  input.value = Math.max(0, (Number(input.value) || 0) + delta);
}

function addSkill() {
  const input = $("skill-input");
  const text = input.value.trim();
  if (text && !skills.includes(text)) {
    skills.push(text);
    renderSkills();
  }
  input.value = "";
  input.focus();
}

function renderSkills() {
  const list = $("skill-list");
  list.innerHTML = "";
  for (const skill of skills) {
    const li = document.createElement("li");
    li.className = "chip";
    li.textContent = skill;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Remove ${skill}`);
    remove.addEventListener("click", () => {
      skills = skills.filter((s) => s !== skill);
      renderSkills();
    });

    li.appendChild(remove);
    list.appendChild(li);
  }
}

// Suggest skills logged on earlier days, so the same skill is spelled the same way
// each time. That keeps the doctor summary's counts accurate.
async function refreshSkillSuggestions() {
  const all = await getAllEntries();
  const seen = new Set(Object.values(all).flatMap((e) => e.forgottenSkills || []));
  $("skill-suggestions").innerHTML = [...seen]
    .map((s) => `<option value="${s.replace(/"/g, "&quot;")}"></option>`)
    .join("");
}

async function handleSave(event) {
  event.preventDefault();
  const pending = $("skill-input").value.trim();
  if (pending) addSkill(); // don't lose text typed but not yet added

  await saveEntry({
    date: currentDate,
    sleepHours: Number($("sleep").value),
    mood: {
      patient: Number($("mood-patient").value),
      caregiver: Number($("mood-caregiver").value),
    },
    missedMeds: Number($("missed-meds").value) || 0,
    forgottenSkills: [...skills],
    notes: $("notes").value.trim(),
  });

  $("log-status").textContent = "Saved ✓";
  $("log-delete").hidden = false;
  onChange();
}

async function handleDelete() {
  if (!confirm("Delete this day's entry?")) return;
  await deleteEntry(currentDate);
  await openLog(currentDate); // reset the form to defaults
  $("log-status").textContent = "Deleted";
  onChange();
}
