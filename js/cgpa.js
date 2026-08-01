/* =========================================================================
   cgpa.js
   -------------------------------------------------------------------------
   Renders the CGPA page: the big cumulative CGPA summary card and a grid
   of semester-wise performance cards. Semesters can be added, edited,
   deleted, or marked as the "current" semester right from this page.
   ========================================================================= */

import {
  getData,
  getEffectiveSemesterStats,
  addSemester,
  updateSemester,
  deleteSemester,
  setCurrentSemester,
} from "./data.js";
import { calculateCGPA } from "./utils.js";
import { openModal } from "./modal.js";
import { showToast } from "./ui.js";
import { notifyDataChanged } from "./app-events.js";

export function renderCGPA() {
  const data = getData();

  // Combine each semester's stored info with its effective (live or manual) sgpa/credits.
  const semesterRows = data.semesters
    .slice()
    .sort((a, b) => a.number - b.number)
    .map((semester) => ({ semester, ...getEffectiveSemesterStats(semester.id) }));

  const cgpa = calculateCGPA(semesterRows.map((row) => ({ sgpa: row.sgpa, credits: row.credits })));

  renderSummaryCard(semesterRows, cgpa);
  renderSemesterGrid(semesterRows);
}

function renderSummaryCard(semesterRows, cgpa) {
  const totalCredits = semesterRows.reduce((total, row) => total + row.credits, 0);
  const bestRow = semesterRows.reduce((best, row) => (row.sgpa > best.sgpa ? row : best), semesterRows[0]);

  document.getElementById("cgpa-big-number").textContent = cgpa.toFixed(2);
  document.getElementById("cgpa-total-credits").textContent = totalCredits;
  document.getElementById("cgpa-total-semesters").textContent = semesterRows.length;
  document.getElementById("cgpa-best-sem").textContent = bestRow ? bestRow.sgpa.toFixed(2) : "--";

  document.getElementById("cgpa-summary-text").textContent =
    `Your CGPA is the credit-weighted average of all ${semesterRows.length} semester SGPAs ` +
    `(${totalCredits} total credits). The current semester's SGPA updates automatically as ` +
    `subject marks change; past semesters use the SGPA and credits you enter manually.`;
}

function renderSemesterGrid(semesterRows) {
  const grid = document.getElementById("semester-grid");

  grid.innerHTML = semesterRows
    .map(({ semester, sgpa, credits }) => `
      <div class="semester-card ${semester.isCurrent ? "semester-card--current" : ""}">
        <p class="semester-card__label">Semester ${semester.number}${semester.isCurrent ? " (current)" : ""}</p>
        <p class="semester-card__sgpa">${sgpa.toFixed(2)}</p>
        <p class="semester-card__credits">${credits} credits${semester.isCurrent ? " • calculated live" : ""}</p>
        <div class="semester-card__actions">
          ${!semester.isCurrent ? `<button class="btn-icon-action" data-action="setCurrent" data-id="${semester.id}" title="Set as current">${ICON_STAR}</button>` : ""}
          <button class="btn-icon-action" data-action="edit" data-id="${semester.id}" title="Edit">${ICON_EDIT}</button>
          <button class="btn-icon-action" data-action="delete" data-id="${semester.id}" title="Delete">${ICON_DELETE}</button>
        </div>
      </div>
    `)
    .join("");

  grid.querySelectorAll('[data-action="setCurrent"]').forEach((btn) => {
    btn.addEventListener("click", () => {
      setCurrentSemester(btn.dataset.id);
      showToast("Current semester updated");
      renderCGPA();
      notifyDataChanged();
    });
  });
  grid.querySelectorAll('[data-action="edit"]').forEach((btn) => {
    btn.addEventListener("click", () => openEditSemesterForm(btn.dataset.id));
  });
  grid.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener("click", () => handleDeleteSemester(btn.dataset.id));
  });
}

function openAddSemesterForm() {
  const nextNumber = Math.max(0, ...getData().semesters.map((s) => s.number)) + 1;

  openModal({
    title: "Add Semester",
    fields: [
      { name: "number", label: "Semester Number", type: "number", value: nextNumber, min: 1 },
      { name: "sgpa", label: "SGPA", type: "number", value: 0, min: 0, max: 10 },
      { name: "credits", label: "Credits Earned", type: "number", value: 0, min: 0 },
      { name: "isCurrent", label: "Set as current semester", type: "checkbox", value: false },
    ],
    onSubmit: ({ number, sgpa, credits, isCurrent }) => {
      addSemester(Number(number), Number(sgpa), Number(credits), isCurrent);
      showToast("Semester added");
      renderCGPA();
      notifyDataChanged();
    },
  });
}

function openEditSemesterForm(semesterId) {
  const semester = getData().semesters.find((s) => s.id === semesterId);

  const fields = [
    { name: "number", label: "Semester Number", type: "number", value: semester.number, min: 1 },
  ];

  // The current semester's SGPA/credits are calculated live, so editing them manually doesn't make sense.
  if (!semester.isCurrent) {
    fields.push(
      { name: "sgpa", label: "SGPA", type: "number", value: semester.sgpa, min: 0, max: 10 },
      { name: "credits", label: "Credits Earned", type: "number", value: semester.credits, min: 0 }
    );
  }

  openModal({
    title: `Edit Semester ${semester.number}`,
    fields,
    onSubmit: (values) => {
      const updatedFields = { number: Number(values.number) };
      if (!semester.isCurrent) {
        updatedFields.sgpa = Number(values.sgpa);
        updatedFields.credits = Number(values.credits);
      }
      updateSemester(semesterId, updatedFields);
      showToast("Semester updated");
      renderCGPA();
      notifyDataChanged();
    },
  });
}

function handleDeleteSemester(semesterId) {
  const confirmed = confirm("Delete this semester? This cannot be undone.");
  if (!confirmed) return;

  const result = deleteSemester(semesterId);
  if (!result.success) {
    showToast(result.message);
    return;
  }
  showToast("Semester deleted");
  renderCGPA();
  notifyDataChanged();
}

const ICON_EDIT = `<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
const ICON_DELETE = `<svg viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>`;
const ICON_STAR = `<svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6-4.6-4.1 6.1-.6Z"/></svg>`;

document.getElementById("semester-add-btn").addEventListener("click", openAddSemesterForm);
