from functools import lru_cache
from typing import Annotated, List

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables."""

    app_name: str = "Gatherly API"
    app_env: str = "development"
    debug: bool = True
    api_v1_prefix: str = "/api"

    database_url: str = "postgresql+psycopg://localhost:5432/gatherly"
    test_database_url: str = "postgresql+psycopg://localhost:5432/gatherly_test"

    jwt_secret_key: str = "dev-secret-key-change-before-production-32-chars"
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 60
    jwt_refresh_token_expire_days: int = 7
    auth_token_expire_minutes: int = 30

    rate_limit_enabled: bool = True
    auth_rate_limit_requests: int = 60
    auth_rate_limit_window_seconds: int = 60
    verification_resend_cooldown_seconds: int = 60

    frontend_base_url: str = "http://localhost:5173"
    upload_dir: str = "uploads"

    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_from_email: str = "noreply@gatherly.dev"

    cors_origins: Annotated[List[str], NoDecode] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> List[str]:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        if isinstance(value, list):
            return [str(origin) for origin in value]
        return ["http://localhost:5173"]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
