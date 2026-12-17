# InsureSave Frontend (Next.js)

Next.js (App Router, JavaScript) frontend for **InsureSave** — *Earn now. Protect later.*

## Features Implemented

- **Landing Page (`/`)**: Platform overview and clear separation between cashback earning and insurance purchasing.
- **Customer Registration (`/register`)**: Full name, email, optional phone, and password strength validation wired to `POST /api/v1/auth/register`.
- **Login (`/login`)**: Email/password authentication wired to `POST /api/v1/auth/login` with `HttpOnly` cookie session support and Bearer token handling.
- **Customer Dashboard (`/dashboard`)**: Protected route verifying the active session via `GET /api/v1/users/me` and supporting logout (`POST /api/v1/auth/logout`).
- **Profile & Password Rotation (`/profile`)**: Update name/phone (`PATCH /api/v1/users/me`) and change password (`POST /api/v1/users/me/password`).
- **Admin Console (`/admin`)**: Role-gated account management (`GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/{id}`) and security audit log viewer (`GET /api/v1/admin/audit-logs`).

## Prerequisites

- Node.js 18.18+ (or 20+ LTS) and npm
- Running `insuresecurebackend` FastAPI server on `http://127.0.0.1:8000`

## Getting Started

```powershell
# 1. Copy environment variables (optional, defaults to http://127.0.0.1:8000)
Copy-Item .env.example .env.local

# 2. Install dependencies
npm install

# 3. Start the Next.js development server
npm run dev
```

Open `http://localhost:3000` in your browser. API requests to `/api/*` are proxied to `BACKEND_URL` via `next.config.mjs` so `HttpOnly` session cookies work seamlessly.
