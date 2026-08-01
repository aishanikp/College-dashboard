/* =========================================================================
   dashboard.js
   -------------------------------------------------------------------------
   Renders the Dashboard page: welcome banner, stat cards, quick links,
   upcoming quizzes and the recent activity feed.
   ========================================================================= */

import { getData, getCurrentSemester, getEffectiveSemesterStats } from "./data.js";
import { calculateCGPA, formatDate, timeAgo, daysUntil } from "./utils.js";

const ICONS = {
  grades: `<svg viewBox="0 0 24 24"><path d="M4 19.5V5.5A2.5 2.5 0 0 1 6.5 3H20v16.5"/><path d="M6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v0A2.5 2.5 0 0 1 6.5 16H20"/></svg>`,
  cgpa: `<svg viewBox="0 0 24 24"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 6h6v6"/></svg>`,
  assignments: `<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>`,
  quizzes: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.5 2.5 0 1 1 3.4 2.3c-.8.4-1.4 1-1.4 2"/><circle cx="12" cy="17" r="0.6" fill="currentColor" stroke="none"/></svg>`,
  settings: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.04 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.04H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1.04-1.56V3a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.56 1.04H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15Z"/></svg>`,
};

/** Recomputes everything and redraws the dashboard page. Call after any data change. */
export function renderDashboard() {
  const data = getData();

  renderWelcomeBanner(data);
  renderStatCards(data);
  renderQuickLinks();
  renderUpcomingQuizzes(data);
  renderActivityFeed(data);
}

/** Computes the CGPA across every semester, using live stats for the current one. */
function computeOverallCGPA(data) {
  const semesterStats = data.semesters.map((sem) => getEffectiveSemesterStats(sem.id));
  return calculateCGPA(semesterStats);
}

/** Shows either the uploaded photo or the student's initials in an avatar element. */
function paintAvatar(element, profile) {
  if (profile.avatarDataUrl) {
    element.innerHTML = `<img src="${profile.avatarDataUrl}" alt="${profile.name}" />`;
  } else {
    const initials = profile.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
    element.textContent = initials;
  }
}

function renderWelcomeBanner(data) {
  const currentSemester = getCurrentSemester();
  const cgpa = computeOverallCGPA(data);

  document.getElementById("welcome-name").textContent = data.profile.name;
  document.getElementById("welcome-meta").textContent =
    `${data.profile.program} • Semester ${currentSemester.number}`;
  document.getElementById("welcome-cgpa").textContent = cgpa.toFixed(2);

  // Sidebar + topbar student chips (kept in sync here since dashboard loads first).
  document.getElementById("sidebar-name").textContent = data.profile.name;
  document.getElementById("sidebar-roll").textContent = data.profile.rollNumber;
  paintAvatar(document.getElementById("sidebar-avatar"), data.profile);
  paintAvatar(document.getElementById("topbar-avatar"), data.profile);
}

function renderStatCards(data) {
  const cgpa = computeOverallCGPA(data);
  const completedCount = data.assignments.filter((a) => a.status === "Completed").length;
  const pendingCount = data.assignments.filter((a) => a.status === "Pending").length;
  const upcomingQuizCount = data.quizzes.filter((q) => q.marks === null).length;

  document.getElementById("stat-cgpa").textContent = cgpa.toFixed(2);
  document.getElementById("stat-completed").textContent = completedCount;
  document.getElementById("stat-pending").textContent = pendingCount;
  document.getElementById("stat-quizzes").textContent = upcomingQuizCount;
}

function renderQuickLinks() {
  const links = [
    { page: "grades", label: "View Grades", icon: ICONS.grades },
    { page: "cgpa", label: "Check CGPA", icon: ICONS.cgpa },
    { page: "assignments", label: "Manage Assignments", icon: ICONS.assignments },
    { page: "quizzes", label: "Manage Quizzes", icon: ICONS.quizzes },
    { page: "settings", label: "Edit Profile & Settings", icon: ICONS.settings },
  ];

  const grid = document.getElementById("quicklink-grid");
  grid.innerHTML = links
    .map((link) => `
      <button class="quicklink-card" data-navigate="${link.page}">
        ${link.icon}
        <span>${link.label}</span>
      </button>
    `)
    .join("");

  // Each quick link button switches the active page using the same
  // navigation function the sidebar uses (wired up centrally in app.js).
  grid.querySelectorAll("[data-navigate]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelector(`.nav-link[data-page="${button.dataset.navigate}"]`).click();
    });
  });
}

function renderUpcomingQuizzes(data) {
  const container = document.getElementById("dashboard-upcoming-quizzes");
  const upcoming = data.quizzes
    .filter((q) => q.marks === null)
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 5);

  if (upcoming.length === 0) {
    container.innerHTML = `<p class="empty-note">No upcoming quizzes right now — enjoy the breather!</p>`;
    return;
  }

  container.innerHTML = upcoming
    .map((quiz) => {
      const subject = data.subjects.find((s) => s.id === quiz.subjectId);
      const days = daysUntil(quiz.date);
      const dueLabel = days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
      return `
        <div class="list-row">
          <div>
            <p class="list-row__title">${quiz.name}</p>
            <p class="list-row__meta">${subject ? subject.name : "Unknown subject"} • ${formatDate(quiz.date)}</p>
          </div>
          <span class="badge badge--info">${dueLabel}</span>
        </div>
      `;
    })
    .join("");
}

function renderActivityFeed(data) {
  const list = document.getElementById("activity-feed");

  if (data.activities.length === 0) {
    list.innerHTML = `<p class="empty-note">No recent activity yet.</p>`;
    return;
  }

  list.innerHTML = data.activities
    .slice(0, 8)
    .map((activity) => `
      <li>
        ${activity.message}
        <span class="activity-time">${timeAgo(activity.timestamp)}</span>
      </li>
    `)
    .join("");
}
