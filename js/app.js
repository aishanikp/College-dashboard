/* =========================================================================
   app.js
   -------------------------------------------------------------------------
   The entry point of the whole application (loaded by index.html via
   <script type="module" src="js/app.js">). It is responsible for:
     1. Loading/seeding data on startup.
     2. Rendering the initial page (Dashboard).
     3. Wiring up sidebar navigation between the five pages.
     4. Refreshing the right pages whenever data changes elsewhere.

   This is the only file that "knows about" every page module, which is
   what makes it the natural place for page-switching logic to live.
   ========================================================================= */

import { initializeData } from "./data.js";
import { renderDashboard } from "./dashboard.js";
import { renderGrades } from "./grades.js";
import { renderCGPA } from "./cgpa.js";
import { renderAssignments } from "./assignments.js";
import { renderQuizzes } from "./quizzes.js";
import { renderSettings } from "./settings.js";
import { onDataChanged } from "./app-events.js";

// Maps each sidebar page id to its topbar copy and its render function.
const PAGES = {
  dashboard: {
    title: "Dashboard",
    subtitle: "Here's what's happening with your academics.",
    render: renderDashboard,
  },
  grades: {
    title: "Grades",
    subtitle: "Browse your subject-wise marks and grades.",
    render: renderGrades,
  },
  cgpa: {
    title: "CGPA",
    subtitle: "Track your cumulative and semester-wise performance.",
    render: renderCGPA,
  },
  assignments: {
    title: "Assignments",
    subtitle: "Keep tabs on submissions, due dates and marks.",
    render: renderAssignments,
  },
  quizzes: {
    title: "Quizzes",
    subtitle: "Review upcoming and completed quizzes by subject.",
    render: renderQuizzes,
  },
  settings: {
    title: "Settings",
    subtitle: "Manage your profile, grading scale and academic data.",
    render: renderSettings,
  },
};

/** Switches the visible page and refreshes its content. */
function navigateTo(pageId) {
  const page = PAGES[pageId];
  if (!page) return;

  // Toggle which <section class="page"> is visible.
  document.querySelectorAll(".page").forEach((section) => {
    section.classList.toggle("active", section.id === `page-${pageId}`);
  });

  // Toggle which sidebar link looks active.
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.toggle("active", link.dataset.page === pageId);
  });

  // Update the topbar heading to match the page.
  document.getElementById("page-title").textContent = page.title;
  document.getElementById("page-subtitle").textContent = page.subtitle;

  page.render();

  // On mobile, close the sidebar after choosing a page.
  document.querySelector(".sidebar").classList.remove("open");

  window.scrollTo({ top: 0, behavior: "smooth" });
}

/** Sets up the click handlers for every sidebar navigation button. */
function setupSidebarNavigation() {
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", () => navigateTo(link.dataset.page));
  });
}

/** Shows today's date in the topbar, e.g. "Sat, 4 Jul 2026". */
function renderTopbarDate() {
  const today = new Date();
  document.getElementById("topbar-date").textContent = today.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Lets the hamburger button open/close the sidebar on small screens. */
function setupMobileMenu() {
  const menuBtn = document.getElementById("mobile-menu-btn");
  const sidebar = document.querySelector(".sidebar");

  menuBtn.addEventListener("click", () => sidebar.classList.toggle("open"));
}

/**
 * Whenever any page changes data that other pages might depend on
 * (e.g. adding/deleting a subject on Grades affects the subject grids on
 * Assignments and Quizzes; editing a quiz mark affects the Dashboard and
 * CGPA), that page calls notifyDataChanged(). We listen for it here once
 * and simply refresh every page — the dataset is small, so re-rendering
 * everything is cheap and keeps every number on screen trustworthy.
 */
function setupCrossPageRefresh() {
  onDataChanged(() => {
    renderDashboard();
    renderGrades();
    renderCGPA();
    renderAssignments();
    renderQuizzes();
  });
}

/** App startup sequence. */
function init() {
  initializeData();
  setupSidebarNavigation();
  setupMobileMenu();
  setupCrossPageRefresh();
  renderTopbarDate();
  navigateTo("dashboard"); // Dashboard is the default page shown on load.
}

// Run everything once the HTML has been parsed.
document.addEventListener("DOMContentLoaded", init);
