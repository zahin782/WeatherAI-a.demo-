from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from services.gemini_service import GeminiService
from services.weather_service import WeatherCondition


Category = Literal["outdoor", "indoor", "travel", "health", "general"]


@dataclass
class Recommendation:
    """A single AI-generated activity recommendation."""

    title: str
    body: str
    category: Category
    confidence: float  # 0.0 – 1.0


class RecommendationEngineError(Exception):
    """Raised when the engine cannot produce a recommendation."""


class RecommendationEngine:
    """Combines weather data with Gemini AI to generate contextual recommendations."""

    def __init__(self, gemini_service: GeminiService | None = None) -> None:
        self._gemini = gemini_service or GeminiService()

    # ------------------------------------------------------------------
    # Public interface
    # ------------------------------------------------------------------

    def recommend(
        self,
        condition: WeatherCondition,
        categories: list[Category] | None = None,
        n: int = 3,
    ) -> list[Recommendation]:
        """Return up to *n* recommendations for the given weather *condition*."""
        raise NotImplementedError

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _build_prompt(
        self,
        condition: WeatherCondition,
        categories: list[Category] | None,
        n: int,
    ) -> str:
        """Compose the prompt that will be sent to Gemini."""
        raise NotImplementedError

    def _parse_response(self, raw: dict) -> list[Recommendation]:
        """Validate and deserialise the structured Gemini response."""
        raise NotImplementedError
