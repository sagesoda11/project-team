// reminders.js — a daily reminder list. Highlights the next one coming up.

import { getReminders, saveReminder, deleteReminder } from "./data.js";

const CATEGORY_LABELS = {
  medication: "Medication",
  hydration: "Hydration",
  diet: "Diet",
  exercise: "Movement",
};

export function initReminders() {
  document.getElementById("reminder-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await saveReminder({
      time: document.getElementById("reminder-time").value,
      label: document.getElementById("reminder-label").value.trim(),
      category: document.getElementById("reminder-category").value,
    });
    e.target.reset();
    renderReminders();
  });

  // Re-check once a minute so the "next up" highlight moves along through the day.
  setInterval(renderReminders, 60_000);
  renderReminders();
}

export async function renderReminders() {
  const list = document.getElementById("reminder-list");
  const reminders = (await getReminders()).sort((a, b) => a.time.localeCompare(b.time));

  const now = new Date();
  const nowHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const next = reminders.find((r) => r.time >= nowHHMM);

  list.innerHTML = "";
  if (reminders.length === 0) {
    list.innerHTML = `<li class="empty">No reminders yet.</li>`;
    return;
  }

  for (const r of reminders) {
    const li = document.createElement("li");
    li.className = `reminder cat-${r.category}`;
    if (r === next) li.classList.add("next");
    if (r.time < nowHHMM) li.classList.add("past");

    const time = document.createElement("span");
    time.className = "reminder-time";
    time.textContent = formatTime(r.time);

    const text = document.createElement("span");
    text.className = "reminder-text";
    text.textContent = r.label;

    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = r === next ? "Next up" : CATEGORY_LABELS[r.category];

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "icon-btn small";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Delete reminder ${r.label}`);
    remove.addEventListener("click", async () => {
      await deleteReminder(r.id);
      renderReminders();
    });

    li.append(time, text, tag, remove);
    list.appendChild(li);
  }
}

function formatTime(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}
