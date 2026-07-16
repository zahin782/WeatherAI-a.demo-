from flask import Flask
from config import config


def create_app(config_name: str = "development") -> Flask:
    """Application factory."""
    app = Flask(__name__)
    app.config.from_object(config[config_name])

    _register_blueprints(app)
    _register_error_handlers(app)

    return app


def _register_blueprints(app: Flask) -> None:
    from routes.main import main_bp
    from routes.weather import weather_bp
    from routes.location import location_bp

    app.register_blueprint(main_bp)
    app.register_blueprint(weather_bp, url_prefix="/weather")
    app.register_blueprint(location_bp, url_prefix="/location")


def _register_error_handlers(app: Flask) -> None:
    from flask import render_template

    @app.errorhandler(404)
    def not_found(error):
        return render_template("errors/404.html"), 404

    @app.errorhandler(500)
    def internal_error(error):
        return render_template("errors/500.html"), 500


if __name__ == "__main__":
    import os

    app = create_app(os.getenv("FLASK_ENV", "development"))
    app.run()
