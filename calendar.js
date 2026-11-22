// calendar.js — draws the month grid and reports which day was clicked.

import { getAllEntries } from "./data.js";
import { toDateKey } from "./dates.js";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

let viewYear;
let viewMonth; // 0 = January
let onDayClick = () => {};

export function initCalendar(handleDayClick) {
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

export async function renderCalendar() {
  const entries = await getAllEntries();
  const grid = document.getElementById("calendar-grid");

  document.getElementById("month-label").textContent = new Date(viewYear, viewMonth, 1)
    .toLocaleDateString(undefined, { month: "long", year: "numeric" });

  grid.innerHTML = "";

  for (const name of WEEKDAYS) {
    const cell = document.createElement("div");
    cell.className = "weekday";
    cell.textContent = name;
    grid.appendChild(cell);
  }

  // Empty cells before the 1st so it lands on the right weekday.
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  for (let i = 0; i < firstWeekday; i++) {
    grid.appendChild(document.createElement("div"));
  }

  // Day 0 of next month = last day of this month.
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const todayKey = toDateKey(new Date());

  for (let day = 1; day <= daysInMonth; day++) {
    const key = toDateKey(new Date(viewYear, viewMonth, day));
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "day";
    btn.textContent = day;
    if (key === todayKey) btn.classList.add("today");
    if (key > todayKey) btn.classList.add("future");
    if (entries[key]) {
      btn.classList.add("has-entry");
      btn.setAttribute("aria-label", `${key}, has entry`);
    }
    btn.addEventListener("click", () => onDayClick(key));
    grid.appendChild(btn);
  }
}
