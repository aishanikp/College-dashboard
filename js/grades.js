/* =========================================================================
   grades.js
   -------------------------------------------------------------------------
   Renders the Grades page. It has two views inside one page:
     1. A grid of subject cards, filterable by semester (the "list view").
     2. A detailed marks breakdown for one subject, with Edit/Delete
        controls (the "detail view").
   ========================================================================= */

import {
  getData,
  getCurrentSemester,
  getSemesterResults,
  getSubjectById,
  addSubject,
  updateSubject,
  deleteSubject,
} from "./data.js";
import { calculateSubjectPerformance } from "./utils.js";
import { openModal } from "./modal.js";
import { showToast, populateSemesterFilter } from "./ui.js";
import { notifyDataChanged } from "./app-events.js";

let openSubjectId = null; // null = showing the list view

const listView = document.getElementById("grades-list-view");
const detailView = document.getElementById("grades-detail-view");
const subjectGrid = document.getElementById("grades-subject-grid");
const detailContent = document.getElementById("grades-detail-content");
const detailTitle = document.getElementById("grades-detail-title");
const semesterFilter = document.getElementById("grades-semester-filter");

/** Redraws whichever view (list or detail) is currently active. */
export function renderGrades() {
  populateSemesterFilter(semesterFilter, getData().semesters);
  if (openSubjectId) {
    renderDetail(openSubjectId);
  } else {
    renderList();
  }
}

/** Returns the { subject, performance } rows that match the current semester filter. */
function getFilteredResults() {
  const data = getData();
  const filterValue = semesterFilter.value;

  if (filterValue === "all") {
    return data.subjects.map((subject) => ({
      subject,
      performance: calculateSubjectPerformance(subject, data.gradeScale),
    }));
  }

  const semesterId = filterValue === "current" ? getCurrentSemester().id : filterValue;
  return getSemesterResults(semesterId);
}

function renderList() {
  listView.classList.remove("hidden");
  detailView.classList.add("hidden");

  const results = getFilteredResults();
  const showSemesterTag = semesterFilter.value === "all";
  const data = getData();

  if (results.length === 0) {
    subjectGrid.innerHTML = `<p class="empty-note">No subjects here yet. Click "+ Add Subject" to create one.</p>`;
    return;
  }

  subjectGrid.innerHTML = results
    .map(({ subject, performance }) => {
      const semester = data.semesters.find((s) => s.id === subject.semesterId);
      const semesterTag = showSemesterTag && semester ? ` • Sem ${semester.number}` : "";
      const gradeLabel = performance.grade.displayLabel;

      return `
        <button class="subject-card" data-subject-id="${subject.id}">
          <span class="subject-card__code">${subject.code}</span>
          <h4 class="subject-card__name">${subject.name}</h4>
          <p class="subject-card__meta">${subject.credits} credits${semesterTag}</p>
          <div class="subject-card__footer">
            <span class="subject-card__stat">${performance.totalMarks}/${performance.totalMax}</span>
            <span class="badge ${gradeBadgeClass(gradeLabel)}">${gradeLabel}</span>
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
  const subject = getSubjectById(subjectId);

  // If the subject no longer exists (e.g. it was just deleted), fall back to the list.
  if (!subject) {
    openSubjectId = null;
    renderList();
    return;
  }

  listView.classList.add("hidden");
  detailView.classList.remove("hidden");

  const performance = calculateSubjectPerformance(subject, data.gradeScale);
  const semester = data.semesters.find((s) => s.id === subject.semesterId);
  const gradeLabel = performance.grade.displayLabel;
  const absoluteGradeLabel = performance.absoluteGrade.letter;

  detailTitle.textContent = subject.name;

  const tags = [
    subject.isPassFail ? `<span class="badge badge--info">Pass/Fail</span>` : "",
    !subject.contributesToCGPA ? `<span class="badge badge--warning">Not counted in CGPA</span>` : "",
  ].filter(Boolean).join(" ");

  detailContent.innerHTML = `
    <div class="grade-detail-card">
      <div class="grade-detail-card__top">
        <div>
          <h2>${subject.name}</h2>
          <p>${subject.code} • ${subject.credits} credits • Semester ${semester ? semester.number : "—"} • Attendance ${subject.attendance}%</p>
          <div style="margin-top:8px; display:flex; gap:6px;">${tags}</div>
        </div>
        <div class="grade-letter-tile ${gradeBadgeClass(gradeLabel)}">
        <strong>${gradeLabel}</strong>
        </div>
      </div>

      <div class="marks-breakdown">
        <div class="marks-tile">
          <span>Mid-Term Marks</span>
          <strong>${performance.midTermMarks}<small> / ${performance.midTermMax}</small></strong>
        </div>
        <div class="marks-tile">
          <span>End-Term Marks</span>
          <strong>${performance.endTermMarks}<small> / ${performance.endTermMax}</small></strong>
        </div>
        <div class="marks-tile">
          <span>Quiz Marks</span>
          <strong>${performance.quizMarks}<small> / ${performance.quizMax}</small></strong>
        </div>
        <div class="marks-tile">
          <span>Assignment Marks</span>
          <strong>${performance.assignmentMarks}<small> / ${performance.assignmentMax}</small></strong>
        </div>
      </div>

      <div class="marks-tile marks-tile--total" style="margin-top:14px;">
        <span>Total Marks</span>
        <strong>${performance.totalMarks}<small> / ${performance.totalMax}</small></strong>
      </div>
      <div class="marks-breakdown" style="margin-top:14px;">
      <div class="marks-tile">
      <span>Official Grade</span>
      <strong>${gradeLabel}</strong>
      </div>

      <div class="marks-tile">
      <span>Absolute Grade</span>
      <strong>${absoluteGradeLabel}</strong>
      </div>
      </div>

      <div class="progress-track" style="margin-top: 18px;">
        <div class="progress-track__fill" style="width: ${performance.percentage}%"></div>
      </div>
      <p class="page-intro" style="margin-top: 8px;">${performance.percentage}% overall in this subject</p>
    </div>
  `;
}

/** Builds the shared Add/Edit Subject form fields, optionally pre-filled with an existing subject. */
function buildSubjectFormFields(subject) {
  const semesters = getData().semesters.slice().sort((a, b) => a.number - b.number);

  return [
    { name: "code", label: "Course Code", type: "text", value: subject?.code ?? "" },
    { name: "name", label: "Course Name", type: "text", value: subject?.name ?? "" },
    { name: "credits", label: "Credits", type: "number", value: subject?.credits ?? 3, min: 1, max: 10 },
    {
      name: "semesterId",
      label: "Semester",
      type: "select",
      options: semesters.map((s) => ({ value: s.id, label: `Semester ${s.number}${s.isCurrent ? " (current)" : ""}` })),
      value: subject?.semesterId ?? getCurrentSemester().id,
    },
    { name: "attendance", label: "Attendance (%)", type: "number", value: subject?.attendance ?? 100, min: 0, max: 100 },
    { name: "assignmentMarks", label: "Assignment Marks (/10)", type: "number", value: subject?.assignmentMarks ?? 0, min: 0, max: 10 },
    { name: "quizMarks", label: "Quiz Marks (/10)", type: "number", value: subject?.quizMarks ?? 0, min: 0, max: 10 },
    { name: "midTermMarks", label: "Mid-Term Marks (/30)", type: "number", value: subject?.midTermMarks ?? 0, min: 0, max: 30 },
    { name: "endTermMarks", label: "End-Term Marks (/50)", type: "number", value: subject?.endTermMarks ?? 0, min: 0, max: 50 },
    {name: "officialGrade",label: "Official Grade",type: "select",options: ["A+", "A", "B", "C", "D", "E", "F"],value: subject?.officialGrade ?? "",required: false,},
    { name: "contributesToCGPA", label: "Contributes to CGPA", type: "checkbox", value: subject?.contributesToCGPA ?? true },
    { name: "isPassFail", label: "Pass / Fail subject (no letter grade)", type: "checkbox", value: subject?.isPassFail ?? false },
  ];
}

/** Turns the modal's raw string values into a properly-typed subject object. */
function parseSubjectFormValues(values) {
  return {
    code: values.code.trim().toUpperCase(),
    name: values.name.trim(),
    credits: Number(values.credits),
    semesterId: values.semesterId,
    attendance: Number(values.attendance),
    assignmentMarks: Number(values.assignmentMarks),
    assignmentMax: 10,
    quizMarks: Number(values.quizMarks),
    quizMax: 10,
    midTermMarks: Number(values.midTermMarks),
    midTermMax: 30,
    endTermMarks: Number(values.endTermMarks),
    endTermMax: 50,
    officialGrade: values.officialGrade || null,
    contributesToCGPA: values.contributesToCGPA,
    isPassFail: values.isPassFail,
  };
}

function openAddSubjectForm() {
  openModal({
    title: "Add Subject",
    fields: buildSubjectFormFields(null),
    onSubmit: (values) => {
      addSubject(parseSubjectFormValues(values));
      showToast("Subject added");
      renderList();
      notifyDataChanged();
    },
  });
}

function openEditSubjectForm(subjectId) {
  const subject = getSubjectById(subjectId);
  openModal({
    title: "Edit Subject",
    fields: buildSubjectFormFields(subject),
    onSubmit: (values) => {
      updateSubject(subjectId, parseSubjectFormValues(values));
      showToast("Subject updated");
      renderDetail(subjectId);
      notifyDataChanged();
    },
  });
}

function handleDeleteSubject(subjectId) {
  const subject = getSubjectById(subjectId);
  const confirmed = confirm(
    `Delete "${subject.name}"? Its assignments and quizzes will be deleted too. This cannot be undone.`
  );
  if (!confirmed) return;

  deleteSubject(subjectId);
  showToast("Subject deleted");
  openSubjectId = null;
  renderList();
  notifyDataChanged();
}

/** Maps a grade/result label to one of our badge color classes. */
function gradeBadgeClass(label) {
  if (["O", "A+", "A", "Pass"].includes(label)) return "badge--success";
  if (["B+", "B"].includes(label)) return "badge--warning";
  return "badge--danger";
}

/* ---------- static event listeners (wired once) ---------- */
document.getElementById("grades-back-btn").addEventListener("click", () => {
  openSubjectId = null;
  renderList();
});
document.getElementById("grades-add-subject-btn").addEventListener("click", openAddSubjectForm);
document.getElementById("grades-edit-subject-btn").addEventListener("click", () => openEditSubjectForm(openSubjectId));
document.getElementById("grades-delete-subject-btn").addEventListener("click", () => handleDeleteSubject(openSubjectId));
semesterFilter.addEventListener("change", renderList);
