# AGENTS.md — InsureSave Engineering Guidelines

## Repository Layout

- `app/` — FastAPI application package (`core`, `models`, `schemas`, `services`, `api`, `templates`, `static`).
- `docs/` — Product specifications (`InsureSave_Features.md`) and technical documentation.
- `infra/packer/` — Infrastructure-as-code templates.
- `migrations/` — Alembic database schema migrations.
- `tests/` — Pytest integration and unit tests.

## Commands

- Install/sync dependencies: `uv sync`
- Run migrations: `uv run alembic upgrade head`
- Run tests: `uv run pytest`
- Lint: `uv run ruff check app tests`
- Run dev server: `uv run uvicorn app.main:app --reload`

## Security & Domain Rules

1. **Password Security**: Always hash passwords with `bcrypt`. Never return `password_hash` in API responses or logs.
2. **RBAC**: Public registration always creates `customer` accounts. Never accept a client-supplied `role` on public registration or profile updates. Admin promotion requires an explicit admin action or CLI seed and must be recorded in `audit_logs`.
3. **Token Revocation**: Always include a `jti` claim in JWTs and check `revoked_tokens` during authentication so logout immediately invalidates the token.
4. **Financial Controls (Future Modules)**: Maintain append-only wallet ledgers, idempotency keys for partner transaction events, and clear labeling for any simulated/test-mode workflows.
