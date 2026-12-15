# InsureSave — Initial Development Summary

**Tagline:** Earn now. Protect later.  
**Scope:** Everything implemented up to the current state of the repository (project scaffolding, database schema & migrations, authentication/RBAC backend, web UI, CLI tooling, and automated tests).  
**Specification Reference:** [InsureSave_Features.md](./InsureSave_Features.md) (Sections 2.1, 7, 8, and 9)

---

## 1. Repository & Project Scaffolding

The repository is structured around a Python 3.14 / FastAPI backend managed by `uv`, with Alembic migrations, Jinja2 web templates, Packer infra configuration, and a `pytest` suite:

- `app/` — FastAPI application package (`core`, `models`, `schemas`, `services`, `api`, `templates`, `static`, `main.py`, `cli.py`)
- `docs/` — Product specification (`InsureSave_Features.md`), auth architecture (`auth-architecture.md`), and this summary (`initial-development.md`)
- `infra/packer/` — Packer image build template (`insuresave.pkr.hcl`)
- `migrations/` — Alembic configuration (`env.py`, `script.py.mako`, `versions/20261216_0001_initial_auth_schema.py`)
- `tests/` — Automated integration and UI tests (`conftest.py`, `test_auth.py`, `test_profile_rbac.py`, `test_web_ui.py`)
- Root configuration: `.env.example`, `.gitignore`, `.python-version` (`3.14`), `AGENTS.md`, `README.md`, `alembic.ini`, `justfile`, `pyproject.toml`, `uv.lock`

---

## 2. Core Configuration & Security (`app/core/`)

- **`app/core/config.py`** (`Settings`, `get_settings`): Loads environment variables / `.env` using `pydantic-settings` (`APP_NAME`, `APP_ENV`, `DEBUG`, `SECRET_KEY`, `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `DATABASE_URL`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME`).
- **`app/core/database.py`** (`Base`, `engine`, `SessionLocal`, `get_db`): SQLAlchemy 2.x engine and per-request session generator (with SQLite `check_same_thread=False` support).
- **`app/core/security.py`**:
  - `hash_password` / `verify_password`: Salted `bcrypt` password hashing (12 rounds).
  - `create_access_token` / `decode_access_token`: Signed JWTs via `PyJWT` containing `sub`, `role`, `jti`, `iat`, and `exp`.

---

## 3. Database Models & Migrations (`app/models/`, `migrations/`)

Defined in `app/models/user.py` and created by migration `20261216_0001`:

1. **`users`** (`User`, `UserRole` enum: `customer`, `admin`)
   - Stores `id` (UUID string), `full_name`, unique normalized `email`, optional `phone`, `password_hash`, `role` (defaults to `customer`), `is_active`, `created_at`, `updated_at`, and `last_login_at`.
2. **`revoked_tokens`** (`RevokedToken`)
   - Stores `id`, unique indexed `jti`, `expires_at`, and `revoked_at` so logged-out JWTs are rejected immediately on subsequent requests.
3. **`audit_logs`** (`AuditLog`)
   - Append-only trail recording `actor_user_id`, `action`, `target_user_id`, `details`, `ip_address`, and `created_at` for registration, login successes/failures, logout, profile updates, password rotations, CLI admin seeding, and admin user updates.

---

## 4. Schemas, Services & API Endpoints

### Schemas (`app/schemas/auth.py`)
- `RegisterRequest`: Normalizes `full_name` and `email` (lowercase), validates optional `phone`, and enforces password rules (8–72 bytes, at least one uppercase letter, lowercase letter, and digit). Does not accept a `role` field.
- `LoginRequest`, `ProfileUpdateRequest`, `PasswordChangeRequest`, `AdminUserUpdateRequest`
- `UserPublic`, `AuthResponse`, `AuditLogPublic`, `MessageResponse` (never expose `password_hash`).

### Services (`app/services/auth_service.py`)
- `register_customer`, `authenticate_user`, `revoke_token`, `is_token_revoked`
- `update_user_profile`, `change_user_password`
- `admin_list_users`, `admin_update_user`, `admin_list_audit_logs`, `record_audit_log`

### HTTP API (`app/api/` & `app/main.py`)
- **Health**: `GET /health`
- **Authentication (`app/api/routes_auth.py`)**:
  - `POST /api/v1/auth/register` — Creates a `customer` account (`201 Created`; `409 Conflict` on duplicate email).
  - `POST /api/v1/auth/login` — Verifies credentials, returns `AuthResponse` bearer token, and sets an `HttpOnly`, `SameSite=lax` `access_token` cookie. Rejects deactivated accounts (`403 Forbidden`) and invalid credentials (`401 Unauthorized`).
  - `POST /api/v1/auth/logout` — Revokes active JWT `jti` in `revoked_tokens` and deletes the session cookie.
- **Profile (`app/api/routes_users.py`)**:
  - `GET /api/v1/users/me` — Returns current user profile (`UserPublic`).
  - `PATCH /api/v1/users/me` — Updates `full_name` and `phone`.
  - `POST /api/v1/users/me/password` — Verifies `current_password` and rotates `password_hash`.
- **Admin RBAC (`app/api/routes_admin.py` & `app/api/deps.py`)**:
  - `GET /api/v1/admin/users` — Lists all accounts (`admin` role required; `403` for customers).
  - `PATCH /api/v1/admin/users/{user_id}` — Updates `role` or `is_active` (prevents admin self-deactivation) and writes `admin.user_updated` to `audit_logs`.
  - `GET /api/v1/admin/audit-logs` — Returns recent audit log entries (`admin` role required).

---

## 5. Web UI & Management CLI

### Web Views (`app/api/routes_web.py`, `app/templates/`, `app/static/`)
- `GET /` (`landing.html`) — Overview with *"Earn now. Protect later."* messaging and separation notice between cashback earning and insurance purchase.
- `GET /register` (`register.html`) & `GET /login` (`login.html`) — Client-side form handling in `app/static/auth.js` wired to `/api/v1/auth/register` and `/api/v1/auth/login`.
- `GET /dashboard` (`dashboard.html`) — Protected customer dashboard shell showing wallet balance, pending cashback, and gadget/policy placeholders (`₹0.00`, `0 / 0`) for upcoming modules.
- `GET /profile` (`profile.html`) — Self-service profile and password update forms.
- `GET /admin` (`admin.html`, `forbidden.html`) — RBAC-protected user management and audit log viewer (`403` for non-admin users, redirect to `/login` when unauthenticated).

### CLI (`app/cli.py`)
- `uv run python -m app.cli seed-admin` — Bootstraps or promotes the initial admin account using `SEED_ADMIN_*` settings and records the action in `audit_logs`.

---

## 6. Verification Status (Up to Current Commit/State)

- **Dependencies:** `uv sync` installed 40 packages and generated `uv.lock`.
- **Database Migration:** `uv run alembic upgrade head` applied `20261216_0001`.
- **Linting:** `uv run ruff check app tests migrations` passed (`All checks passed!`).
- **Automated Tests (`uv run pytest -v`):** 8/8 tests passed across:
  - `tests/test_auth.py` (registration hashing & `customer` role enforcement, role-escalation prevention, duplicate email `409`, weak password `422`, login/logout token revocation, audit log entries)
  - `tests/test_profile_rbac.py` (profile updates, password rotation, customer RBAC `403` guards, admin user deactivation & audit logs)
  - `tests/test_web_ui.py` (health check, public pages, unauthenticated `/dashboard` redirect, authenticated `/dashboard`/`/profile`, customer `/admin` `403`, admin `/admin` `200`)

---

## 7. Next Planned MVP Modules (Per Specification)

The following modules from [InsureSave_Features.md](./InsureSave_Features.md) (Section 9) are not yet implemented and represent the next stages of development:

1. Simulated everyday transactions (recharge, utility bill, shopping, merchant events) with idempotency keys
2. Configurable cashback campaigns and calculation engine
3. Append-only Insurance Savings Wallet ledger (available, pending, redeemed balances)
4. Gadget registration & optional AI-assisted identification
5. Sample gadget insurance plans, premium checkout with cashback reservation/redemption, simulated UPI payment verification, and policy status screen
6. Admin campaign, transaction, and wallet monitoring dashboards
