from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "InsureSave"
    APP_ENV: str = "development"
    DEBUG: bool = True

    SECRET_KEY: str = "dev-insecure-secret-key-change-before-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    DATABASE_URL: str = "sqlite:///./insuresave.db"

    SEED_ADMIN_EMAIL: str = "admin@insuresave.com"
    SEED_ADMIN_PASSWORD: str = "ChangeMeAdmin123!"
    SEED_ADMIN_NAME: str = "InsureSave Admin"


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
