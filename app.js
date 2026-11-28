// app.js — starts everything up and handles switching between tabs.


function showTab(name) {
  for (const btn of document.querySelectorAll(".tab")) {
    const active = btn.dataset.tab === name;
    btn.classList.toggle("active", active);
    if (active) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  }
  for (const panel of document.querySelectorAll(".panel")) {
    panel.hidden = panel.id !== `tab-${name}`;
  }
  if (name === "summary") renderSummary(); // always show fresh numbers
  if (name === "today") renderReminders();
  if (name === "calendar") renderCalendar();
  window.scrollTo(0, 0);
}

// Called whenever an entry is saved or deleted.
function refreshAll() {
  renderCalendar();
  renderSummary();
}

// If the browser refuses to save (private mode, storage blocked or full), say so instead of failing silently.
window.addEventListener("unhandledrejection", (event) => {
  const banner = document.getElementById("app-error");
  if (event.reason?.name === "QuotaExceededError" || event.reason?.name === "SecurityError") {
    banner.textContent = "Couldn't save. Your browser may be blocking site storage (private mode?) or it is full.";
    banner.hidden = false;
  }
});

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
  initLibrary();
  openLog(toDateKey(new Date()));

  document.getElementById("load-sample").addEventListener("click", async () => {
    const hasData = Object.keys(await getAllEntries()).length > 0;
    if (hasData && !confirm("This replaces everything saved in this browser with made-up sample data. Continue?")) return;
    await loadSampleData();
    refreshAll();
    renderReminders();
    openLog(toDateKey(new Date()));
  });

  document.getElementById("clear-data").addEventListener("click", async () => {
    if (!confirm("Delete all entries, reminders and saved items in this browser?")) return;
    await clearAllData();
    refreshAll();
    renderReminders();
    openLog(toDateKey(new Date()));
  });

  // Lets the app be installed on a phone's Home Screen and open without a connection.
  // (Service workers only run on https, or on localhost while testing.)
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
});
