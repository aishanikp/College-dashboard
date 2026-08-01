/* =========================================================================
   assignments.js
   -------------------------------------------------------------------------
   Renders the Assignments page (subject grid + per-subject assignment
   table) and handles adding, editing and deleting assignments through
   the shared modal component.
   ========================================================================= */

import {
  getData,
  getCurrentSemester,
  getSubjectsForSemester,
  getAssignmentsForSubject,
  addAssignment,
  updateAssignment,
  deleteAssignment,
} from "./data.js";
import { formatDate, daysUntil } from "./utils.js";
import { openModal } from "./modal.js";
import { showToast, populateSemesterFilter } from "./ui.js";
import { notifyDataChanged } from "./app-events.js";

let openSubjectId = null; // null = showing the subject grid

const listView = document.getElementById("assignments-list-view");
const detailView = document.getElementById("assignments-detail-view");
const subjectGrid = document.getElementById("assignments-subject-grid");
const table = document.getElementById("assignments-table");
const detailTitle = document.getElementById("assignments-detail-title");
const semesterFilter = document.getElementById("assignments-semester-filter");

/** Redraws whichever view (subject grid or a subject's assignment table) is active. */
export function renderAssignments() {
  populateSemesterFilter(semesterFilter, getData().semesters);
  if (openSubjectId) {
    renderDetail(openSubjectId);
  } else {
    renderSubjectGrid();
  }
}

/** Returns the subjects that match the current semester filter. */
function getFilteredSubjects() {
  const data = getData();
  const filterValue = semesterFilter.value;
  if (filterValue === "all") return data.subjects;
  const semesterId = filterValue === "current" ? getCurrentSemester().id : filterValue;
  return getSubjectsForSemester(semesterId);
}

function renderSubjectGrid() {
  listView.classList.remove("hidden");
  detailView.classList.add("hidden");

  const subjects = getFilteredSubjects();

  if (subjects.length === 0) {
    subjectGrid.innerHTML = `<p class="empty-note">No subjects in this semester yet. Add subjects from the Grades page first.</p>`;
    return;
  }

  subjectGrid.innerHTML = subjects
    .map((subject) => {
      const subjectAssignments = getAssignmentsForSubject(subject.id);
      const pending = subjectAssignments.filter((a) => a.status === "Pending").length;
      const completed = subjectAssignments.filter((a) => a.status === "Completed").length;

      return `
        <button class="subject-card" data-subject-id="${subject.id}">
          <span class="subject-card__code">${subject.code}</span>
          <h4 class="subject-card__name">${subject.name}</h4>
          <p class="subject-card__meta">${subjectAssignments.length} assignment${subjectAssignments.length === 1 ? "" : "s"}</p>
          <div class="subject-card__footer">
            <span class="badge badge--success">${completed} done</span>
            <span class="badge badge--warning">${pending} pending</span>
          </div>
        </button>
      `;
    })
    .join("");

  subjectGrid.querySelectorAll(".subject-card").forEach((card) => {
    card.addEventListener("click", () => {
      openSubjectId = card.dataset.subjectId;
      renderDetail(openSubjectId);
    });
  });
}

function renderDetail(subjectId) {
  const data = getData();
  const subject = data.subjects.find((s) => s.id === subjectId);

  if (!subject) {
    openSubjectId = null;
    renderSubjectGrid();
    return;
  }

  listView.classList.add("hidden");
  detailView.classList.remove("hidden");
  detailTitle.textContent = `${subject.name} — Assignments`;

  const subjectAssignments = getAssignmentsForSubject(subjectId)
    .slice()
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  if (subjectAssignments.length === 0) {
    table.innerHTML = `<div style="padding: 30px;"><p class="empty-note">No assignments yet for this subject. Click "+ Add Assignment" to create one.</p></div>`;
    return;
  }

  const headerRow = `
    <div class="record-row record-row--header">
      <span>Title</span><span>Due Date</span><span>Status</span><span>Marks</span><span></span>
    </div>
  `;

  const rows = subjectAssignments
    .map((assignment) => {
      const isOverdue = assignment.status === "Pending" && daysUntil(assignment.dueDate) < 0;
      const statusLabel = isOverdue ? "Overdue" : assignment.status;
      const statusClass = isOverdue ? "badge--danger" : assignment.status === "Completed" ? "badge--success" : "badge--warning";
      const marksLabel = assignment.marks === null ? "—" : `${assignment.marks} / ${assignment.maxMarks}`;

      return `
        <div class="record-row">
          <span class="record-row__title">${assignment.title}</span>
          <span>${formatDate(assignment.dueDate)}</span>
          <span><span class="badge ${statusClass}">${statusLabel}</span></span>
          <span class="record-marks">${marksLabel}</span>
          <span class="record-row__actions">
            <button class="btn-icon-action" data-action="edit" data-id="${assignment.id}" aria-label="Edit">
              <svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
            <button class="btn-icon-action" data-action="delete" data-id="${assignment.id}" aria-label="Delete">
              <svg viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
            </button>
          </span>
        </div>
      `;
    })
    .join("");

  table.innerHTML = headerRow + rows;

  table.querySelectorAll('[data-action="edit"]').forEach((btn) => {
    btn.addEventListener("click", () => openEditForm(btn.dataset.id, subjectId));
  });
  table.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener("click", () => handleDelete(btn.dataset.id));
  });
}

/** Opens the modal to create a new assignment for the currently open subject. */
function openAddForm() {
  openModal({
    title: "Add Assignment",
    fields: [
      { name: "title", label: "Assignment Title", type: "text" },
      { name: "dueDate", label: "Due Date", type: "date" },
      { name: "maxMarks", label: "Maximum Marks", type: "number", value: 20, min: 1 },
    ],
    onSubmit: ({ title, dueDate, maxMarks }) => {
      addAssignment(openSubjectId, title, dueDate, Number(maxMarks));
      showToast("Assignment added");
      renderDetail(openSubjectId);
      notifyDataChanged();
    },
  });
}

/** Opens the modal pre-filled with an existing assignment's details. */
function openEditForm(assignmentId, subjectId) {
  const assignment = getAssignmentsForSubject(subjectId).find((a) => a.id === assignmentId);

  openModal({
    title: "Edit Assignment",
    fields: [
      { name: "title", label: "Assignment Title", type: "text", value: assignment.title },
      { name: "dueDate", label: "Due Date", type: "date", value: assignment.dueDate },
      { name: "status", label: "Status", type: "select", options: ["Pending", "Completed"], value: assignment.status },
      { name: "maxMarks", label: "Maximum Marks", type: "number", value: assignment.maxMarks, min: 1 },
      { name: "marks", label: "Marks Obtained (leave blank if not graded)", type: "number", value: assignment.marks ?? "", required: false, min: 0 },
    ],
    onSubmit: ({ title, dueDate, status, maxMarks, marks }) => {
      updateAssignment(assignmentId, {
        title,
        dueDate,
        status,
        maxMarks: Number(maxMarks),
        marks: marks === "" ? null : Number(marks),
      });
      showToast("Assignment updated");
      renderDetail(subjectId);
      notifyDataChanged();
    },
  });
}

function handleDelete(assignmentId) {
  const confirmed = confirm("Delete this assignment? This cannot be undone.");
  if (!confirmed) return;

  deleteAssignment(assignmentId);
  showToast("Assignment deleted");
  renderDetail(openSubjectId);
  notifyDataChanged();
}

/* ---------- static event listeners (wired once) ---------- */
document.getElementById("assignments-back-btn").addEventListener("click", () => {
  openSubjectId = null;
  renderSubjectGrid();
});

document.getElementById("assignments-add-btn").addEventListener("click", openAddForm);
semesterFilter.addEventListener("change", renderSubjectGrid);
