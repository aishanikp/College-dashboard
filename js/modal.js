/* =========================================================================
   modal.js
   -------------------------------------------------------------------------
   A single reusable popup (modal) form. Both assignments.js and quizzes.js
   call openModal() with a list of fields they need, so we don't have to
   write the same "open a popup / build a form / close a popup" code twice.
   ========================================================================= */

const overlay = document.getElementById("modal-overlay");
const titleEl = document.getElementById("modal-title");
const formEl = document.getElementById("modal-form");
const closeBtn = document.getElementById("modal-close-btn");

/**
 * Opens the modal with a custom form.
 *
 * @param {object} options
 * @param {string} options.title - heading shown at the top of the modal
 * @param {Array}  options.fields - field definitions, e.g.
 *        { name: "title", label: "Title", type: "text", value: "" }
 * @param {Function} options.onSubmit - called with an object of
 *        { fieldName: value } when the user submits the form
 */
export function openModal({ title, fields, onSubmit }) {
  titleEl.textContent = title;
  formEl.innerHTML = "";

  // Build each form field from its definition.
  fields.forEach((field) => {
    const wrapper = document.createElement("div");
    wrapper.className = field.type === "checkbox" ? "form-field form-field--checkbox" : "form-field";

    // Checkboxes read more naturally with the input BEFORE the label.
    if (field.type === "checkbox") {
      const input = document.createElement("input");
      input.type = "checkbox";
      input.id = `field-${field.name}`;
      input.name = field.name;
      input.checked = Boolean(field.value);

      const label = document.createElement("label");
      label.textContent = field.label;
      label.setAttribute("for", `field-${field.name}`);

      wrapper.appendChild(input);
      wrapper.appendChild(label);
      formEl.appendChild(wrapper);
      return;
    }

    const label = document.createElement("label");
    label.textContent = field.label;
    label.setAttribute("for", `field-${field.name}`);
    wrapper.appendChild(label);

    let input;
    if (field.type === "select") {
      input = document.createElement("select");
      field.options.forEach((optionDef) => {
        // Options can be a plain string ("Pending") where the value and
        // label are the same, or an object like { value, label } when
        // they need to differ (e.g. a semester's id vs. "Semester 5").
        const optionValue = typeof optionDef === "object" ? optionDef.value : optionDef;
        const optionLabel = typeof optionDef === "object" ? optionDef.label : optionDef;

        const option = document.createElement("option");
        option.value = optionValue;
        option.textContent = optionLabel;
        if (optionValue === field.value) option.selected = true;
        input.appendChild(option);
      });
    } else {
      input = document.createElement("input");
      input.type = field.type || "text";
      if (field.value !== undefined && field.value !== null) input.value = field.value;
      if (field.min !== undefined) input.min = field.min;
      if (field.max !== undefined) input.max = field.max;
    }

    input.id = `field-${field.name}`;
    input.name = field.name;
    input.required = field.required !== false;
    wrapper.appendChild(input);
    formEl.appendChild(wrapper);
  });

  // Action buttons (Cancel / Save).
  const actions = document.createElement("div");
  actions.className = "modal__actions";
  actions.innerHTML = `
    <button type="button" class="btn-secondary" id="modal-cancel-btn">Cancel</button>
    <button type="submit" class="btn-primary">Save</button>
  `;
  formEl.appendChild(actions);

  overlay.classList.remove("hidden");
  formEl.querySelector("input, select")?.focus();

  // Wire up closing behaviors for this specific opening of the modal.
  const handleCancel = () => closeModal();
  const handleSubmit = (event) => {
    event.preventDefault();

    // Read every field back out by id so unchecked checkboxes (which
    // FormData simply omits) are correctly captured as `false`.
    const values = {};
    fields.forEach((field) => {
      const input = document.getElementById(`field-${field.name}`);
      values[field.name] = field.type === "checkbox" ? input.checked : input.value;
    });

    closeModal();
    onSubmit(values);
  };

  document.getElementById("modal-cancel-btn").addEventListener("click", handleCancel);
  formEl.addEventListener("submit", handleSubmit, { once: true });
}

/** Hides the modal and clears its form. */
export function closeModal() {
  overlay.classList.add("hidden");
  formEl.innerHTML = "";
}

// Clicking the "x" button or the dark backdrop also closes the modal.
closeBtn.addEventListener("click", closeModal);
overlay.addEventListener("click", (event) => {
  if (event.target === overlay) closeModal();
});
