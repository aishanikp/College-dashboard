/* =========================================================================
   ui.js
   -------------------------------------------------------------------------
   Small, generic UI helpers shared by multiple pages (currently just the
   toast notification that pops up after adding/editing/deleting items).
   ========================================================================= */

const toastEl = document.getElementById("toast");
let hideTimeoutId = null;

/** Shows a small confirmation message at the bottom of the screen for 2.5s. */
export function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove("hidden");

  clearTimeout(hideTimeoutId);
  hideTimeoutId = setTimeout(() => {
    toastEl.classList.add("hidden");
  }, 2500);
}

/**
 * Fills a <select> with "Current Semester", "All Semesters", and one
 * option per semester — used by the Grades, Assignments and Quizzes
 * pages so subjects can be filtered by semester. Keeps whatever the
 * student had already selected if possible, otherwise defaults to
 * "Current Semester".
 */
export function populateSemesterFilter(selectEl, semesters) {
  const previousValue = selectEl.value || "current";
  const sortedSemesters = [...semesters].sort((a, b) => a.number - b.number);

  selectEl.innerHTML = [
    `<option value="current">Current Semester</option>`,
    `<option value="all">All Semesters</option>`,
    ...sortedSemesters.map(
      (sem) => `<option value="${sem.id}">Semester ${sem.number}${sem.isCurrent ? " (current)" : ""}</option>`
    ),
  ].join("");

  const optionExists = [...selectEl.options].some((opt) => opt.value === previousValue);
  selectEl.value = optionExists ? previousValue : "current";
}
export function badgeClassFor(label) {
  const successValues = ["Completed", "O", "A+", "A"];
  const warningValues = ["Pending", "B+", "B"];
  const dangerValues = ["Overdue", "C", "F"];

  if (successValues.includes(label)) return "badge--success";
  if (warningValues.includes(label)) return "badge--warning";
  if (dangerValues.includes(label)) return "badge--danger";
  return "badge--info";
}
