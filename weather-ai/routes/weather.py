from flask import Blueprint, jsonify, request

weather_bp = Blueprint("weather", __name__)


@weather_bp.route("/current")
def current_weather():
    """Return current weather for a given location."""
    # TODO: delegate to WeatherService
    return jsonify({"status": "not_implemented"}), 501


@weather_bp.route("/forecast")
def forecast():
    """Return multi-day forecast for a given location."""
    # TODO: delegate to WeatherService
    return jsonify({"status": "not_implemented"}), 501


@weather_bp.route("/recommendation")
def recommendation():
    """Return AI-powered activity recommendation based on current conditions."""
    # TODO: delegate to RecommendationEngine
    return jsonify({"status": "not_implemented"}), 501
