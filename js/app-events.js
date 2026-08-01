/* =========================================================================
   app-events.js
   -------------------------------------------------------------------------
   A tiny "event bus". When assignments.js or quizzes.js change data that
   affects OTHER pages too (e.g. editing a quiz mark changes the subject's
   grade and the CGPA), they call notifyDataChanged() instead of importing
   every other page module directly. app.js listens for this event once
   and refreshes every page that needs it. This keeps the page modules
   independent of each other (no circular imports).
   ========================================================================= */

const DATA_CHANGED_EVENT = "campusledger:datachanged";

/** Announces that some data changed and other pages may need to redraw. */
export function notifyDataChanged() {
  document.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT));
}

/** Registers a callback to run whenever notifyDataChanged() is called. */
export function onDataChanged(callback) {
  document.addEventListener(DATA_CHANGED_EVENT, callback);
}
