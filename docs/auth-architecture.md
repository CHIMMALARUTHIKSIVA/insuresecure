# Authentication & RBAC Architecture

This module implements **Section 2.1 (Registration and Login)** and **Section 8 (Security and Reliability)** from [InsureSave_Features.md](./InsureSave_Features.md).

## Capabilities

1. **Registration (`POST /api/v1/auth/register`)**
   - Validates `full_name`, `email` (normalized to lowercase), optional `phone`, and `password` strength (8+ chars, upper, lower, digit).
   - Rejects duplicate emails with HTTP `409 Conflict`.
   - Always assigns role `customer` (prevents privilege escalation).
   - Hashes password with `bcrypt` using per-password random salt.

2. **Login (`POST /api/v1/auth/login`)**
   - Supports JSON login (`email`, `password`) and sets an `HttpOnly` cookie for web sessions while also returning a Bearer JWT access token for API clients.
   - Records `last_login_at` and logs login/failed-login events to `audit_logs`.

3. **Logout (`POST /api/v1/auth/logout`)**
   - Extracts the active JWT (`Authorization` header or `access_token` cookie), records its `jti` in `revoked_tokens`, clears the cookie, and logs the logout event.

4. **Profile Management (`/api/v1/users/me`)**
   - `GET /api/v1/users/me`: Returns authenticated user profile.
   - `PATCH /api/v1/users/me`: Updates `full_name` and `phone` (only minimal customer data).
   - `POST /api/v1/users/me/password`: Verifies current password before updating `password_hash`.

5. **Role-Based Access Control (RBAC)**
   - Roles: `customer`, `admin`.
   - Admin endpoints under `/api/v1/admin/*` require `admin` role (`403 Forbidden` for customers).
   - Admin user status/role updates write immutable entries to `audit_logs`.
