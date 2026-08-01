/* =========================================================================
   storage.js
   -------------------------------------------------------------------------
   This file is the ONLY place in the whole app that talks to
   window.localStorage directly. Every other file asks THIS module to
   load or save data. Keeping all storage code in one place makes the
   app easier to debug and change later (e.g. if we ever swap Local
   Storage for a real database, we would only need to edit this file).

   Local Storage can only save STRINGS, so we convert our JavaScript
   object to a string with JSON.stringify() before saving, and convert
   it back to an object with JSON.parse() after loading.
   ========================================================================= */

// The single key under which ALL app data is stored in Local Storage.
const STORAGE_KEY = "campusLedgerData";

/**
 * Reads the app data from Local Storage.
 * @returns {object|null} the saved data object, or null if nothing is saved yet.
 */
export function loadData() {
  const rawText = localStorage.getItem(STORAGE_KEY);

  if (!rawText) {
    return null; // nothing saved yet (e.g. first time the site is opened)
  }

  try {
    return JSON.parse(rawText);
  } catch (error) {
    console.error("Could not read saved data, it may be corrupted:", error);
    return null;
  }
}

/**
 * Saves the given app data object to Local Storage.
 * @param {object} data - the full app data object (profile, subjects, etc.)
 */
export function saveData(data) {
  const rawText = JSON.stringify(data);
  localStorage.setItem(STORAGE_KEY, rawText);
}

/**
 * Wipes all saved app data. Useful for a "reset demo data" feature.
 */
export function clearData() {
  localStorage.removeItem(STORAGE_KEY);
}
