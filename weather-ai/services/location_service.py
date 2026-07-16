from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import requests
from flask import current_app


@dataclass
class Location:
    """Canonical representation of a geographic location."""

    city: str
    country_code: str
    latitude: float
    longitude: float
    display_name: str


class LocationServiceError(Exception):
    """Raised when geocoding or reverse-geocoding fails."""


class LocationService:
    """Resolves place names and coordinates using the OpenWeatherMap Geocoding API."""

    _GEO_URL = "https://api.openweathermap.org/geo/1.0"

    def __init__(self, api_key: str | None = None, timeout: int | None = None) -> None:
        self._api_key = api_key
        self._timeout = timeout

    # ------------------------------------------------------------------
    # Public interface
    # ------------------------------------------------------------------

    def geocode(self, query: str, limit: int = 1) -> list[Location]:
        """Resolve a free-text *query* to a list of candidate locations."""
        raise NotImplementedError

    def reverse_geocode(self, lat: float, lon: float) -> Location:
        """Resolve *(lat, lon)* to the nearest named location."""
        raise NotImplementedError

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _resolved_api_key(self) -> str:
        key = self._api_key or current_app.config.get("OPENWEATHER_API_KEY", "")
        if not key:
            raise LocationServiceError("OPENWEATHER_API_KEY is not configured.")
        return key

    def _resolved_timeout(self) -> int:
        return self._timeout or current_app.config.get("REQUEST_TIMEOUT", 10)

    def _get(self, endpoint: str, params: dict[str, Any]) -> Any:
        params["appid"] = self._resolved_api_key()
        url = f"{self._GEO_URL}/{endpoint}"
        try:
            response = requests.get(url, params=params, timeout=self._resolved_timeout())
            response.raise_for_status()
        except requests.RequestException as exc:
            raise LocationServiceError(str(exc)) from exc
        return response.json()
