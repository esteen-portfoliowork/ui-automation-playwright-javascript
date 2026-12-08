async function loadDashboard() {
    const status = document.getElementById("dashboard-status");
    const message = document.getElementById("dashboard-message");

    try {
        const response = await fetch("./data/dashboard.json", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Dashboard data could not be loaded.");
        }

        const data = await response.json();

        const availability = data.availability || {};
        const metrics = data.metrics || {};

        status.textContent = availability.dashboard
            ? "Available"
            : "Unavailable";

        if (!availability.dashboard) {
            message.textContent =
                "Dashboard data is not available yet.";
        } else {
            message.textContent =
                `Last generated: ${data.generatedAt || "Unknown"}`;
        }

        function displayValue(value, suffix = "") {
            if (typeof value !== "number" ||
                !Number.isFinite(value)) {
                return "N/A";
            }

            return `${value}${suffix}`;
        }

        document.getElementById("total-tests").textContent =
            displayValue(metrics.total);

        document.getElementById("passed-tests").textContent =
            displayValue(metrics.passed);

        document.getElementById("failed-tests").textContent =
            displayValue(metrics.failed);

        document.getElementById("flaky-tests").textContent =
            displayValue(metrics.flaky);

        document.getElementById("pass-rate").textContent =
            displayValue(metrics.passRate, "%");

        document.getElementById("quality-score").textContent =
            displayValue(metrics.qualityScore);

        document.getElementById("module-health").textContent =
            displayValue(metrics.moduleHealthScore);

        document.getElementById("test-stability").textContent =
            displayValue(metrics.testStabilityIndex);

        const allureMessage =
            document.getElementById("allure-message");

        const allureLink =
            document.getElementById("allure-link");

        if (
            availability.allure &&
            typeof data.allure?.latestReportUrl === "string" &&
            data.allure.latestReportUrl.length > 0
        ) {
            allureLink.href = data.allure.latestReportUrl;
            allureLink.hidden = false;
            allureMessage.textContent = "Latest Allure report is available.";
        } else {
            allureLink.hidden = true;
            allureMessage.textContent =
                "Allure report has not been published yet.";
        }

        const historyMessage =
            document.getElementById("history-message");

        if (
            availability.historicalTrend &&
            Array.isArray(data.history?.records) &&
            data.history.records.length > 0
        ) {
            historyMessage.textContent =
                `${data.history.records.length} scheduled execution records available.`;
        } else {
            historyMessage.textContent =
                "Historical trend data is not available yet.";
        }

    } catch (error) {
        status.textContent = "Unavailable";
        message.textContent = error.message;
    }
}

loadDashboard();