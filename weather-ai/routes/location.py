from flask import Blueprint, jsonify, request

location_bp = Blueprint("location", __name__)


@location_bp.route("/resolve")
def resolve():
    """Resolve a city name or coordinates to a canonical location object."""
    # TODO: delegate to LocationService
    return jsonify({"status": "not_implemented"}), 501


@location_bp.route("/geocode")
def geocode():
    """Forward-geocode a free-text address to coordinates."""
    # TODO: delegate to LocationService
    return jsonify({"status": "not_implemented"}), 501


@location_bp.route("/reverse")
def reverse_geocode():
    """Reverse-geocode coordinates to a human-readable address."""
    # TODO: delegate to LocationService
    return jsonify({"status": "not_implemented"}), 501
