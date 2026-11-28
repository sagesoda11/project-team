// summary.js — turns logged days into numbers a doctor can read quickly.
// This summarizes what the caregiver observed. It does not diagnose anything.


let currentDays = 7;

function initSummary() {
  for (const btn of document.querySelectorAll(".range")) {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".range").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-pressed", "true");
      currentDays = Number(btn.dataset.days);
      renderSummary();
    });
  }
  document.getElementById("print-summary").addEventListener("click", () => window.print());
}

function average(nums) {
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

async function renderSummary() {
  const today = new Date();
  const startKey = toDateKey(addDays(today, -(currentDays - 1)));
  const endKey = toDateKey(today);
  const entries = await getEntriesInRange(startKey, endKey);
  const medDoses = (await getDosesInRange(startKey, endKey)).filter((d) => d.category === "medication");
  const box = document.getElementById("summary-content");

  if (entries.length === 0 && medDoses.length === 0) {
    box.innerHTML = `<p>No entries between ${formatShort(startKey)} and ${formatShort(endKey)}.</p>`;
    return;
  }

  // Sleep
  const sleepEntries = entries.filter((e) => e.sleepHours != null);
  const avgSleep = average(sleepEntries.map((e) => e.sleepHours));
  const avgWakings = average(sleepEntries.map((e) => e.nightWakings));
  const poorNights = entries.filter((e) => e.sleepQuality === "poor").length;
  const wanderNights = entries.filter((e) => e.wandered).length;

  // Medication: doses marked Given or Skipped on the Today tab, plus the manual "missed" counter.
  const given = medDoses.filter((d) => d.status === "given").length;
  const skipped = medDoses.filter((d) => d.status === "skipped").length;
  const recorded = given + skipped;
  const missedTotal = entries.reduce((sum, e) => sum + (e.missedMeds || 0), 0);
  const missedDays = entries.filter((e) => e.missedMeds > 0).length;

  // Mood (only days where it was actually logged)
  const avgPatient = average(entries.map((e) => e.mood.patient).filter((v) => v != null));
  const avgCaregiver = average(entries.map((e) => e.mood.caregiver).filter((v) => v != null));
  const moodLabel = (x) => (x == null ? "Not logged" : `${x.toFixed(1)} / 5 (${MOOD_LABELS[Math.round(x)]})`);

  // Lost skills: how many times noticed, on how many days, and roughly how often per week.
  const skills = {};
  for (const e of entries) {
    for (const [name, n] of Object.entries(e.skillCounts)) {
      skills[name] = skills[name] || { times: 0, days: 0 };
      skills[name].times += n;
      skills[name].days += 1;
    }
  }
  const skillRows = Object.entries(skills)
    .sort((a, b) => b[1].times - a[1].times)
    .map(([name, s]) => {
      const perWeek = (s.times / entries.length) * 7; // scaled to the days that were logged
      return `<tr><td>${escapeHTML(name)}</td><td>${s.times}</td><td>${s.days}</td><td>${perWeek.toFixed(1)}</td></tr>`;
    })
    .join("");

  // Charts: one bar per calendar day in the range.
  const days = daysBetween(startKey, endKey);
  const byDate = Object.fromEntries(entries.map((e) => [e.date, e]));

  box.innerHTML = `
    <p class="summary-range">${formatShort(startKey)} – ${formatShort(endKey)} ·
      ${entries.length} of ${currentDays} days logged</p>

    <dl class="stats">
      <div><dt>Average sleep</dt><dd>${avgSleep == null ? "Not logged" : avgSleep.toFixed(1) + " hours"}</dd></div>
      <div><dt>Average night wakings</dt><dd>${avgWakings == null ? "Not logged" : avgWakings.toFixed(1)}</dd></div>
      <div><dt>Poor nights · nights up or wandering</dt><dd>${poorNights} · ${wanderNights}</dd></div>
      <div><dt>Doses recorded as given</dt><dd>${recorded === 0 ? "None recorded" : `${given} of ${recorded} (${Math.round((given / recorded) * 100)}%)`}</dd></div>
      <div><dt>Doses skipped</dt><dd>${skipped}</dd></div>
      <div><dt>Missed doses noted in daily log</dt><dd>${missedTotal} (on ${plural(missedDays, "day")})</dd></div>
      <div><dt>Patient's average mood</dt><dd>${moodLabel(avgPatient)}</dd></div>
      <div><dt>Caregiver's average mood</dt><dd>${moodLabel(avgCaregiver)}</dd></div>
    </dl>

    <h3>Forgotten or lost skills</h3>
    ${skillRows
      ? `<table class="skills-table">
           <thead><tr><th>Skill</th><th>Times noticed</th><th>Days</th><th>Per week</th></tr></thead>
           <tbody>${skillRows}</tbody>
         </table>
         <p class="hint">"Per week" is scaled to the days that were logged.</p>`
      : "<p>None logged in this period.</p>"}

    <h3>Trends</h3>
    ${barChart("Sleep (hours per night)", days, byDate, (e) => e?.sleepHours, 12, " h")}
    ${barChart("Patient's mood (1 to 5)", days, byDate, (e) => e?.mood.patient, 5, " / 5")}
    ${barChart("Caregiver's mood (1 to 5)", days, byDate, (e) => e?.mood.caregiver, 5, " / 5")}
  `;
}

// One bar per day; days without a value show a short grey stub.
function barChart(title, days, byDate, pick, max, unit) {
  let logged = 0;
  const bars = days.map((key) => {
    const value = pick(byDate[key]);
    if (value != null) logged++;
    const tip = `${formatShort(key)}: ${value == null ? "not logged" : value + unit}`;
    const style = value == null ? "" : ` style="height:${Math.max(6, Math.min(100, (value / max) * 100))}%"`;
    return `<span class="bar-col" title="${tip}"><span class="bar${value == null ? " empty" : ""}"${style}></span></span>`;
  }).join("");

  return `
    <figure class="chart">
      <figcaption>${title}</figcaption>
      <div class="bars" role="img" aria-label="${title}, ${logged} of ${days.length} days logged">${bars}</div>
      <div class="chart-axis"><span>${formatShort(days[0])}</span><span>${formatShort(days[days.length - 1])}</span></div>
    </figure>`;
}

function escapeHTML(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}
