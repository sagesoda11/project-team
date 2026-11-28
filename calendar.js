// calendar.js — draws the month grid and reports which day was clicked.
// Each day with an entry gets a dot. Days that may need the doctor's attention
// (missed doses, lost skills, a rough night) also get a diamond.


const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

let viewYear;
let viewMonth; // 0 = January
let onDayClick = () => {};

function initCalendar(handleDayClick) {
  onDayClick = handleDayClick;
  const today = new Date();
  viewYear = today.getFullYear();
  viewMonth = today.getMonth();

  document.getElementById("prev-month").addEventListener("click", () => changeMonth(-1));
  document.getElementById("next-month").addEventListener("click", () => changeMonth(1));
  renderCalendar();
}

function changeMonth(delta) {
  viewMonth += delta;
  if (viewMonth < 0) { viewMonth = 11; viewYear--; }
  if (viewMonth > 11) { viewMonth = 0; viewYear++; }
  renderCalendar();
}

function needsAttention(entry) {
  const skillTotal = Object.values(entry.skillCounts).reduce((a, b) => a + b, 0);
  return entry.missedMeds > 0 || skillTotal > 0 || entry.nightWakings >= 3 || entry.wandered;
}

async function renderCalendar() {
  const entries = await getAllEntries();
  const grid = document.getElementById("calendar-grid");

  document.getElementById("month-label").textContent = new Date(viewYear, viewMonth, 1)
    .toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const cells = [];

  for (const name of WEEKDAYS) {
    const cell = document.createElement("div");
    cell.className = "weekday";
    cell.textContent = name;
    cells.push(cell);
  }

  // Empty cells before the 1st so it lands on the right weekday.
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  for (let i = 0; i < firstWeekday; i++) {
    cells.push(document.createElement("div"));
  }

  // Day 0 of next month = last day of this month.
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const todayKey = toDateKey(new Date());

  for (let day = 1; day <= daysInMonth; day++) {
    const key = toDateKey(new Date(viewYear, viewMonth, day));
    const entry = entries[key];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "day";
    btn.textContent = day;
    if (key === todayKey) btn.classList.add("today");
    if (key > todayKey) btn.classList.add("future");

    let label = formatLong(key);
    if (entry) {
      btn.classList.add("has-entry");
      label += ", has entry";
      if (needsAttention(entry)) {
        btn.classList.add("has-flag");
        label += ", may need attention";
      }
    }
    btn.setAttribute("aria-label", label);
    btn.addEventListener("click", () => onDayClick(key));
    cells.push(btn);
  }

  grid.replaceChildren(...cells);
}
