import os
from collections.abc import Callable, Generator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import DATABASE_URL
from app.db.session import get_db
from app.main import app

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _resolve_test_database_url() -> str:
    explicit = os.getenv("TEST_DATABASE_URL")
    if explicit:
        return explicit

    url = make_url(DATABASE_URL)
    test_db_name = f"{url.database}_test" if url.database else "task_manager_test"
    return url.set(database=test_db_name).render_as_string(hide_password=False)


TEST_DATABASE_URL = _resolve_test_database_url()


def _ensure_postgres_database_exists(test_url_str: str) -> None:
    url = make_url(test_url_str)
    if not url.drivername.startswith("postgresql"):
        return

    target_db = url.database
    admin_url = url.set(database="postgres")
    admin_engine = create_engine(admin_url, isolation_level="AUTOCOMMIT")
    try:
        with admin_engine.connect() as conn:
            exists = conn.scalar(
                text("SELECT 1 FROM pg_database WHERE datname = :name"),
                {"name": target_db},
            )
            if not exists:
                quoted = target_db.replace('"', '""')
                conn.execute(text(f'CREATE DATABASE "{quoted}"'))
    finally:
        admin_engine.dispose()


@pytest.fixture(scope="session")
def test_engine():
    _ensure_postgres_database_exists(TEST_DATABASE_URL)

    alembic_cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    alembic_cfg.attributes["sqlalchemy.url"] = TEST_DATABASE_URL
    command.upgrade(alembic_cfg, "head")

    engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture()
def db_session(test_engine) -> Generator[Session, None, None]:
    connection = test_engine.connect()
    transaction = connection.begin()
    testing_session_local = sessionmaker(
        bind=connection,
        autocommit=False,
        autoflush=False,
        join_transaction_mode="create_savepoint",
    )
    session = testing_session_local()
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()


@pytest.fixture()
def register_and_login(
    client: TestClient,
) -> Callable[[str, str, str | None], dict[str, str]]:
    def _helper(
        email: str,
        password: str = "StrongPass123",
        full_name: str | None = "Test User",
    ) -> dict[str, str]:
        reg_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": email,
                "password": password,
                "full_name": full_name,
            },
        )
        assert reg_res.status_code == 201, reg_res.text

        login_res = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": password},
        )
        assert login_res.status_code == 200, login_res.text
        token = login_res.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    return _helper


@pytest.fixture()
def auth_headers(register_and_login) -> dict[str, str]:
    return register_and_login("alice@example.com", "StrongPass123", "Alice")


@pytest.fixture()
def other_auth_headers(register_and_login) -> dict[str, str]:
    return register_and_login("bob@example.com", "StrongPass123", "Bob")
