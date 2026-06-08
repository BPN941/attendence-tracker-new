// Dynamically detect backend URL based on execution environment
const BACKEND_URL =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1"
    ? "http://localhost:3000"
    : "https://attendance-tracker-2yxg.onrender.com";

console.log(`📡 Connecting to backend at: ${BACKEND_URL}`);

const form = document.getElementById("subject-form");
const subjectNameInput = document.getElementById("subject-name");
const subjectsList = document.getElementById("subjects-ul");

// Set default date input value to today
const dateInput = document.getElementById("attendance-date");
if (dateInput) {
  dateInput.valueAsDate = new Date();
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = subjectNameInput.value.trim();
  if (!name) return;

  const submitButton = form.querySelector("button[type='submit']");
  const originalText = submitButton.innerHTML;
  submitButton.disabled = true;
  submitButton.innerHTML = `<i data-lucide="loader-2" class="spinner-btn"></i> Adding...`;
  if (window.lucide) lucide.createIcons();

  fetch(`${BACKEND_URL}/api/subjects`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  })
    .then((res) => {
      if (!res.ok) {
        return res.json().then(err => {
          throw new Error(err.error || "Failed to add subject");
        });
      }
      subjectNameInput.value = "";
      fetchSubjects();
      populateSubjectsForAttendance();
    })
    .catch((err) => {
      console.error("Error adding subject:", err);
      alert(err.message || "Error adding subject. It might already exist.");
    })
    .finally(() => {
      submitButton.disabled = false;
      submitButton.innerHTML = originalText;
      if (window.lucide) lucide.createIcons();
    });
});

document.addEventListener("DOMContentLoaded", () => {
  fetchSubjects();
  populateSubjectsForAttendance();
  if (window.lucide) lucide.createIcons();
});

function fetchSubjects() {
  subjectsList.innerHTML = `
    <div class="loading-state">
      <div class="spinner"></div>
      <p>Loading subjects...</p>
    </div>
  `;

  fetch(`${BACKEND_URL}/api/subjects`)
    .then((res) => {
      if (!res.ok) throw new Error("Failed to fetch subjects");
      return res.json();
    })
    .then((subjects) => {
      console.log("Fetched subjects:", subjects);
      subjectsList.innerHTML = "";
      
      if (subjects.length === 0) {
        subjectsList.innerHTML = `
          <div class="empty-state">
            <i data-lucide="inbox" class="empty-icon"></i>
            <p>No subjects added yet. Start by adding a subject above!</p>
          </div>
        `;
        if (window.lucide) lucide.createIcons();
        return;
      }

      subjects.forEach((sub) => {
        if (!sub._id) {
          console.error("Invalid subject:", sub);
          return;
        }

        // Create subject card container
        const li = document.createElement("li");
        li.className = "subject-card";

        // Card Header
        const headerDiv = document.createElement("div");
        headerDiv.className = "card-header";
        
        const title = document.createElement("h4");
        title.textContent = sub.name;
        
        const percentageSpan = document.createElement("span");
        percentageSpan.id = `percentage-${sub._id}`;
        percentageSpan.className = "percentage-badge loading-text";
        percentageSpan.textContent = "Attendance: --%";

        headerDiv.appendChild(title);
        headerDiv.appendChild(percentageSpan);
        li.appendChild(headerDiv);

        // Progress bar container
        const progressContainer = document.createElement("div");
        progressContainer.className = "progress-bar-container";
        
        const progressBar = document.createElement("div");
        progressBar.id = `progress-${sub._id}`;
        progressBar.className = "progress-bar";
        progressBar.style.width = "0%";
        
        progressContainer.appendChild(progressBar);
        li.appendChild(progressContainer);

        // Summary Statistics Section
        const summaryDiv = document.createElement("div");
        summaryDiv.id = `summary-${sub._id}`;
        summaryDiv.className = "card-summary loading-text";
        summaryDiv.textContent = "Loading statistics...";
        li.appendChild(summaryDiv);

        subjectsList.appendChild(li);

        // Fetch attendance percentage
        fetch(`${BACKEND_URL}/api/attendance-percentage/${sub._id}`)
          .then((res) => {
            if (!res.ok) throw new Error("Failed to fetch attendance percentage");
            return res.json();
          })
          .then((data) => {
            const pct = data.attendance_percentage;
            percentageSpan.classList.remove("loading-text");
            
            // Set progress bar width and dynamic theme colors
            progressBar.style.width = `${pct}%`;
            if (pct >= 75) {
              percentageSpan.className = "percentage-badge pct-good";
              percentageSpan.innerHTML = `<i data-lucide="check-check" class="badge-icon"></i> ${pct}% Attendance`;
              progressBar.className = "progress-bar bar-good";
            } else if (pct >= 50) {
              percentageSpan.className = "percentage-badge pct-warning";
              percentageSpan.innerHTML = `<i data-lucide="alert-circle" class="badge-icon"></i> ${pct}% Attendance`;
              progressBar.className = "progress-bar bar-warning";
            } else {
              percentageSpan.className = "percentage-badge pct-danger";
              percentageSpan.innerHTML = `<i data-lucide="alert-triangle" class="badge-icon"></i> ${pct}% Attendance`;
              progressBar.className = "progress-bar bar-danger";
            }
            if (window.lucide) lucide.createIcons();
          })
          .catch((err) => {
            console.error("Error fetching percentage:", err);
            percentageSpan.textContent = "Attendance: Error";
          });

        // Fetch attendance summary
        fetch(`${BACKEND_URL}/api/attendance-summary/${sub._id}`)
          .then((res) => {
            if (!res.ok) throw new Error("Failed to fetch attendance summary");
            return res.json();
          })
          .then((data) => {
            summaryDiv.classList.remove("loading-text");
            summaryDiv.innerHTML = `
              <div class="stat-item">
                <span><i data-lucide="hash" class="stat-icon"></i> Total Classes</span>
                <strong>${data.total_days}</strong>
              </div>
              <div class="stat-item">
                <span><i data-lucide="check" class="stat-icon icon-success"></i> Attended</span>
                <strong>${data.present_days}</strong>
              </div>
              <div class="stat-item">
                <span><i data-lucide="x" class="stat-icon icon-danger"></i> Missed</span>
                <strong>${data.absent_days}</strong>
              </div>
            `;
            if (window.lucide) lucide.createIcons();
          })
          .catch((err) => {
            console.error("Error fetching summary:", err);
            summaryDiv.textContent = "Failed to load summary stats.";
          });
      });
    })
    .catch((err) => {
      console.error("Error fetching subjects:", err);
      subjectsList.innerHTML = `
        <div class="error-state">
          <i data-lucide="alert-octagon" class="error-icon"></i>
          <p>Failed to connect to server. Make sure the backend is running.</p>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
    });
}

const attendanceForm = document.getElementById("attendance-form");
const subjectSelect = document.getElementById("attendance-subject");
const statusSelect = document.getElementById("attendance-status");

attendanceForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const subject_id = subjectSelect.value;
  const date = dateInput.value;
  const status = statusSelect.value;

  if (!subject_id) {
    alert("Please select a subject");
    return;
  }

  const submitButton = attendanceForm.querySelector("button[type='submit']");
  const originalText = submitButton.innerHTML;
  submitButton.disabled = true;
  submitButton.innerHTML = `<i data-lucide="loader-2" class="spinner-btn"></i> Submitting...`;
  if (window.lucide) lucide.createIcons();

  fetch(`${BACKEND_URL}/api/attendance`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subject_id, date, status }),
  })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to mark attendance");
      fetchSubjects();
      // Keep subject selection but reset date input to today
      dateInput.valueAsDate = new Date();
    })
    .catch((err) => {
      console.error("Error marking attendance:", err);
      alert("Error marking attendance. Please try again.");
    })
    .finally(() => {
      submitButton.disabled = false;
      submitButton.innerHTML = originalText;
      if (window.lucide) lucide.createIcons();
    });
});

function populateSubjectsForAttendance() {
  fetch(`${BACKEND_URL}/api/subjects`)
    .then((res) => {
      if (!res.ok) throw new Error("Failed to fetch subjects");
      return res.json();
    })
    .then((subjects) => {
      // Save current selection if any
      const currentSelection = subjectSelect.value;
      
      subjectSelect.innerHTML = '<option value="">Select a subject...</option>';
      subjects.forEach((sub) => {
        const option = document.createElement("option");
        option.value = sub._id;
        option.textContent = sub.name;
        subjectSelect.appendChild(option);
      });
      
      // Restore selection if it still exists
      if (currentSelection) {
        subjectSelect.value = currentSelection;
      }
    })
    .catch((err) => console.error("Error populating subjects dropdown:", err));
}
