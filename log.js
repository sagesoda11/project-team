// log.js — the daily logging form. Built for one-handed use: big tap targets, little typing.


const MOOD_LABELS = ["", "Very low", "Low", "Okay", "Good", "Very good"];

// Skills offered as one-tap buttons. Keep spellings stable: the doctor summary counts by exact name.
const PRESET_SKILLS = [
  "Using the TV remote",
  "Getting dressed",
  "Recognizing family",
  "Using utensils",
];

const SLEEP_QUALITY_OPTIONS = [
  { value: "poor", text: "Poor" },
  { value: "fair", text: "Fair" },
  { value: "good", text: "Good" },
];
const MOOD_OPTIONS = [1, 2, 3, 4, 5].map((n) => ({ value: n, text: String(n), label: `${n}, ${MOOD_LABELS[n]}` }));

let currentDate = null;
let draft = blankDraft(); // the form's values while editing; written to storage on Save
let focusAfterRender = null;
let onChange = () => {};

function blankDraft() {
  return {
    sleepHours: null, sleepQuality: null, nightWakings: 0, wandered: false,
    moodPatient: null, moodCaregiver: null,
    missedMeds: 0, skillCounts: {}, notes: "",
  };
}

function initLog(handleChange) {
  onChange = handleChange;

  $("sleep-minus").addEventListener("click", () => stepSleep(-1));
  $("sleep-plus").addEventListener("click", () => stepSleep(1));
  $("wake-minus").addEventListener("click", () => { draft.nightWakings = Math.max(0, draft.nightWakings - 1); renderForm(); });
  $("wake-plus").addEventListener("click", () => { draft.nightWakings = Math.min(20, draft.nightWakings + 1); renderForm(); });
  $("wander-toggle").addEventListener("click", () => { draft.wandered = !draft.wandered; renderForm(); });

  $("meds-minus").addEventListener("click", () => stepMeds(-1));
  $("meds-plus").addEventListener("click", () => stepMeds(1));
  $("missed-meds").addEventListener("input", () => { draft.missedMeds = Math.max(0, Number($("missed-meds").value) || 0); });

  $("skill-add").addEventListener("click", addCustomSkill);
  $("skill-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); addCustomSkill(); }
  });

  $("log-form").addEventListener("submit", handleSave);
  $("log-delete").addEventListener("click", handleDelete);
}

async function openLog(date) {
  currentDate = date;
  $("log-date").textContent = formatLong(date);

  const entry = await getEntry(date);
  draft = entry
    ? {
        sleepHours: entry.sleepHours, sleepQuality: entry.sleepQuality,
        nightWakings: entry.nightWakings, wandered: entry.wandered,
        moodPatient: entry.mood.patient, moodCaregiver: entry.mood.caregiver,
        missedMeds: entry.missedMeds, skillCounts: { ...entry.skillCounts }, notes: entry.notes,
      }
    : blankDraft();

  $("notes").value = draft.notes;
  $("skill-input").value = "";
  $("log-delete").hidden = !entry;
  $("log-status").textContent = "";
  renderForm();
  await refreshSkillSuggestions();
}

// ---------- Drawing the form from `draft` ----------

function renderForm() {
  $("sleep-out").textContent = draft.sleepHours == null ? "Not set" : `${draft.sleepHours} hours`;
  $("wake-out").textContent = String(draft.nightWakings);
  $("missed-meds").value = draft.missedMeds;

  const wander = $("wander-toggle");
  wander.setAttribute("aria-pressed", String(draft.wandered));
  wander.textContent = draft.wandered ? "Got up or wandered: yes" : "Got up or wandered: no";

  renderSegment("sleep-quality", SLEEP_QUALITY_OPTIONS, () => draft.sleepQuality, (v) => { draft.sleepQuality = v; renderForm(); });
  renderSegment("mood-patient", MOOD_OPTIONS, () => draft.moodPatient, (v) => { draft.moodPatient = v; renderForm(); });
  renderSegment("mood-caregiver", MOOD_OPTIONS, () => draft.moodCaregiver, (v) => { draft.moodCaregiver = v; renderForm(); });
  $("mood-patient-out").textContent = draft.moodPatient ? MOOD_LABELS[draft.moodPatient] : "Not set";
  $("mood-caregiver-out").textContent = draft.moodCaregiver ? MOOD_LABELS[draft.moodCaregiver] : "Not set";

  renderSkills();
}

// A row of buttons where one can be selected; tapping the selected one again clears it.
// Built once, then only the pressed state is updated, so keyboard focus is never lost.
function renderSegment(containerId, options, getValue, setValue) {
  const box = $(containerId);
  if (box.children.length !== options.length) {
    box.replaceChildren(...options.map((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "seg-btn";
      b.textContent = opt.text;
      if (opt.label) b.setAttribute("aria-label", opt.label);
      return b;
    }));
  }
  // Point the click handlers at the current getter/setter, then update the pressed state.
  options.forEach((opt, i) => {
    const b = box.children[i];
    b.onclick = () => setValue(getValue() === opt.value ? null : opt.value);
    b.setAttribute("aria-pressed", String(getValue() === opt.value));
  });
}

function renderSkills() {
  const names = [...new Set([...PRESET_SKILLS, ...Object.keys(draft.skillCounts)])];
  const tiles = names.map((name) => {
    const n = draft.skillCounts[name] || 0;

    const tile = document.createElement("div");
    tile.className = "skill-tile" + (n > 0 ? " has-count" : "");

    const main = document.createElement("button");
    main.type = "button";
    main.className = "skill-btn";
    main.setAttribute("aria-label", `${name}: noticed ${n} ${n === 1 ? "time" : "times"} today. Tap to add one.`);
    const label = document.createElement("span");
    label.textContent = name;
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = n > 0 ? `×${n}` : "+";
    main.append(label, badge);
    main.addEventListener("click", () => {
      draft.skillCounts[name] = n + 1;
      focusAfterRender = { name, part: "main" };
      renderSkills();
    });

    const minus = document.createElement("button");
    minus.type = "button";
    minus.className = "skill-minus";
    minus.textContent = "−";
    minus.disabled = n === 0;
    minus.setAttribute("aria-label", `Remove one: ${name}`);
    minus.addEventListener("click", () => {
      const next = n - 1;
      if (next > 0) draft.skillCounts[name] = next; else delete draft.skillCounts[name];
      focusAfterRender = { name, part: next > 0 ? "minus" : "main" };
      renderSkills();
    });

    tile.append(main, minus);
    if (focusAfterRender?.name === name) tile.dataset.focus = focusAfterRender.part;
    return tile;
  });

  $("skill-grid").replaceChildren(...tiles);

  if (focusAfterRender) {
    const tile = $("skill-grid").querySelector("[data-focus]");
    const target = tile?.querySelector(tile.dataset.focus === "minus" ? ".skill-minus" : ".skill-btn");
    target?.focus();
    focusAfterRender = null;
  }
}

// ---------- Small controls ----------

function stepSleep(direction) {
  // The first tap sets 7 hours; after that each tap moves by half an hour.
  draft.sleepHours = draft.sleepHours == null
    ? 7
    : Math.min(14, Math.max(0, draft.sleepHours + direction * 0.5));
  renderForm();
}

function stepMeds(delta) {
  draft.missedMeds = Math.max(0, (Number($("missed-meds").value) || 0) + delta);
  $("missed-meds").value = draft.missedMeds;
}

function addCustomSkill() {
  const input = $("skill-input");
  const text = input.value.trim();
  if (text) {
    // Match an existing name regardless of capitalization so counts don't split.
    const known = [...PRESET_SKILLS, ...Object.keys(draft.skillCounts)].find((s) => s.toLowerCase() === text.toLowerCase());
    const name = known || text;
    draft.skillCounts[name] = (draft.skillCounts[name] || 0) + 1;
    renderSkills();
  }
  input.value = "";
  input.focus();
}

// Suggest skills logged on earlier days, so the same skill is spelled the same way
// each time. That keeps the doctor summary's counts accurate.
async function refreshSkillSuggestions() {
  const all = await getAllEntries();
  const seen = new Set(Object.values(all).flatMap((e) => Object.keys(e.skillCounts)));
  const list = $("skill-suggestions");
  list.replaceChildren(...[...seen].map((s) => {
    const option = document.createElement("option");
    option.value = s;
    return option;
  }));
}

// ---------- Save / delete ----------

async function handleSave(event) {
  event.preventDefault();
  if ($("skill-input").value.trim()) addCustomSkill(); // don't lose text typed but not yet added

  await saveEntry({
    date: currentDate,
    sleepHours: draft.sleepHours,
    sleepQuality: draft.sleepQuality,
    nightWakings: draft.nightWakings,
    wandered: draft.wandered,
    mood: { patient: draft.moodPatient, caregiver: draft.moodCaregiver },
    missedMeds: Number($("missed-meds").value) || 0,
    skillCounts: { ...draft.skillCounts },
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
