"""ASGI entrypoint: `uvicorn app.asgi:app`."""

from __future__ import annotations

import os

from .main import create_app

# TODO: <Load Settings and validate ML_SERVICE_TOKEN before exposing ML endpoints>
app = create_app()

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=int(os.environ.get("PORT", "8000")))
