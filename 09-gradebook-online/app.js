/**
 * Lecture 09 — Assignment: Gradebook Online
 * ------------------------------------------------------------------
 * 1. Students live in students.json and are loaded with fetch + async/await.
 * 2. A loading message and a friendly error are shown; res.ok is checked.
 * 3. Both data requests use AbortSignal.timeout(5000).
 * 4. Adding a student POSTs JSON to JSONPlaceholder and shows the returned id;
 *    the submit button is disabled while the request is in flight.
 * 5. students.json and subjects.json are loaded in parallel with Promise.all.
 * 6. Bonus: loadGradebook() uses async/await, loadGradebookWithThen() uses
 *    a .then() chain — both are wired to buttons.
 * 7. Bonus: a weather card makes two dependent requests (geocoding → forecast)
 *    to the free Open-Meteo API.
 * ------------------------------------------------------------------
 * render() and the rest of the DOM code are unchanged from Lecture 08.
 * Only where the array comes from has changed.
 */

"use strict";

const DATA_TIMEOUT_MS = 5000;
const POST_TIMEOUT_MS = 10000;
const WEATHER_TIMEOUT_MS = 10000;
const PASSING_GRADE = 60;

const POST_URL = "https://jsonplaceholder.typicode.com/posts";
const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

/* ---------- Element references ---------- */

const statusEl = document.querySelector("#status");

const form = document.querySelector("#student-form");
const nameInput = document.querySelector("#name");
const gradeInput = document.querySelector("#grade");
const subjectInput = document.querySelector("#subject");
const submitButton = document.querySelector("#submit-button");
const formMessage = document.querySelector("#form-message");
const subjectOptions = document.querySelector("#subject-options");

const statCount = document.querySelector("#stat-count");
const statAverage = document.querySelector("#stat-average");
const statPassing = document.querySelector("#stat-passing");
const statSubjects = document.querySelector("#stat-subjects");

const list = document.querySelector("#list");
const listSummary = document.querySelector("#list-summary");
const emptyState = document.querySelector("#empty");
const filters = document.querySelector("#filters");
const sortButton = document.querySelector("#sort-button");

const loadAsyncButton = document.querySelector("#load-async");
const loadThenButton = document.querySelector("#load-then");

const weatherForm = document.querySelector("#weather-form");
const cityInput = document.querySelector("#city");
const weatherButton = document.querySelector("#weather-button");
const weatherResult = document.querySelector("#weather-result");

/* ---------- State ---------- */

let students = [];
let subjects = [];
let activeSubject = "All";
let sortByGrade = false;
let statusTimer = 0;

/* ---------- Async loading (requirements 1–3, 5, bonus 6) ---------- */

async function loadGradebook() {
  setStatus("Loading students and subjects…", "loading");
  setLoading(true);

  try {
    // 5. Start both requests together and wait for both with Promise.all.
    const [studentsResponse, subjectsResponse] = await Promise.all([
      fetch("students.json", { signal: AbortSignal.timeout(DATA_TIMEOUT_MS) }),
      fetch("subjects.json", { signal: AbortSignal.timeout(DATA_TIMEOUT_MS) }),
    ]);

    // 2. fetch only rejects when there is no response at all; a 404 is still
    //    a response, so res.ok must be checked by hand.
    if (!studentsResponse.ok) {
      throw new Error(`students.json returned HTTP ${studentsResponse.status}.`);
    }
    if (!subjectsResponse.ok) {
      throw new Error(`subjects.json returned HTTP ${subjectsResponse.status}.`);
    }

    const [studentData, subjectData] = await Promise.all([
      studentsResponse.json(),
      subjectsResponse.json(),
    ]);

    applyGradebook(studentData, subjectData);
    setStatus(
      `Loaded ${students.length} students and ${subjects.length} subjects from the server.`,
      "success"
    );
  } catch (error) {
    students = [];
    subjects = [];
    activeSubject = "All";
    render();
    setStatus(describeLoadError(error), "error");
  } finally {
    setLoading(false);
  }
}

// Bonus 6: the same load, written as a .then() chain instead of async/await.
function loadGradebookWithThen() {
  setStatus("Loading students and subjects with .then()…", "loading");
  setLoading(true);

  Promise.all([
    fetch("students.json", { signal: AbortSignal.timeout(DATA_TIMEOUT_MS) }),
    fetch("subjects.json", { signal: AbortSignal.timeout(DATA_TIMEOUT_MS) }),
  ])
    .then(([studentsResponse, subjectsResponse]) => {
      if (!studentsResponse.ok) {
        throw new Error(`students.json returned HTTP ${studentsResponse.status}.`);
      }
      if (!subjectsResponse.ok) {
        throw new Error(`subjects.json returned HTTP ${subjectsResponse.status}.`);
      }
      return Promise.all([studentsResponse.json(), subjectsResponse.json()]);
    })
    .then(([studentData, subjectData]) => {
      applyGradebook(studentData, subjectData);
      setStatus(`Loaded ${students.length} students with .then().`, "success");
    })
    .catch((error) => {
      students = [];
      subjects = [];
      activeSubject = "All";
      render();
      setStatus(describeLoadError(error), "error");
    })
    .finally(() => {
      setLoading(false);
    });
}

function applyGradebook(studentData, subjectData) {
  students = Array.isArray(studentData)
    ? studentData.map(sanitizeStudent).filter(Boolean)
    : [];

  const loadedSubjects = Array.isArray(subjectData)
    ? subjectData
        .filter((subject) => typeof subject === "string" && subject.trim())
        .map((subject) => subject.trim())
    : [];

  subjects = [...new Set([...loadedSubjects, ...students.map((student) => student.subject)])].sort(
    (a, b) => a.localeCompare(b)
  );

  if (activeSubject !== "All" && !subjects.includes(activeSubject)) {
    activeSubject = "All";
  }

  render();
}

function describeLoadError(error) {
  if (error && (error.name === "TimeoutError" || error.name === "AbortError")) {
    return "The server took longer than 5 seconds to answer. Check that Live Server is running, then try again.";
  }

  if (error instanceof TypeError) {
    return "Could not reach the server. Open this folder with Live Server — fetch cannot read local files from file://.";
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong while loading the gradebook.";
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

/* ---------- Status helpers ---------- */

function setStatus(message, type = "info") {
  window.clearTimeout(statusTimer);

  statusEl.hidden = false;
  statusEl.className = `status ${type}`;
  statusEl.replaceChildren();

  if (type === "loading") {
    const spinner = document.createElement("span");
    spinner.className = "spinner";
    spinner.setAttribute("aria-hidden", "true");
    statusEl.append(spinner);
  }

  const text = document.createElement("span");
  text.textContent = message;
  statusEl.append(text);

  if (type === "success") {
    statusTimer = window.setTimeout(() => {
      statusEl.hidden = true;
    }, 6000);
  }
}

function setFormMessage(message, type = "") {
  formMessage.className = type ? `message ${type}` : "message";
  formMessage.textContent = message;
}

function hideStatus() {
  window.clearTimeout(statusTimer);
  statusEl.hidden = true;
}

function setLoading(isLoading) {
  loadAsyncButton.disabled = isLoading;
  loadThenButton.disabled = isLoading;
  list.setAttribute("aria-busy", String(isLoading));
}

/* ---------- Rendering (unchanged from Lecture 08) ---------- */

function render() {
  renderStats();
  renderFilters();
  renderSubjectOptions();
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
  statSubjects.textContent = String(subjects.length);
}

function renderFilters() {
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

function renderSubjectOptions() {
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

  // Bonus: toSorted returns a sorted copy; the state array stays untouched.
  const visible = sortByGrade
    ? filtered.toSorted((a, b) => b.grade - a.grade)
    : filtered;

  list.replaceChildren(...visible.map(createStudentRow));

  listSummary.textContent =
    students.length === 0
      ? "No students loaded yet."
      : `${visible.length} of ${students.length} shown` +
        (activeSubject === "All" ? "" : ` · ${activeSubject}`);

  sortButton.setAttribute("aria-pressed", String(sortByGrade));
  sortButton.textContent = sortByGrade ? "Sorted by grade ↓" : "Sort by grade ↓";

  if (visible.length === 0) {
    emptyState.hidden = false;
    emptyState.textContent =
      students.length === 0
        ? "No students are loaded. Use one of the reload buttons above."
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

/* ---------- Add a student with POST (requirement 4) ---------- */

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (submitButton.disabled) {
    return;
  }

  const name = nameInput.value.trim();
  const subject = subjectInput.value.trim();
  const grade = Number(gradeInput.value);

  if (!name || !subject) {
    setFormMessage("Please fill in the name and the subject.", "error");
    return;
  }

  if (!Number.isFinite(grade) || grade < 0 || grade > 100) {
    setFormMessage("The grade must be a number between 0 and 100.", "error");
    return;
  }

  const student = { name, grade: Math.round(grade), subject };

  submitButton.disabled = true;
  submitButton.textContent = "Sending…";
  setFormMessage(`Saving ${name} to the server…`, "loading");

  try {
    const response = await fetch(POST_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(student),
      signal: AbortSignal.timeout(POST_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`The server answered HTTP ${response.status}.`);
    }

    const saved = await response.json();

    // JSONPlaceholder pretends to save; it returns id 101 and forgets the post.
    // Add the student locally so the page shows the result of the round trip.
    students.push(student);
    if (!subjects.includes(subject)) {
      subjects.push(subject);
      subjects.sort((a, b) => a.localeCompare(b));
    }
    activeSubject = "All";

    form.reset();
    render();
    hideStatus();
    setFormMessage(
      `${name} was posted successfully — the API returned id ${saved.id}. ` +
        "This demo API does not store it, so reloading brings back students.json.",
      "success"
    );
    nameInput.focus();
  } catch (error) {
    setFormMessage(describeSaveError(error), "error");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Add student";
  }
});

function describeSaveError(error) {
  if (error && (error.name === "TimeoutError" || error.name === "AbortError")) {
    return "Saving took longer than 10 seconds. Check your connection and try again.";
  }

  if (error instanceof TypeError) {
    return "Could not reach JSONPlaceholder. Check your internet connection and try again.";
  }

  return error instanceof Error
    ? `${error.message} The student was not added.`
    : "The student could not be saved.";
}

/* ---------- Filters, sorting and deleting ---------- */

filters.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-subject]");
  if (!button) {
    return;
  }

  activeSubject = button.dataset.subject;
  render();
});

sortButton.addEventListener("click", () => {
  sortByGrade = !sortByGrade;
  render();
});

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
  render();
  setStatus(`${removed.name} was removed from this view.`, "success");
});

/* ---------- Weather card (bonus 7) ---------- */

weatherForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (weatherButton.disabled) {
    return;
  }

  const city = cityInput.value.trim();
  if (!city) {
    return;
  }

  weatherButton.disabled = true;
  weatherButton.textContent = "Loading…";
  setWeatherMessage(`Looking up “${city}”…`);

  try {
    // Request 1: city name → coordinates.
    const geoResponse = await fetch(
      `${GEOCODING_URL}?name=${encodeURIComponent(city)}&count=1&language=en&format=json`,
      { signal: AbortSignal.timeout(WEATHER_TIMEOUT_MS) }
    );

    if (!geoResponse.ok) {
      throw new Error(`Geocoding returned HTTP ${geoResponse.status}.`);
    }

    const geoData = await geoResponse.json();
    const place = Array.isArray(geoData.results) ? geoData.results[0] : undefined;

    if (!place) {
      throw new Error(`No place named “${city}” was found. Try another spelling.`);
    }

    // Request 2 depends on the coordinates from request 1.
    const forecastResponse = await fetch(
      `${FORECAST_URL}?latitude=${place.latitude}&longitude=${place.longitude}` +
        "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto",
      { signal: AbortSignal.timeout(WEATHER_TIMEOUT_MS) }
    );

    if (!forecastResponse.ok) {
      throw new Error(`The forecast service returned HTTP ${forecastResponse.status}.`);
    }

    const forecastData = await forecastResponse.json();
    if (!forecastData.current) {
      throw new Error("The forecast service did not return current weather.");
    }

    renderWeatherCard(place, forecastData.current);
  } catch (error) {
    setWeatherError(describeWeatherError(error));
  } finally {
    weatherButton.disabled = false;
    weatherButton.textContent = "Get forecast";
  }
});

function describeWeatherError(error) {
  if (error && (error.name === "TimeoutError" || error.name === "AbortError")) {
    return "The weather service took too long to answer. Try again.";
  }

  if (error instanceof TypeError) {
    return "Could not reach the weather service. Check your internet connection.";
  }

  return error instanceof Error ? error.message : "The weather could not be loaded.";
}

function setWeatherMessage(text) {
  const hint = document.createElement("p");
  hint.className = "weather-hint";
  hint.textContent = text;
  weatherResult.replaceChildren(hint);
}

function setWeatherError(text) {
  const error = document.createElement("p");
  error.className = "weather-error";
  error.textContent = text;
  weatherResult.replaceChildren(error);
}

function renderWeatherCard(place, current) {
  const conditions = describeWeather(current.weather_code);
  const latitude = Number(place.latitude);
  const longitude = Number(place.longitude);

  const card = document.createElement("div");
  card.className = "weather-card";

  const top = document.createElement("div");
  top.className = "weather-top";

  const placeBlock = document.createElement("div");

  const placeName = document.createElement("p");
  placeName.className = "weather-place";
  placeName.textContent = [place.name, place.country].filter(Boolean).join(", ");

  const meta = document.createElement("p");
  meta.className = "weather-meta";
  const localTime = typeof current.time === "string" ? current.time.replace("T", " ") : "now";
  meta.textContent = `Local time ${localTime}`;

  placeBlock.append(placeName, meta);

  const temperature = document.createElement("p");
  temperature.className = "weather-temp";
  temperature.textContent = formatNumber(current.temperature_2m, "°C");

  top.append(placeBlock, temperature);

  const condition = document.createElement("p");
  condition.className = "weather-condition";

  const icon = document.createElement("span");
  icon.className = "weather-icon";
  icon.textContent = conditions.icon;
  icon.setAttribute("aria-hidden", "true");

  condition.append(icon, document.createTextNode(conditions.label));

  const details = document.createElement("dl");
  details.className = "weather-details";
  appendWeatherDetail(
    details,
    "Humidity",
    formatNumber(current.relative_humidity_2m, "%")
  );
  appendWeatherDetail(
    details,
    "Wind",
    formatNumber(current.wind_speed_10m, " km/h")
  );
  appendWeatherDetail(
    details,
    "Coordinates",
    Number.isFinite(latitude) && Number.isFinite(longitude)
      ? `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`
      : "—"
  );

  card.append(top, condition, details);
  weatherResult.replaceChildren(card);
}

function appendWeatherDetail(list, label, value) {
  const wrapper = document.createElement("div");
  const term = document.createElement("dt");
  term.textContent = label;
  const detail = document.createElement("dd");
  detail.textContent = value;
  wrapper.append(term, detail);
  list.append(wrapper);
}

function formatNumber(value, suffix = "") {
  const number = Number(value);
  return Number.isFinite(number) ? `${Math.round(number)}${suffix}` : "—";
}

function describeWeather(code) {
  if (code === 0) return { label: "Clear sky", icon: "☀️" };
  if (code === 1 || code === 2) return { label: "Partly cloudy", icon: "🌤️" };
  if (code === 3) return { label: "Overcast", icon: "☁️" };
  if (code === 45 || code === 48) return { label: "Fog", icon: "🌫️" };
  if (code >= 51 && code <= 57) return { label: "Drizzle", icon: "🌦️" };
  if (code >= 61 && code <= 67) return { label: "Rain", icon: "🌧️" };
  if (code >= 71 && code <= 77) return { label: "Snow", icon: "❄️" };
  if (code >= 80 && code <= 82) return { label: "Rain showers", icon: "🌦️" };
  if (code === 85 || code === 86) return { label: "Snow showers", icon: "🌨️" };
  if (code === 95) return { label: "Thunderstorm", icon: "⛈️" };
  if (code === 96 || code === 99) return { label: "Thunderstorm with hail", icon: "⛈️" };
  return { label: "Unknown conditions", icon: "🌡️" };
}

/* ---------- Start ---------- */

loadAsyncButton.addEventListener("click", loadGradebook);
loadThenButton.addEventListener("click", loadGradebookWithThen);

loadGradebook();
