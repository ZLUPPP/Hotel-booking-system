import os
import secrets

os.environ.setdefault("POSTGRES_URL", "postgresql+asyncpg://localhost/hotel_test")
os.environ.setdefault("JWT_SECRET", secrets.token_urlsafe(48))
