import os
from dotenv import load_dotenv

load_dotenv()


class BaseConfig:
    """Shared configuration for all environments."""

    SECRET_KEY: str = os.getenv("SECRET_KEY", "change-me-in-production")
    JSON_SORT_KEYS: bool = False
    PROPAGATE_EXCEPTIONS: bool = True

    # External API keys
    OPENWEATHER_API_KEY: str = os.getenv("OPENWEATHER_API_KEY", "")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")

    # Request timeout (seconds)
    REQUEST_TIMEOUT: int = int(os.getenv("REQUEST_TIMEOUT", "10"))

    # Cache TTL (seconds)
    WEATHER_CACHE_TTL: int = int(os.getenv("WEATHER_CACHE_TTL", "300"))


class DevelopmentConfig(BaseConfig):
    DEBUG: bool = True
    TESTING: bool = False


class ProductionConfig(BaseConfig):
    DEBUG: bool = False
    TESTING: bool = False


class TestingConfig(BaseConfig):
    DEBUG: bool = True
    TESTING: bool = True
    SECRET_KEY: str = "testing-secret"


config: dict[str, type[BaseConfig]] = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
    "testing": TestingConfig,
}
