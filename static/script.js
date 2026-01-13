document.getElementById("analyze-btn").addEventListener("click", function () {
    const resumeFiles = document.getElementById("resume-upload").files;
    const requirementsFile = document.getElementById("requirements-upload").files[0];

    if (resumeFiles.length === 0 || !requirementsFile) {
        alert("Please upload resumes and a job description.");
        return;
    }

    if (resumeFiles.length < 3 || resumeFiles.length > 5) {
        alert("Please upload between 3 and 5 resumes.");
        return;
    }

    const formData = new FormData();
    for (let i = 0; i < resumeFiles.length; i++) {
        formData.append("resumes", resumeFiles[i]);
    }
    formData.append("requirements", requirementsFile);

    document.getElementById("loading-spinner").style.display = "block";

    fetch("/analyze", {
        method: "POST",
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        document.getElementById("loading-spinner").style.display = "none";
        if (data.error) {
            alert(data.error);
            return;
        }
        displayResults(data.results, data.best_candidate);
    })
    .catch(err => {
        document.getElementById("loading-spinner").style.display = "none";
        console.error("Error:", err);
    });
});

let barChart, pieChart;

function displayResults(results, bestCandidate) {
    const tbody = document.querySelector("#results-table tbody");
    tbody.innerHTML = "";

    results.forEach((r, index) => {
        const row = document.createElement("tr");
        row.innerHTML = `
            <td>${r.resume_filename}${index === 0 ? " 🏆" : ""}</td>
            <td>${r.overall_match}%</td>
            <td>${r.matching_skills.join(", ")}</td>
            <td>${r.missing_skills.join(", ")}</td>
        `;
        // Add click event for pie chart
        row.addEventListener("click", () => updatePieChart(r));
        tbody.appendChild(row);
    });

    // Show results section
    document.getElementById("results").style.display = "block";

    // Update bar chart
    updateBarChart(results);
    // Initialize pie chart with best candidate
    if (bestCandidate) {
        updatePieChart(bestCandidate);
    }
}

function updateBarChart(results) {
    const ctx = document.getElementById("barChart").getContext("2d");
    if (barChart) barChart.destroy();
    barChart = new Chart(ctx, {
        type: "bar",
        data: {
            labels: results.map(r => r.resume_filename),
            datasets: [{
                label: "Match Score (%)",
                data: results.map(r => r.overall_match),
                backgroundColor: "#4b7bec"
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                tooltip: { enabled: true }
            },
            scales: {
                y: { beginAtZero: true, max: 100 }
            }
        }
    });
}

function updatePieChart(candidate) {
    const ctx = document.getElementById("pieChart").getContext("2d");
    if (pieChart) pieChart.destroy();
    pieChart = new Chart(ctx, {
        type: "pie",
        data: {
            labels: ["Matching Skills", "Missing Skills"],
            datasets: [{
                data: [candidate.matching_skills.length, candidate.missing_skills.length],
                backgroundColor: ["#20bf6b", "#eb3b5a"]
            }]
        },
        options: {
            responsive: true,
            plugins: {
                tooltip: { enabled: true },
                legend: { position: "bottom" },
                title: { display: true, text: candidate.resume_filename }
            }
        }
    });
}
