/* =========================================================================
   data.js
   -------------------------------------------------------------------------
   This file is the "model" layer of the app. It:
     1. Defines the DEFAULT dummy data used the very first time the site
        is opened (before the user has changed anything).
     2. Keeps one in-memory copy of the current data (`appData`).
     3. Exposes functions that other files use to read or change data.

   Every function that changes data also calls saveData() from storage.js,
   so the change is written to Local Storage immediately and survives a
   page refresh. Nothing in this app is hard-coded in the UI — every value
   the student sees can be added, edited or deleted through these functions.
   ========================================================================= */

import { loadData, saveData, clearData } from "./storage.js";
import { generateId, nowISO, DEFAULT_GRADE_SCALE, calculateSubjectPerformance, calculateSGPA } from "./utils.js";

/* ---------- DEFAULT DUMMY DATA ---------- */
/* This is only used the first time the app runs, or after a manual Reset. */
import { DEFAULT_DATA } from "./demo-data.js";

/* ---------- IN-MEMORY STORE ---------- */
let appData = null;

/**
 * Loads data from Local Storage into memory, or seeds it with the default
 * dummy data if this is the first time the app has ever been opened.
 * Must be called once when the app starts (see app.js).
 */
export function initializeData() {
  const savedData = loadData();
  appData = savedData || structuredClone(DEFAULT_DATA);
  if (!savedData) saveData(appData);
}

/** Returns the full in-memory data object. */
export function getData() {
  return appData;
}

/** Saves whatever is currently in memory back to Local Storage. */
function persist() {
  saveData(appData);
}

/** Adds a message to the top of the recent-activity feed (keeps only the latest 12). */
function logActivity(message) {
  appData.activities.unshift({ id: generateId("act"), message, timestamp: nowISO() });
  appData.activities = appData.activities.slice(0, 12);
}

/* =========================================================================
   PROFILE
   ========================================================================= */
export function updateProfile(updatedFields) {
  Object.assign(appData.profile, updatedFields);
  logActivity("Updated profile details");
  persist();
}

/* =========================================================================
   GRADING SCALE
   ========================================================================= */
export function addGradeBand(letter, min, point) {
  appData.gradeScale.push({ letter, min, point });
  logActivity(`Added grade band "${letter}"`);
  persist();
}

export function updateGradeBand(index, updatedFields) {
  Object.assign(appData.gradeScale[index], updatedFields);
  logActivity(`Updated grade band "${appData.gradeScale[index].letter}"`);
  persist();
}

export function deleteGradeBand(index) {
  const [removed] = appData.gradeScale.splice(index, 1);
  if (removed) logActivity(`Deleted grade band "${removed.letter}"`);
  persist();
}

/* =========================================================================
   SEMESTERS
   ========================================================================= */
export function getSemesterById(semesterId) {
  return appData.semesters.find((s) => s.id === semesterId);
}

export function getCurrentSemester() {
  return appData.semesters.find((s) => s.isCurrent) || appData.semesters[0];
}

export function addSemester(number, sgpa, credits, isCurrent) {
  const semester = { id: generateId("sem"), number, sgpa, credits, isCurrent: false };
  appData.semesters.push(semester);
  if (isCurrent) setCurrentSemester(semester.id);
  logActivity(`Added Semester ${number}`);
  persist();
}

export function updateSemester(semesterId, updatedFields) {
  const semester = getSemesterById(semesterId);
  Object.assign(semester, updatedFields);
  logActivity(`Updated Semester ${semester.number}`);
  persist();
}

/** Makes one semester "current" (live-calculated) and un-marks every other one. */
export function setCurrentSemester(semesterId) {
  appData.semesters.forEach((s) => {
    s.isCurrent = s.id === semesterId;
  });
  const semester = getSemesterById(semesterId);
  logActivity(`Set Semester ${semester.number} as the current semester`);
  persist();
}

/**
 * Deletes a semester. Refuses to delete the current semester or a
 * semester that still has subjects assigned to it, returning a message
 * explaining why instead of silently failing.
 */
export function deleteSemester(semesterId) {
  const semester = getSemesterById(semesterId);
  if (!semester) return { success: false, message: "Semester not found." };
  if (semester.isCurrent) {
    return { success: false, message: "You can't delete the current semester. Set another semester as current first." };
  }
  const hasSubjects = appData.subjects.some((s) => s.semesterId === semesterId);
  if (hasSubjects) {
    return { success: false, message: "This semester still has subjects assigned to it. Move or delete those subjects first." };
  }

  appData.semesters = appData.semesters.filter((s) => s.id !== semesterId);
  logActivity(`Deleted Semester ${semester.number}`);
  persist();
  return { success: true };
}

/* =========================================================================
   SUBJECTS
   ========================================================================= */
export function getSubjectById(subjectId) {
  return appData.subjects.find((subject) => subject.id === subjectId);
}

export function getSubjectsForSemester(semesterId) {
  return appData.subjects.filter((s) => s.semesterId === semesterId);
}

export function addSubject(subjectFields) {
  appData.subjects.push({ id: generateId("sub"), ...subjectFields });
  logActivity(`Added subject "${subjectFields.name}"`);
  persist();
}

export function updateSubject(subjectId, updatedFields) {
  const subject = getSubjectById(subjectId);
  Object.assign(subject, updatedFields);
  logActivity(`Updated subject "${subject.name}"`);
  persist();
}

/** Deletes a subject AND every assignment/quiz that belonged to it. */
export function deleteSubject(subjectId) {
  const subject = getSubjectById(subjectId);
  appData.subjects = appData.subjects.filter((s) => s.id !== subjectId);
  appData.assignments = appData.assignments.filter((a) => a.subjectId !== subjectId);
  appData.quizzes = appData.quizzes.filter((q) => q.subjectId !== subjectId);
  if (subject) logActivity(`Deleted subject "${subject.name}" and its assignments/quizzes`);
  persist();
}

/**
 * Returns { subject, performance } for every subject in the given semester,
 * using the student's own configured grading scale.
 */
export function getSemesterResults(semesterId) {
  return getSubjectsForSemester(semesterId).map((subject) => ({
    subject,
    performance: calculateSubjectPerformance(subject, appData.gradeScale),
  }));
}

/** Convenience wrapper: results for whichever semester is marked current. */
export function getCurrentSemesterResults() {
  return getSemesterResults(getCurrentSemester().id);
}

/**
 * Returns the { sgpa, credits } that should actually be used for a
 * semester: for the CURRENT semester these are calculated live from its
 * subjects (only subjects with contributesToCGPA count towards the SGPA
 * itself, but credits shown/used for weighting include every subject).
 * For any other semester, the values typed in manually are used as-is.
 */
export function getEffectiveSemesterStats(semesterId) {
  const semester = getSemesterById(semesterId);
  if (!semester.isCurrent) {
    return { sgpa: semester.sgpa, credits: semester.credits };
  }

  const results = getSemesterResults(semesterId);
  const totalCredits = results.reduce((total, r) => total + r.subject.credits, 0);
  const contributingRows = results
  .filter((r) => r.subject.contributesToCGPA)
  .map((r) => ({
    credits: r.subject.credits,
    gradePoint: r.performance.officialGrade.point,
  }));
  const sgpa = calculateSGPA(contributingRows);

  return { sgpa, credits: totalCredits };
}

/* =========================================================================
   ASSIGNMENT CRUD
   ========================================================================= */
export function getAssignmentsForSubject(subjectId) {
  return appData.assignments.filter((a) => a.subjectId === subjectId);
}

export function addAssignment(subjectId, title, dueDate, maxMarks) {
  const subject = getSubjectById(subjectId);
  appData.assignments.push({ id: generateId("asg"), subjectId, title, dueDate, status: "Pending", marks: null, maxMarks });
  logActivity(`Added assignment "${title}" for ${subject.name}`);
  persist();
}

export function updateAssignment(assignmentId, updatedFields) {
  const assignment = appData.assignments.find((a) => a.id === assignmentId);
  Object.assign(assignment, updatedFields);
  logActivity(`Updated assignment "${assignment.title}"`);
  persist();
}

export function deleteAssignment(assignmentId) {
  const assignment = appData.assignments.find((a) => a.id === assignmentId);
  appData.assignments = appData.assignments.filter((a) => a.id !== assignmentId);
  if (assignment) logActivity(`Deleted assignment "${assignment.title}"`);
  persist();
}

/* =========================================================================
   QUIZ CRUD
   ========================================================================= */
export function getQuizzesForSubject(subjectId) {
  return appData.quizzes.filter((q) => q.subjectId === subjectId);
}

export function addQuiz(subjectId, name, date, maxMarks) {
  const subject = getSubjectById(subjectId);
  appData.quizzes.push({ id: generateId("qz"), subjectId, name, date, marks: null, maxMarks });
  logActivity(`Added quiz "${name}" for ${subject.name}`);
  persist();
}

export function updateQuiz(quizId, updatedFields) {
  const quiz = appData.quizzes.find((q) => q.id === quizId);
  Object.assign(quiz, updatedFields);
  logActivity(`Updated quiz "${quiz.name}"`);
  persist();
}

export function deleteQuiz(quizId) {
  const quiz = appData.quizzes.find((q) => q.id === quizId);
  appData.quizzes = appData.quizzes.filter((q) => q.id !== quizId);
  if (quiz) logActivity(`Deleted quiz "${quiz.name}"`);
  persist();
}

/* =========================================================================
   IMPORT / EXPORT / RESET
   ========================================================================= */

/** Returns the raw data object, ready to be JSON.stringify-ed for export. */
export function exportData() {
  return appData;
}

/**
 * Replaces ALL app data with an imported object (e.g. from a JSON backup
 * file). Very lightly validated: we just check the top-level shape looks
 * right so a completely unrelated JSON file doesn't crash the app.
 */
export function importData(importedData) {
  const requiredKeys = ["profile", "semesters", "subjects", "assignments", "quizzes"];
  const looksValid = requiredKeys.every((key) => key in importedData);
  if (!looksValid) {
    return { success: false, message: "This file doesn't look like a Campus Ledger backup." };
  }

  appData = importedData;
  if (!appData.activities) appData.activities = [];
  if (!appData.gradeScale) appData.gradeScale = DEFAULT_GRADE_SCALE.map((band) => ({ ...band }));
  logActivity("Imported data from a backup file");
  persist();
  return { success: true };
}

/** Wipes everything and restores the original dummy data. */
export function resetToOriginalData() {
  clearData();
  appData = structuredClone(DEFAULT_DATA);
  persist();
}
