"""FastAPI application factory for AcadiaSphere ML service (initial shell)."""

from fastapi import FastAPI


def create_app() -> FastAPI:
    app = FastAPI(title="AcadiaSphere ML Service", version="0.1.0")

    @app.get("/health")
    def health() -> dict[str, str | bool]:
        return {"ok": True, "service": "ml-service", "status": "shell"}

    # TODO: <Add text extraction, grievance clustering, SGPA forecast, and placement readiness endpoints>
    return app
