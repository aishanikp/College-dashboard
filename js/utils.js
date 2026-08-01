/* =========================================================================
   utils.js
   -------------------------------------------------------------------------
   Small, reusable helper functions used across the app: generating ids,
   formatting dates, and the grading / GPA math. Keeping this logic in
   one file means the same formula is used everywhere (Grades page,
   Dashboard, CGPA page) instead of being copy-pasted.
   ========================================================================= */

/** Creates a short, unique-enough id such as "asg-l3f8k2". */
export function generateId(prefix) {
  return `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

/** Current timestamp as an ISO string, used for activity log entries. */
export function nowISO() {
  return new Date().toISOString();
}

/** Formats "2026-07-05" into "5 Jul 2026". */
export function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Turns a timestamp into a friendly relative string like "2 days ago". */
export function timeAgo(isoTimestamp) {
  const secondsElapsed = Math.floor((Date.now() - new Date(isoTimestamp).getTime()) / 1000);

  if (secondsElapsed < 60) return "just now";
  const minutes = Math.floor(secondsElapsed / 60);
  if (minutes < 60) return `${minutes} min${minutes > 1 ? "s" : ""} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? "s" : ""} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days > 1 ? "s" : ""} ago`;
  return formatDate(isoTimestamp);
}

/** How many whole days remain until a given date (negative if it has passed). */
export function daysUntil(dateString) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateString);
  target.setHours(0, 0, 0, 0);
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

/** Default grading scale, used only if the student hasn't configured their own. */
export const DEFAULT_GRADE_SCALE = [
  { letter: "A+", min: 90, point: 10 },
  { letter: "A",  min: 80, point: 9 },
  { letter: "B",  min: 70, point: 8 },
  { letter: "C",  min: 60, point: 7 },
  { letter: "D",  min: 50, point: 6 },
  { letter: "E",  min: 40, point: 5 },
  { letter: "F",  min: 0,  point: 0 },
];

/**
 * Converts a percentage score into a letter grade + grade point, using
 * whatever grading scale the student has configured on the Settings page
 * (falls back to DEFAULT_GRADE_SCALE if none is supplied). The scale is
 * a list of { letter, min, point } bands; we pick the first band (after
 * sorting high-to-low by `min`) whose threshold the percentage meets.
 */
export function calculateGrade(percentage, gradeScale) {
  const scale = gradeScale && gradeScale.length > 0 ? gradeScale : DEFAULT_GRADE_SCALE;
  const sortedScale = [...scale].sort((a, b) => b.min - a.min);
  const band = sortedScale.find((b) => percentage >= b.min) || sortedScale[sortedScale.length - 1];
  return { letter: band.letter, point: band.point };
}
export function getOfficialGrade(subject, gradeScale) {
  // If an official grade has been entered, use it.
  if (subject.officialGrade) {
    const scale = gradeScale && gradeScale.length
      ? gradeScale
      : DEFAULT_GRADE_SCALE;

    const band = scale.find(g => g.letter === subject.officialGrade);

    return {
      letter: subject.officialGrade,
      point: band ? band.point : 0,
    };
  }

  // Otherwise fall back to the calculated (absolute) grade.
  return calculateGrade(
    (
      (
        subject.assignmentMarks +
        subject.quizMarks +
        subject.midTermMarks +
        subject.endTermMarks
      ) /
      (
        subject.assignmentMax +
        subject.quizMax +
        subject.midTermMax +
        subject.endTermMax
      )
    ) * 100,
    gradeScale
  );
}

/**
 * Calculates the full marks breakdown for one subject. Assignment, Quiz,
 * Mid-Term and End-Term marks are all stored directly on the subject
 * (editable from the Grades page), so this just totals them up and works
 * out the percentage + grade.
 *
 * @param {object} subject - a subject record from appData.subjects
 * @param {object[]} gradeScale - the student's configured grading scale
 */
export function calculateSubjectPerformance(subject, gradeScale) {
  const totalMarks =
    subject.assignmentMarks + subject.quizMarks + subject.midTermMarks + subject.endTermMarks;
  const totalMax = subject.assignmentMax + subject.quizMax + subject.midTermMax + subject.endTermMax;
  const percentage = totalMax > 0 ? (totalMarks / totalMax) * 100 : 0;
  const absoluteGrade = calculateGrade(percentage, gradeScale);
  const officialGrade = getOfficialGrade(subject, gradeScale);

  // Pass/Fail subjects show "Pass"/"Fail" instead of a letter, using 40% as the pass mark.
  const displayLabel = subject.isPassFail ? (percentage >= 40 ? "Pass" : "Fail") : officialGrade.letter;

  return {
  assignmentMarks: subject.assignmentMarks,
  assignmentMax: subject.assignmentMax,
  quizMarks: subject.quizMarks,
  quizMax: subject.quizMax,
  midTermMarks: subject.midTermMarks,
  midTermMax: subject.midTermMax,
  endTermMarks: subject.endTermMarks,
  endTermMax: subject.endTermMax,
  totalMarks,
  totalMax,
  percentage: Math.round(percentage * 10) / 10,

  grade: {
    letter: officialGrade.letter,
    point: officialGrade.point,
    displayLabel,
  },

  officialGrade,
  absoluteGrade,
};
}

/** Adds up one numeric field across an array of objects. */
function sumField(items, fieldName) {
  return items.reduce((total, item) => total + (item[fieldName] || 0), 0);
}

/**
 * Calculates SGPA (Semester Grade Point Average) for a list of
 * {credits, gradePoint} entries: sum(credits x gradePoint) / sum(credits).
 * Only subjects that "contribute to CGPA" should be passed in here.
 */
export function calculateSGPA(subjectResults) {
  const totalCredits = sumField(subjectResults, "credits");
  if (totalCredits === 0) return 0;
  const weightedPoints = subjectResults.reduce(
    (total, subject) => total + subject.credits * subject.gradePoint,
    0
  );
  return Math.round((weightedPoints / totalCredits) * 100) / 100;
}

/**
 * Calculates CGPA (Cumulative GPA) across every semester the student has
 * completed so far, weighting each semester's SGPA by its credit load.
 */
export function calculateCGPA(allSemesters) {
  const totalCredits = sumField(allSemesters, "credits");
  if (totalCredits === 0) return 0;
  const weightedPoints = allSemesters.reduce(
    (total, sem) => total + sem.sgpa * sem.credits,
    0
  );
  return Math.round((weightedPoints / totalCredits) * 100) / 100;
}

/** Escapes text before inserting it into innerHTML, to keep user input safe. */
export function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}
