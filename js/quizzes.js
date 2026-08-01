/* =========================================================================
   quizzes.js
   -------------------------------------------------------------------------
   Renders the Quizzes page (subject grid + per-subject quiz table) and
   handles adding, editing and deleting quizzes through the shared modal.
   Structurally this mirrors assignments.js.
   ========================================================================= */

import {
  getData,
  getCurrentSemester,
  getSubjectsForSemester,
  getQuizzesForSubject,
  addQuiz,
  updateQuiz,
  deleteQuiz,
} from "./data.js";
import { formatDate, daysUntil } from "./utils.js";
import { openModal } from "./modal.js";
import { showToast, populateSemesterFilter } from "./ui.js";
import { notifyDataChanged } from "./app-events.js";

let openSubjectId = null; // null = showing the subject grid

const listView = document.getElementById("quizzes-list-view");
const detailView = document.getElementById("quizzes-detail-view");
const subjectGrid = document.getElementById("quizzes-subject-grid");
const table = document.getElementById("quizzes-table");
const detailTitle = document.getElementById("quizzes-detail-title");
const semesterFilter = document.getElementById("quizzes-semester-filter");

/** Redraws whichever view (subject grid or a subject's quiz table) is active. */
export function renderQuizzes() {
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
      const subjectQuizzes = getQuizzesForSubject(subject.id);
      const upcoming = subjectQuizzes.filter((q) => q.marks === null).length;
      const completed = subjectQuizzes.filter((q) => q.marks !== null).length;

      return `
        <button class="subject-card" data-subject-id="${subject.id}">
          <span class="subject-card__code">${subject.code}</span>
          <h4 class="subject-card__name">${subject.name}</h4>
          <p class="subject-card__meta">${subjectQuizzes.length} quiz${subjectQuizzes.length === 1 ? "" : "zes"}</p>
          <div class="subject-card__footer">
            <span class="badge badge--success">${completed} taken</span>
            <span class="badge badge--info">${upcoming} upcoming</span>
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
  detailTitle.textContent = `${subject.name} — Quizzes`;

  const subjectQuizzes = getQuizzesForSubject(subjectId)
    .slice()
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  if (subjectQuizzes.length === 0) {
    table.innerHTML = `<div style="padding: 30px;"><p class="empty-note">No quizzes yet for this subject. Click "+ Add Quiz" to create one.</p></div>`;
    return;
  }

  const headerRow = `
    <div class="record-row record-row--header">
      <span>Quiz Name</span><span>Date</span><span>Status</span><span>Marks</span><span></span>
    </div>
  `;

  const rows = subjectQuizzes
    .map((quiz) => {
      const isUpcoming = quiz.marks === null;
      const statusLabel = isUpcoming ? (daysUntil(quiz.date) < 0 ? "Awaiting marks" : "Upcoming") : "Completed";
      const statusClass = isUpcoming ? "badge--info" : "badge--success";
      const marksLabel = quiz.marks === null ? "—" : `${quiz.marks} / ${quiz.maxMarks}`;

      return `
        <div class="record-row">
          <span class="record-row__title">${quiz.name}</span>
          <span>${formatDate(quiz.date)}</span>
          <span><span class="badge ${statusClass}">${statusLabel}</span></span>
          <span class="record-marks">${marksLabel}</span>
          <span class="record-row__actions">
            <button class="btn-icon-action" data-action="edit" data-id="${quiz.id}" aria-label="Edit">
              <svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
            <button class="btn-icon-action" data-action="delete" data-id="${quiz.id}" aria-label="Delete">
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

/** Opens the modal to create a new quiz for the currently open subject. */
function openAddForm() {
  openModal({
    title: "Add Quiz",
    fields: [
      { name: "name", label: "Quiz Name", type: "text" },
      { name: "date", label: "Quiz Date", type: "date" },
      { name: "maxMarks", label: "Maximum Marks", type: "number", value: 10, min: 1 },
    ],
    onSubmit: ({ name, date, maxMarks }) => {
      addQuiz(openSubjectId, name, date, Number(maxMarks));
      showToast("Quiz added");
      renderDetail(openSubjectId);
      notifyDataChanged();
    },
  });
}

/** Opens the modal pre-filled with an existing quiz's details. */
function openEditForm(quizId, subjectId) {
  const quiz = getQuizzesForSubject(subjectId).find((q) => q.id === quizId);

  openModal({
    title: "Edit Quiz",
    fields: [
      { name: "name", label: "Quiz Name", type: "text", value: quiz.name },
      { name: "date", label: "Quiz Date", type: "date", value: quiz.date },
      { name: "maxMarks", label: "Maximum Marks", type: "number", value: quiz.maxMarks, min: 1 },
      { name: "marks", label: "Marks Obtained (leave blank if not taken yet)", type: "number", value: quiz.marks ?? "", required: false, min: 0 },
    ],
    onSubmit: ({ name, date, maxMarks, marks }) => {
      updateQuiz(quizId, {
        name,
        date,
        maxMarks: Number(maxMarks),
        marks: marks === "" ? null : Number(marks),
      });
      showToast("Quiz updated");
      renderDetail(subjectId);
      notifyDataChanged();
    },
  });
}

function handleDelete(quizId) {
  const confirmed = confirm("Delete this quiz? This cannot be undone.");
  if (!confirmed) return;

  deleteQuiz(quizId);
  showToast("Quiz deleted");
  renderDetail(openSubjectId);
  notifyDataChanged();
}

/* ---------- static event listeners (wired once) ---------- */
document.getElementById("quizzes-back-btn").addEventListener("click", () => {
  openSubjectId = null;
  renderSubjectGrid();
});

document.getElementById("quizzes-add-btn").addEventListener("click", openAddForm);
semesterFilter.addEventListener("change", renderSubjectGrid);
