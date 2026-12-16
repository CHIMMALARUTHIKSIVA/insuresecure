# InsureSave

**Earn now. Protect later.**

InsureSave is an embedded gadget-insurance platform that lets customers earn cashback from eligible everyday transactions, save rewards in an insurance wallet, and later use eligible rewards to reduce gadget-insurance premiums.

> **Important:** Cashback earning and insurance purchasing are separate activities. Customers do not need to buy insurance to earn cashback.

## Project Structure

```text
├── app/                # FastAPI application, models, schemas, services, routes
├── docs/               # Feature specs and architecture documentation
├── infra/packer/       # Packer infrastructure image templates
├── migrations/         # Alembic database migrations
├── tests/              # Automated pytest suite
├── .env.example        # Environment variable template
├── .gitignore
├── .python-version
├── AGENTS.md           # Agent & engineering guidelines
├── README.md
├── alembic.ini
├── justfile            # Common dev, migration, and test commands
├── pyproject.toml
└── uv.lock
```

## Implemented Module: Registration, Login, Profile & RBAC

Built from [docs/InsureSave_Features.md](docs/InsureSave_Features.md) (Sections 2.1, 7, 8, and 9). See [docs/auth-architecture.md](docs/auth-architecture.md) and [docs/initial-development.md](docs/initial-development.md) for architecture and implementation details.

- **Customer Registration (`POST /api/v1/auth/register`)**: Email/password/full-name registration with input validation, bcrypt password hashing, and default `customer` role assignment.
- **Login (`POST /api/v1/auth/login`)**: Verifies credentials, issues signed JWT access tokens (with unique `jti`), and supports both `Authorization: Bearer` headers and `HttpOnly` browser cookies.
- **Logout (`POST /api/v1/auth/logout`)**: Server-side token revocation (`revoked_tokens` table) + cookie clearing so logged-out tokens cannot be reused.
- **Profile Management (`GET /api/v1/users/me`, `PATCH /api/v1/users/me`, `POST /api/v1/users/me/password`)**: View and update customer profile details and rotate passwords safely.
- **Role-Based Access Control (RBAC)**: Strict separation between `customer` and `admin` roles; admin endpoints (`/api/v1/admin/*`) enforce `admin` role and write entries to `audit_logs`.

## Quickstart

```powershell
# 1. Copy environment variables
Copy-Item .env.example .env

# 2. Install dependencies (includes psycopg3 for PostgreSQL)
uv sync

# 3. Set DATABASE_URL in .env to your PostgreSQL / Neon connection string, then run migrations
uv run alembic upgrade head

# (Optional) Export the raw PostgreSQL DDL SQL
uv run alembic upgrade head --sql

# 4. (Optional) Seed an initial admin account
uv run python -m app.cli seed-admin

# 5. Start the application
uv run uvicorn app.main:app --reload
```

Open `http://127.0.0.1:8000/docs` for the OpenAPI docs.

## Running Tests

```powershell
uv run pytest
```
