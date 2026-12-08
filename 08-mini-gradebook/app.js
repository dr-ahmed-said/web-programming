/**
 * Lecture 08 — Assignment: Mini Gradebook
 * ------------------------------------------------------------------
 * 1. State is an array of student objects { name, grade, subject }.
 * 2. The form adds a student with submit + preventDefault(), then re-renders.
 * 3. render() builds the list with createElement + textContent (no innerHTML).
 * 4. Average uses reduce; the passing count uses filter (grade >= 60).
 * 5. Every row has a Delete button that removes the student and re-renders.
 * 6. Bonus: filter buttons per subject, built from the data.
 * 7. Bonus: localStorage persistence through JSON.stringify / JSON.parse.
 * 8. Bonus: sort by grade with toSorted((a, b) => b.grade - a.grade).
 * ------------------------------------------------------------------
 * The array is the truth; the page is only a picture of it.
 */

"use strict";

const STORAGE_KEY = "cet214.gradebook.08";
const PASSING_GRADE = 60;

const DEFAULT_STUDENTS = [
  { name: "Sara", grade: 88, subject: "Math" },
  { name: "Ali", grade: 45, subject: "Web" },
  { name: "Omar", grade: 73, subject: "Physics" },
  { name: "Mona", grade: 95, subject: "Web" },
];

/* ---------- Element references ---------- */

const form = document.querySelector("#student-form");
const nameInput = document.querySelector("#name");
const gradeInput = document.querySelector("#grade");
const subjectInput = document.querySelector("#subject");
const formMessage = document.querySelector("#form-message");
const subjectOptions = document.querySelector("#subject-options");

const statCount = document.querySelector("#stat-count");
const statAverage = document.querySelector("#stat-average");
const statPassing = document.querySelector("#stat-passing");

const list = document.querySelector("#list");
const listSummary = document.querySelector("#list-summary");
const emptyState = document.querySelector("#empty");
const filters = document.querySelector("#filters");
const sortButton = document.querySelector("#sort-button");

/* ---------- State ---------- */

let students = readStudents();
let activeSubject = "All";
let sortByGrade = false;

/* ---------- Persistence (bonus 7) ---------- */

function readStudents() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) {
      return DEFAULT_STUDENTS.map((student) => ({ ...student }));
    }

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) {
      return DEFAULT_STUDENTS.map((student) => ({ ...student }));
    }

    return parsed.map(sanitizeStudent).filter(Boolean);
  } catch (error) {
    console.warn("Could not read localStorage; starting from the sample data.", error);
    return DEFAULT_STUDENTS.map((student) => ({ ...student }));
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
  } catch (error) {
    console.warn("Could not save to localStorage.", error);
  }
}

function sanitizeStudent(value) {
  if (!value || typeof value !== "object") {
    return null;
  }

  const name = typeof value.name === "string" ? value.name.trim() : "";
  const subject = typeof value.subject === "string" ? value.subject.trim() : "";
  const grade = Number(value.grade);

  if (!name || !subject || !Number.isFinite(grade) || grade < 0 || grade > 100) {
    return null;
  }

  return { name, grade: Math.round(grade), subject };
}

/* ---------- Rendering ---------- */

function render() {
  const subjects = allSubjects();
  if (activeSubject !== "All" && !subjects.includes(activeSubject)) {
    activeSubject = "All";
  }

  renderStats();
  renderFilters(subjects);
  renderSubjectOptions(subjects);
  renderList();
}

function renderStats() {
  const count = students.length;
  const total = students.reduce((sum, student) => sum + student.grade, 0);
  const average = count === 0 ? 0 : total / count;
  const passing = students.filter(
    (student) => student.grade >= PASSING_GRADE
  ).length;

  statCount.textContent = String(count);
  statAverage.textContent = average.toFixed(1);
  statPassing.textContent = count === 0 ? "0" : `${passing} / ${count}`;
}

function renderFilters(subjects) {
  const names = ["All", ...subjects];

  filters.replaceChildren(
    ...names.map((subject) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chip";
      button.dataset.subject = subject;
      button.textContent = subject;
      button.setAttribute("aria-pressed", String(subject === activeSubject));
      return button;
    })
  );
}

function renderSubjectOptions(subjects) {
  subjectOptions.replaceChildren(
    ...subjects.map((subject) => {
      const option = document.createElement("option");
      option.value = subject;
      return option;
    })
  );
}

function renderList() {
  const filtered =
    activeSubject === "All"
      ? students
      : students.filter((student) => student.subject === activeSubject);

  // Bonus 8: toSorted returns a new sorted array and leaves `students` untouched.
  const visible = sortByGrade
    ? filtered.toSorted((a, b) => b.grade - a.grade)
    : filtered;

  list.replaceChildren(...visible.map(createStudentRow));

  listSummary.textContent =
    students.length === 0
      ? "No students yet."
      : `${visible.length} of ${students.length} shown` +
        (activeSubject === "All" ? "" : ` · ${activeSubject}`);

  sortButton.setAttribute("aria-pressed", String(sortByGrade));
  sortButton.textContent = sortByGrade ? "Sorted by grade ↓" : "Sort by grade ↓";

  if (visible.length === 0) {
    emptyState.hidden = false;
    emptyState.textContent =
      students.length === 0
        ? "Add your first student with the form above."
        : activeSubject === "All"
          ? "No students to show."
          : `No students in ${activeSubject} yet.`;
  } else {
    emptyState.hidden = true;
    emptyState.textContent = "";
  }
}

function createStudentRow(student) {
  const row = document.createElement("li");
  row.className = `student ${
    student.grade >= PASSING_GRADE ? "is-passing" : "is-failing"
  }`;

  const main = document.createElement("div");
  main.className = "student-main";

  const name = document.createElement("span");
  name.className = "student-name";
  name.textContent = student.name;

  const subject = document.createElement("span");
  subject.className = "student-subject";
  subject.textContent = student.subject;

  main.append(name, subject);

  const grade = document.createElement("span");
  grade.className = "student-grade";

  const gradeValue = document.createElement("span");
  gradeValue.className = "grade-value";
  gradeValue.textContent = String(student.grade);

  const gradeState = document.createElement("span");
  gradeState.className = "grade-state";
  gradeState.textContent = student.grade >= PASSING_GRADE ? "Pass" : "Fail";

  grade.append(gradeValue, gradeState);

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "btn btn-danger";
  deleteButton.dataset.action = "delete";
  deleteButton.dataset.index = String(students.indexOf(student));
  deleteButton.textContent = "Delete";
  deleteButton.setAttribute("aria-label", `Delete ${student.name}`);

  row.append(main, grade, deleteButton);
  return row;
}

function setMessage(message, type = "") {
  formMessage.className = type ? `message ${type}` : "message";
  formMessage.textContent = message;
}

function allSubjects() {
  return [...new Set(students.map((student) => student.subject))].sort((a, b) =>
    a.localeCompare(b)
  );
}

/* ---------- Events ---------- */

// 2. Add a student: submit + preventDefault() so the page never reloads.
form.addEventListener("submit", (event) => {
  event.preventDefault();

  const name = nameInput.value.trim();
  const subject = subjectInput.value.trim();
  const grade = Number(gradeInput.value);

  if (!name || !subject) {
    setMessage("Please fill in the name and the subject.", "error");
    return;
  }

  if (!Number.isFinite(grade) || grade < 0 || grade > 100) {
    setMessage("The grade must be a number between 0 and 100.", "error");
    return;
  }

  students.push({ name, grade: Math.round(grade), subject });
  persist();

  activeSubject = "All";
  form.reset();
  render();
  setMessage(`${name} was added to the gradebook.`, "success");
  nameInput.focus();
});

// 6. Bonus: filter by subject.
filters.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-subject]");
  if (!button) {
    return;
  }

  activeSubject = button.dataset.subject;
  render();
});

// 8. Bonus: toggle sorting by grade, highest first.
sortButton.addEventListener("click", () => {
  sortByGrade = !sortByGrade;
  render();
});

// 5. Delete a student (event delegation keeps listeners off every row).
list.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action='delete']");
  if (!button) {
    return;
  }

  const index = Number(button.dataset.index);
  if (!Number.isInteger(index) || index < 0 || index >= students.length) {
    return;
  }

  const [removed] = students.splice(index, 1);
  persist();
  render();
  setMessage(`${removed.name} was removed.`, "success");
});

/* ---------- Start ---------- */

render();
