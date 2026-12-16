# InsureSave task runner recipes

set shell := ["powershell.exe", "-NoLogo", "-Command"]

# Sync dependencies using uv
sync:
    uv sync

# Run database migrations
migrate:
    uv run alembic upgrade head

# Create a new migration
makemigration message:
    uv run alembic revision --autogenerate -m "{{message}}"

# Seed initial admin user (reads SEED_ADMIN_* from .env or defaults)
seed-admin:
    uv run python -m app.cli seed-admin

# Start development server
dev:
    uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Run test suite
test:
    uv run pytest

# Lint codebase
lint:
    uv run ruff check app tests
