from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env", extra="ignore"
    )
    postgres_url: str
    jwt_secret: str = Field(min_length=32)
    jwt_issuer: str = "hotel-booking"
    jwt_audience: str = "hotel-api"
    access_token_minutes: int = Field(default=30, ge=1, le=1440)
    refresh_token_days: int = Field(default=7, ge=1, le=90)
    cors_origins: list[str] = ["http://localhost:5173"]
    log_level: str = "INFO"
    app_env: str = "production"
    frontend_url: str = "http://localhost:5173"
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_from: str = "Qonaq Hotel <no-reply@localhost>"

    @field_validator("jwt_secret")
    @classmethod
    def reject_placeholder(cls, value: str) -> str:
        if value.startswith("replace-"):
            raise ValueError("Generate a private JWT_SECRET before starting")
        return value

    @field_validator("postgres_url")
    @classmethod
    def require_postgres(cls, value: str) -> str:
        if not value.startswith("postgresql+asyncpg://"):
            raise ValueError("PostgreSQL with asyncpg is required")
        return value


conf = Settings()
