import os
from collections.abc import Generator
from pathlib import Path

os.environ.setdefault("APP_NAME", "InsureSave")
os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("DEBUG", "true")
os.environ.setdefault("CORS_ORIGINS", '["http://localhost:3000","http://127.0.0.1:3000"]')
os.environ.setdefault("SECRET_KEY", "test-secret-key-for-pytest-only-32-chars")
os.environ.setdefault("JWT_ALGORITHM", "HS256")
os.environ.setdefault("ACCESS_TOKEN_EXPIRE_MINUTES", "60")
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_fallback.db")
os.environ.setdefault("SEED_ADMIN_EMAIL", "admin@insuresave.com")
os.environ.setdefault("SEED_ADMIN_PASSWORD", "ChangeMeAdmin123!")
os.environ.setdefault("SEED_ADMIN_NAME", "InsureSave Admin")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.database import Base, get_db
from app.core.security import hash_password
from app.main import create_app
from app.models.user import User, UserRole


@pytest.fixture()
def db_session(tmp_path: Path) -> Generator[Session, None, None]:
    db_file = tmp_path / "test_insuresave.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
        future=True,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
    Base.metadata.create_all(bind=engine)

    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    app = create_app()

    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def seeded_admin(db_session: Session) -> User:
    admin = User(
        full_name="Platform Admin",
        email="admin@insuresave.com",
        phone="+91 9000000001",
        password_hash=hash_password("AdminPass123!"),
        role=UserRole.ADMIN.value,
        is_active=True,
    )
    db_session.add(admin)
    db_session.commit()
    db_session.refresh(admin)
    return admin
