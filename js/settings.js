/* =========================================================================
   settings.js
   -------------------------------------------------------------------------
   Renders the Settings page: editing the student's profile (including an
   optional photo), configuring the grading scale, and the Import/Export/
   Reset data-management tools.
   ========================================================================= */

import {
  getData,
  updateProfile,
  setCurrentSemester,
  addGradeBand,
  updateGradeBand,
  deleteGradeBand,
  exportData,
  importData,
  resetToOriginalData,
} from "./data.js";
import { openModal } from "./modal.js";
import { showToast } from "./ui.js";
import { notifyDataChanged } from "./app-events.js";

const profileForm = document.getElementById("profile-form");
const avatarPreview = document.getElementById("profile-avatar-preview");
const avatarInput = document.getElementById("profile-avatar-input");
const currentSemesterSelect = document.getElementById("profile-current-semester");
const gradeScaleTable = document.getElementById("grade-scale-table");

/** Redraws the whole Settings page from the current data. */
export function renderSettings() {
  const data = getData();

  document.getElementById("profile-name").value = data.profile.name;
  document.getElementById("profile-roll").value = data.profile.rollNumber;
  document.getElementById("profile-program").value = data.profile.program;
  paintAvatarPreview(data.profile);

  const sortedSemesters = data.semesters.slice().sort((a, b) => a.number - b.number);
  currentSemesterSelect.innerHTML = sortedSemesters
    .map((sem) => `<option value="${sem.id}" ${sem.isCurrent ? "selected" : ""}>Semester ${sem.number}</option>`)
    .join("");

  renderGradeScaleTable(data);
}

function paintAvatarPreview(profile) {
  if (profile.avatarDataUrl) {
    avatarPreview.innerHTML = `<img src="${profile.avatarDataUrl}" alt="${profile.name}" />`;
  } else {
    const initials = profile.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
    avatarPreview.textContent = initials;
  }
}

function renderGradeScaleTable(data) {
  const headerRow = `
    <div class="record-row record-row--header">
      <span>Letter</span><span>Minimum %</span><span>Grade Point</span><span></span><span></span>
    </div>
  `;

  const sortedScale = data.gradeScale
    .map((band, index) => ({ ...band, index }))
    .sort((a, b) => b.min - a.min);

  const rows = sortedScale
    .map((band) => `
      <div class="record-row">
        <span class="record-row__title">${band.letter}</span>
        <span class="record-marks">${band.min}%+</span>
        <span class="record-marks">${band.point}</span>
        <span></span>
        <span class="record-row__actions">
          <button class="btn-icon-action" data-action="edit" data-index="${band.index}" aria-label="Edit">
            <svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="btn-icon-action" data-action="delete" data-index="${band.index}" aria-label="Delete">
            <svg viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
          </button>
        </span>
      </div>
    `)
    .join("");

  gradeScaleTable.innerHTML = headerRow + rows;

  gradeScaleTable.querySelectorAll('[data-action="edit"]').forEach((btn) => {
    btn.addEventListener("click", () => openGradeBandForm(Number(btn.dataset.index)));
  });
  gradeScaleTable.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener("click", () => {
      const confirmed = confirm("Delete this grade band?");
      if (!confirmed) return;
      deleteGradeBand(Number(btn.dataset.index));
      showToast("Grade band deleted");
      renderSettings();
      notifyDataChanged();
    });
  });
}

function openGradeBandForm(index) {
  const isEditing = index !== undefined;
  const band = isEditing ? getData().gradeScale[index] : null;

  openModal({
    title: isEditing ? "Edit Grade Band" : "Add Grade Band",
    fields: [
      { name: "letter", label: "Letter (e.g. A+, Pass)", type: "text", value: band?.letter ?? "" },
      { name: "min", label: "Minimum Percentage", type: "number", value: band?.min ?? 0, min: 0, max: 100 },
      { name: "point", label: "Grade Point", type: "number", value: band?.point ?? 0, min: 0, max: 10 },
    ],
    onSubmit: ({ letter, min, point }) => {
      if (isEditing) {
        updateGradeBand(index, { letter, min: Number(min), point: Number(point) });
        showToast("Grade band updated");
      } else {
        addGradeBand(letter, Number(min), Number(point));
        showToast("Grade band added");
      }
      renderSettings();
      notifyDataChanged();
    },
  });
}

/* ---------- Profile form ---------- */
profileForm.addEventListener("submit", (event) => {
  event.preventDefault();

  updateProfile({
    name: document.getElementById("profile-name").value.trim(),
    rollNumber: document.getElementById("profile-roll").value.trim(),
    program: document.getElementById("profile-program").value.trim(),
  });
  setCurrentSemester(currentSemesterSelect.value);

  showToast("Profile saved");
  notifyDataChanged();
});

/* ---------- Avatar upload / remove ---------- */
avatarInput.addEventListener("change", () => {
  const file = avatarInput.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    updateProfile({ avatarDataUrl: reader.result });
    paintAvatarPreview(getData().profile);
    showToast("Profile photo updated");
    notifyDataChanged();
  };
  reader.readAsDataURL(file);
});

document.getElementById("profile-avatar-remove-btn").addEventListener("click", () => {
  updateProfile({ avatarDataUrl: null });
  avatarInput.value = "";
  paintAvatarPreview(getData().profile);
  showToast("Profile photo removed");
  notifyDataChanged();
});

/* ---------- Grade scale "add" button ---------- */
document.getElementById("grade-scale-add-btn").addEventListener("click", () => openGradeBandForm(undefined));

/* ---------- Export ---------- */
document.getElementById("export-data-btn").addEventListener("click", () => {
  const json = JSON.stringify(exportData(), null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = "campus-ledger-backup.json";
  link.click();

  URL.revokeObjectURL(url);
  showToast("Data exported");
});

/* ---------- Import ---------- */
document.getElementById("import-data-input").addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const result = importData(parsed);
      if (!result.success) {
        showToast(result.message);
        return;
      }
      showToast("Data imported successfully");
      renderSettings();
      notifyDataChanged();
    } catch (error) {
      showToast("Couldn't read that file — is it valid JSON?");
    } finally {
      event.target.value = ""; // allow re-selecting the same file later
    }
  };
  reader.readAsText(file);
});

/* ---------- Reset ---------- */
document.getElementById("reset-data-btn").addEventListener("click", () => {
  const confirmed = confirm("Reset all data back to the original demo data? This cannot be undone.");
  if (!confirmed) return;

  resetToOriginalData();
  showToast("Data reset to original");
  renderSettings();
  notifyDataChanged();
});
