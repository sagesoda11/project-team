// reminders.js — powers the Today tab: what's due next, today's schedule,
// and a record of what was given, skipped or done.
//
// Alerts: while the app is open (or installed and running), a browser notification is
// shown when something is due. The text is deliberately generic ("A scheduled item is due")
// so nothing private appears on a lock screen. Alerts that arrive while the app is fully
// closed need a push service, which comes with the backend.


const REMINDER_CATEGORY_LABELS = {
  medication: "Medication",
  hydration: "Hydration",
  diet: "Diet",
  exercise: "Movement",
};
const STATUS_LABELS = { given: "Given", skipped: "Skipped", done: "Done" };
const SNOOZE_MINUTES = 15;

// Tiny helper for building elements without innerHTML (so typed text can never become markup).
function el(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...kids);
  return node;
}

function minutesOf(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function initReminders() {
  $("reminder-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await saveReminder({
      time: $("reminder-time").value,
      label: $("reminder-label").value.trim(),
      category: $("reminder-category").value,
    });
    e.target.reset();
    renderReminders();
  });

  $("enable-alerts").addEventListener("click", async () => {
    await Notification.requestPermission();
    renderAlertsStatus();
    checkDue();
  });

  // Re-draw once a minute so "Up next" / "Overdue" stay current, and check for alerts twice a minute.
  setInterval(renderReminders, 60_000);
  setInterval(checkDue, 30_000);
  // When the phone wakes up or the app comes back to the front (maybe on a new day), refresh.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") { renderReminders(); checkDue(); }
  });

  renderAlertsStatus();
  renderReminders();
}

async function renderReminders() {
  const todayKey = toDateKey(new Date());
  $("today-date").textContent = new Date().toLocaleDateString(undefined, {
    weekday: "long", month: "long", day: "numeric",
  });

  const reminders = (await getReminders()).sort((a, b) => a.time.localeCompare(b.time));
  const doses = await getDoseDay(todayKey);
  const isPending = (r) => !doses[r.id] || doses[r.id].status === "pending";

  renderHero(reminders, doses, todayKey, isPending);
  renderList(reminders, doses, todayKey, isPending);
}

// ---------- The big "Due now" card ----------

function renderHero(reminders, doses, todayKey, isPending) {
  const hero = $("hero");
  const meds = reminders.filter((r) => r.category === "medication");

  if (meds.length === 0) {
    hero.replaceChildren(el("div", { class: "hero hero-calm" },
      el("p", { class: "hero-title" }, "No medicines scheduled yet"),
      el("p", { class: "hero-sub" }, "Add a medication reminder below to see what's due next.")));
    return;
  }

  const next = meds.find(isPending);
  if (!next) {
    hero.replaceChildren(el("div", { class: "hero hero-calm" },
      el("p", { class: "hero-title" }, "All medicines logged"),
      el("p", { class: "hero-sub" }, "Nothing else is due today. The doctor summary has been updated.")));
    return;
  }

  const rec = doses[next.id];
  const snoozedUntil = rec?.snoozeUntil > Date.now() ? rec.snoozeUntil : null;
  const minutesLate = minutesOf(timeKey()) - minutesOf(next.time);

  let label;
  if (snoozedUntil) label = `Snoozed until ${formatClockFromDate(new Date(snoozedUntil))}`;
  else if (minutesLate >= 30) label = `Overdue · ${formatClock(next.time)}`;
  else if (minutesLate >= 0) label = `Due now · ${formatClock(next.time)}`;
  else label = `Up next · ${formatClock(next.time)}`;

  const act = (fn) => async () => { await fn(); renderReminders(); };

  hero.replaceChildren(el("div", { class: "hero" + (minutesLate >= 30 && !snoozedUntil ? " overdue" : "") },
    el("p", { class: "hero-label" }, label),
    el("p", { class: "hero-title" }, next.label),
    el("div", { class: "hero-actions" },
      el("button", { type: "button", class: "btn hero-main", onclick: act(() => setDose(todayKey, next, "given")) }, "Given"),
      el("button", { type: "button", class: "btn outline", onclick: act(() => setDose(todayKey, next, "skipped")) }, "Skip"),
      el("button", { type: "button", class: "btn outline", onclick: act(() => snoozeDose(todayKey, next, Date.now() + SNOOZE_MINUTES * 60_000)) }, "Snooze")),
    el("p", { class: "hero-sub" }, `Snooze reminds you again in ${SNOOZE_MINUTES} minutes. Tap Given right after you give the dose so the doctor summary stays accurate.`)));
}

// ---------- Today's schedule ----------

function renderList(reminders, doses, todayKey, isPending) {
  const list = $("reminder-list");

  if (reminders.length === 0) {
    list.replaceChildren(el("li", { class: "empty" }, "No reminders yet."));
    return;
  }

  const firstPending = reminders.find(isPending);

  list.replaceChildren(...reminders.map((r) => {
    const rec = doses[r.id];
    const status = rec && rec.status !== "pending" ? rec.status : "pending";
    const isMed = r.category === "medication";

    const li = el("li", { class: `reminder cat-${r.category}` });
    if (status !== "pending") li.classList.add("resolved");
    if (r === firstPending) li.classList.add("next");

    const tagText = status !== "pending" ? STATUS_LABELS[status] : (r === firstPending ? "Next up" : REMINDER_CATEGORY_LABELS[r.category]);

    const remove = el("button", {
      type: "button", class: "icon-btn small", "aria-label": `Delete reminder ${r.label}`,
      onclick: async () => {
        if (!confirm(`Delete the reminder "${r.label}"?`)) return;
        await deleteReminder(r.id);
        renderReminders();
      },
    }, "×");

    const actions = el("div", { class: "row-actions" });
    const act = (fn) => async () => { await fn(); renderReminders(); };

    if (status === "pending") {
      actions.append(
        el("button", { type: "button", class: "btn small", onclick: act(() => setDose(todayKey, r, isMed ? "given" : "done")) }, isMed ? "Given" : "Done"));
      if (isMed) {
        actions.append(
          el("button", { type: "button", class: "btn small secondary", onclick: act(() => setDose(todayKey, r, "skipped")) }, "Skip"));
      }
    } else {
      actions.append(
        el("button", { type: "button", class: "link-btn", onclick: act(() => clearDose(todayKey, r.id)) }, "Undo"));
    }

    li.append(
      el("span", { class: "reminder-time" }, formatClock(r.time)),
      el("span", { class: "reminder-main" },
        el("span", { class: "reminder-text" }, r.label),
        el("span", { class: `tag${status !== "pending" ? " tag-" + status : ""}` }, tagText)),
      remove,
      actions);
    return li;
  }));
}

// ---------- Alerts ----------

function renderAlertsStatus() {
  const text = $("alerts-status");
  const button = $("enable-alerts");

  if (!("Notification" in window)) {
    text.textContent = "This browser doesn't support alerts. On an iPhone, add the app to your Home Screen first.";
    button.hidden = true;
  } else if (Notification.permission === "granted") {
    text.textContent = "Alerts are on. They appear while the app is open or running in the background.";
    button.hidden = true;
  } else if (Notification.permission === "denied") {
    text.textContent = "Alerts are blocked. You can allow them in your browser's site settings.";
    button.hidden = true;
  } else {
    text.textContent = "Get a gentle alert when something is due.";
    button.hidden = false;
  }
}

// Shows one alert for each pending item that has come due (or whose snooze just ended).
async function checkDue() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;

  const todayKey = toDateKey(new Date());
  const nowMin = minutesOf(timeKey());
  const reminders = await getReminders();
  const doses = await getDoseDay(todayKey);

  for (const r of reminders) {
    const rec = doses[r.id];
    if (rec && rec.status !== "pending") continue;
    if (rec?.snoozeUntil > Date.now()) continue; // still snoozed

    const lateBy = nowMin - minutesOf(r.time);
    const due = rec?.snoozeUntil ? true : (lateBy >= 0 && lateBy <= 60); // don't alert for things hours ago
    const key = `${r.id}:${rec?.snoozeUntil || "first"}`;
    if (!due || (await hasNotified(key))) continue;

    await markNotified(key);
    await showAlert();
  }
}

async function showAlert() {
  const options = {
    body: "A scheduled item is due. Open the app to see it.",
    tag: "cc-due",
    icon: "icon-192.png",
  };
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    if (reg) await reg.showNotification("Caregiver Companion", options);
    else new Notification("Caregiver Companion", options);
  } catch {
    // Some browsers refuse; the in-app card still shows what's due.
  }
}
