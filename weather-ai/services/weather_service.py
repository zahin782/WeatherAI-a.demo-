from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

import requests
from flask import current_app


@dataclass
class WeatherCondition:
    """Normalised weather snapshot."""

    city: str
    country: str
    temperature_c: float
    feels_like_c: float
    humidity_pct: int
    wind_speed_mps: float
    description: str
    icon_code: str
    raw: dict[str, Any] = field(default_factory=dict, repr=False)


@dataclass
class ForecastDay:
    """Single day in a multi-day forecast."""

    date: str
    temp_min_c: float
    temp_max_c: float
    description: str
    icon_code: str
    precipitation_pct: int


class WeatherServiceError(Exception):
    """Raised when the upstream weather API returns an unexpected response."""


class WeatherService:
    """Fetches current conditions and forecasts from OpenWeatherMap."""

    _BASE_URL = "https://api.openweathermap.org/data/2.5"

    def __init__(self, api_key: str | None = None, timeout: int | None = None) -> None:
        self._api_key = api_key
        self._timeout = timeout

    # ------------------------------------------------------------------
    # Public interface
    # ------------------------------------------------------------------

    def get_current(self, city: str) -> WeatherCondition:
        """Fetch current weather for *city* and return a normalised snapshot."""
        raise NotImplementedError

    def get_forecast(self, city: str, days: int = 5) -> list[ForecastDay]:
        """Fetch a *days*-day forecast for *city*."""
        raise NotImplementedError

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _resolved_api_key(self) -> str:
        key = self._api_key or current_app.config.get("OPENWEATHER_API_KEY", "")
        if not key:
            raise WeatherServiceError("OPENWEATHER_API_KEY is not configured.")
        return key

    def _resolved_timeout(self) -> int:
        return self._timeout or current_app.config.get("REQUEST_TIMEOUT", 10)

    def _get(self, endpoint: str, params: dict[str, Any]) -> dict[str, Any]:
        params["appid"] = self._resolved_api_key()
        params["units"] = "metric"
        url = f"{self._BASE_URL}/{endpoint}"
        try:
            response = requests.get(url, params=params, timeout=self._resolved_timeout())
            response.raise_for_status()
        except requests.RequestException as exc:
            raise WeatherServiceError(str(exc)) from exc
        return response.json()
