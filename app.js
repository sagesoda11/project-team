// app.js — starts everything up and handles switching between tabs.

import { initCalendar, renderCalendar } from "./calendar.js";
import { initLog, openLog } from "./log.js";
import { initSummary, renderSummary } from "./summary.js";
import { initReminders, renderReminders } from "./reminders.js";
import { loadSampleData, clearAllData } from "./data.js";
import { toDateKey } from "./dates.js";

function showTab(name) {
  for (const btn of document.querySelectorAll(".tab")) {
    btn.classList.toggle("active", btn.dataset.tab === name);
  }
  for (const panel of document.querySelectorAll(".panel")) {
    panel.hidden = panel.id !== `tab-${name}`;
  }
  if (name === "summary") renderSummary(); // always show fresh numbers
}

// Called whenever an entry is saved or deleted.
function refreshAll() {
  renderCalendar();
  renderSummary();
}

document.addEventListener("DOMContentLoaded", () => {
  for (const btn of document.querySelectorAll(".tab")) {
    btn.addEventListener("click", () => {
      if (btn.dataset.tab === "log") openLog(toDateKey(new Date())); // Log tab opens today
      showTab(btn.dataset.tab);
    });
  }

  initCalendar(async (date) => {
    await openLog(date);
    showTab("log");
  });
  initLog(refreshAll);
  initSummary();
  initReminders();
  openLog(toDateKey(new Date()));

  document.getElementById("load-sample").addEventListener("click", async () => {
    await loadSampleData();
    refreshAll();
    renderReminders();
    openLog(toDateKey(new Date()));
  });

  document.getElementById("clear-data").addEventListener("click", async () => {
    if (!confirm("Delete all entries and reminders saved in this browser?")) return;
    await clearAllData();
    refreshAll();
    renderReminders();
    openLog(toDateKey(new Date()));
  });
});
