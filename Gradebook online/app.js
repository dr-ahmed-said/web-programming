const studentList = document.getElementById("studentList");
const studentForm = document.getElementById("studentForm");
const subjectSelect = document.getElementById("subject");
const statusText = document.getElementById("status");
const postMessage = document.getElementById("postMessage");
const addBtn = document.getElementById("addBtn");

const weatherBtn = document.getElementById("weatherBtn");
const cityInput = document.getElementById("city");
const weatherResult = document.getElementById("weatherResult");

let students = [];

// Fetch JSON with a 5-second timeout
async function fetchJSON(url) {
    const response = await fetch(url, {
        signal: AbortSignal.timeout(5000)
    });

    if (!response.ok) {
        throw new Error("Failed to load " + url);
    }

    return await response.json();
}

// Display students
function renderStudents() {
    studentList.innerHTML = "";

    students.forEach(function(student) {
        const li = document.createElement("li");

        li.textContent =
            student.name + " - " +
            student.subject + " - Grade: " +
            student.grade;

        studentList.appendChild(li);
    });
}

// Load students and subjects using Promise.all
async function loadData() {
    try {
        const [studentsData, subjectsData] = await Promise.all([
            fetchJSON("students.json"),
            fetchJSON("subjects.json")
        ]);

        if (!Array.isArray(studentsData)) {
            throw new Error("Students data is not valid");
        }

        students = studentsData;
        renderStudents();

        // The dropdown already contains the subjects in HTML.
        // This checks the subjects JSON file without depending on it.
        console.log("Subjects loaded:", subjectsData);

        statusText.textContent = "Students loaded successfully!";

    } catch (error) {
        console.error(error);
        statusText.textContent =
            "Could not load data. Please check your JSON files.";
    }
}

// Add a new student using POST
studentForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const newStudent = {
        name: document.getElementById("name").value.trim(),
        subject: subjectSelect.value,
        grade: Number(document.getElementById("grade").value)
    };

    if (!newStudent.name || !newStudent.subject) {
        postMessage.textContent = "Please complete all fields.";
        return;
    }

    addBtn.disabled = true;
    postMessage.textContent = "Adding student...";

    try {
        const response = await fetch(
            "https://jsonplaceholder.typicode.com/posts",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(newStudent)
            }
        );

        if (!response.ok) {
            throw new Error("POST request failed");
        }

        const result = await response.json();

        students.push({
            id: result.id,
            ...newStudent
        });

        renderStudents();
        studentForm.reset();

        postMessage.textContent = "Student added successfully!";

    } catch (error) {
        console.error(error);
        postMessage.textContent =
            "Error adding student. Please try again.";

    } finally {
        addBtn.disabled = false;
    }
});

// Example using Promise .then() and .catch()
function loadStudentsThen() {
    fetch("students.json")
        .then(function(response) {
            if (!response.ok) {
                throw new Error("Failed to load students");
            }

            return response.json();
        })
        .then(function(data) {
            console.log("Students using then:", data);
        })
        .catch(function(error) {
            console.error(error);
        });
}

// Example using Async/Await
async function loadStudentsAsync() {
    try {
        const response = await fetch("students.json");

        if (!response.ok) {
            throw new Error("Failed to load students");
        }

        const data = await response.json();

        console.log("Students using async/await:", data);

    } catch (error) {
        console.error(error);
    }
}

// Weather Forecast using Open-Meteo API
async function getWeather() {
    const city = cityInput.value.trim();

    if (!city) {
        weatherResult.textContent = "Please enter a city name.";
        return;
    }

    weatherResult.textContent = "Loading weather...";

    try {
        // Get city coordinates
        const geoResponse = await fetch(
            "https://geocoding-api.open-meteo.com/v1/search?name=" +
            encodeURIComponent(city) +
            "&count=1&language=en&format=json",
            { signal: AbortSignal.timeout(8000) }
        );

        if (!geoResponse.ok) {
            throw new Error("Could not find the city");
        }

        const geoData = await geoResponse.json();

        if (!geoData.results || geoData.results.length === 0) {
            throw new Error("City not found");
        }

        const location = geoData.results[0];

        // Get weather forecast
        const weatherResponse = await fetch(
            "https://api.open-meteo.com/v1/forecast?latitude=" +
            location.latitude +
            "&longitude=" +
            location.longitude +
            "&current=temperature_2m,wind_speed_10m",
            { signal: AbortSignal.timeout(8000) }
        );

        if (!weatherResponse.ok) {
            throw new Error("Could not get weather data");
        }

        const weatherData = await weatherResponse.json();
        const current = weatherData.current;

        weatherResult.textContent =
            "City: " + location.name +
            " | Temperature: " + current.temperature_2m +
            "°C | Wind Speed: " + current.wind_speed_10m + " km/h";

    } catch (error) {
        console.error(error);
        weatherResult.textContent =
            "Weather error: " + error.message;
    }
}

weatherBtn.addEventListener("click", getWeather);

// Start the application
loadData();