/**
 * weather.js — Handles search form, API calls, and results rendering.
 * Loaded only on pages that include the weather search UI.
 */

(function () {
  "use strict";

  // ── DOM References ───────────────────────────────────────────
  const form          = document.getElementById("weather-form");
  const input         = document.getElementById("location-input");
  const hint          = document.getElementById("location-hint");
  const resultsSection = document.getElementById("results-section");
  const skeleton      = document.getElementById("results-skeleton");
  const content       = document.getElementById("results-content");
  const currentBody   = document.getElementById("current-body");
  const forecastList  = document.getElementById("forecast-list");
  const recoList      = document.getElementById("reco-list");

  if (!form) return;  // Guard: only run on pages with the search form.

  // ── Form Handling ────────────────────────────────────────────
  form.addEventListener("submit", function (event) {
    event.preventDefault();

    const query = input.value.trim();

    if (!query) {
      setInputError("Please enter a city or location.");
      return;
    }

    clearInputError();
    fetchWeatherData(query);
  });

  // ── Fetch Orchestration ──────────────────────────────────────
  async function fetchWeatherData(location) {
    showSkeleton();

    try {
      const [currentRes, forecastRes, recoRes] = await Promise.allSettled([
        apiFetch(`/weather/current?city=${encodeURIComponent(location)}`),
        apiFetch(`/weather/forecast?city=${encodeURIComponent(location)}`),
        apiFetch(`/weather/recommendation?city=${encodeURIComponent(location)}`),
      ]);

      renderCurrent(currentRes);
      renderForecast(forecastRes);
      renderRecommendations(recoRes);
      showContent();
    } catch (error) {
      showError("An unexpected error occurred. Please try again.");
    }
  }

  // ── Renderers ────────────────────────────────────────────────
  function renderCurrent(result) {
    if (result.status === "rejected" || !result.value) {
      currentBody.innerHTML = errorFragment("Could not load current conditions.");
      return;
    }
    // TODO: render WeatherCondition data once the API is implemented.
    currentBody.innerHTML = "<p>Current conditions will appear here.</p>";
  }

  function renderForecast(result) {
    if (result.status === "rejected" || !result.value) {
      forecastList.innerHTML = errorFragment("Could not load forecast.");
      return;
    }
    // TODO: render ForecastDay[] data once the API is implemented.
    forecastList.innerHTML = "<li>Forecast will appear here.</li>";
  }

  function renderRecommendations(result) {
    if (result.status === "rejected" || !result.value) {
      recoList.innerHTML = errorFragment("Could not load recommendations.");
      return;
    }
    // TODO: render Recommendation[] data once the API is implemented.
    recoList.innerHTML = "<li>AI recommendations will appear here.</li>";
  }

  // ── API Helper ───────────────────────────────────────────────
  async function apiFetch(url) {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return response.json();
  }

  // ── UI State Helpers ─────────────────────────────────────────
  function showSkeleton() {
    resultsSection.hidden = false;
    skeleton.hidden = false;
    skeleton.setAttribute("aria-busy", "true");
    content.hidden = true;
  }

  function showContent() {
    skeleton.hidden = true;
    skeleton.setAttribute("aria-busy", "false");
    content.hidden = false;

    // Smooth scroll to results on mobile
    if (window.innerWidth < 768) {
      resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function showError(message) {
    skeleton.hidden = true;
    content.hidden = true;
    resultsSection.hidden = true;
    setInputError(message);
  }

  function setInputError(message) {
    hint.textContent = message;
    input.setAttribute("aria-invalid", "true");
  }

  function clearInputError() {
    hint.textContent = "";
    input.removeAttribute("aria-invalid");
  }

  function errorFragment(message) {
    return `<p class="error-inline" role="alert">${escapeHtml(message)}</p>`;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }
})();
