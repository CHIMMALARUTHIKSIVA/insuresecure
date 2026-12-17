from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes_admin import router as admin_router
from app.api.routes_ai import router as ai_router
from app.api.routes_assistant import router as assistant_router
from app.api.routes_auth import router as auth_router
from app.api.routes_devices import router as devices_router
from app.api.routes_payments import router as payments_router
from app.api.routes_policies import router as policies_router
from app.api.routes_users import router as users_router
from app.api.routes_wallet import router as wallet_router
from app.core.config import get_settings


def create_app() -> FastAPI:
    """Create and configure the InsureSave FastAPI application."""
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        description="InsureSave — Embedded gadget-insurance cashback wallet platform (Earn now. Protect later.)",
        version="0.1.0",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(auth_router)
    app.include_router(users_router)
    app.include_router(admin_router)
    app.include_router(payments_router)
    app.include_router(wallet_router)
    app.include_router(ai_router)
    app.include_router(policies_router)
    app.include_router(devices_router)
    app.include_router(assistant_router)

    @app.get("/", tags=["Health"])
    def root() -> dict[str, str]:
        return {
            "service": settings.APP_NAME,
            "status": "ok",
            "docs": "/docs",
            "health": "/health",
        }

    @app.get("/health", tags=["Health"])
    def health_check() -> dict[str, str]:
        return {"status": "ok", "service": settings.APP_NAME}

    return app


app = create_app()
