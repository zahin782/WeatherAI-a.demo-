from __future__ import annotations

from typing import Any

from flask import current_app


class GeminiServiceError(Exception):
    """Raised when the Gemini API returns an unexpected response."""


class GeminiService:
    """Thin wrapper around the Google Gemini generative AI API."""

    _MODEL = "gemini-1.5-flash"

    def __init__(self, api_key: str | None = None) -> None:
        self._api_key = api_key
        self._client: Any = None

    # ------------------------------------------------------------------
    # Public interface
    # ------------------------------------------------------------------

    def generate_text(self, prompt: str) -> str:
        """Send *prompt* to Gemini and return the text response."""
        raise NotImplementedError

    def generate_structured(self, prompt: str, schema: dict[str, Any]) -> dict[str, Any]:
        """Send *prompt* with a JSON *schema* and return a parsed dict."""
        raise NotImplementedError

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _resolved_api_key(self) -> str:
        key = self._api_key or current_app.config.get("GEMINI_API_KEY", "")
        if not key:
            raise GeminiServiceError("GEMINI_API_KEY is not configured.")
        return key

    def _get_client(self) -> Any:
        """Return (and lazily initialise) the google-generativeai client."""
        if self._client is None:
            import google.generativeai as genai  # type: ignore[import]

            genai.configure(api_key=self._resolved_api_key())
            self._client = genai.GenerativeModel(self._MODEL)
        return self._client
