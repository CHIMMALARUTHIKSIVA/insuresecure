# InsureSave — Earn now. Protect later.    
            
InsureSave is an embedded gadget-insurance cashback wallet and protection platform built for the Paytm Hackathon. Customers scan everyday UPI/Paytm QR codes, earn **₹20 Gadget Insurance Coupons** on every **₹100** milestone, track rewards in an append-only Insurance Savings Wallet, and get **Gemini AI** gadget insurance recommendations after registering their devices.

---           
    
## Key Features

- **Authentication & RBAC**: Customer registration, login, `bcrypt` password hashing, JWT + `HttpOnly` cookie sessions with server-side token revocation (`revoked_tokens`), and role-based access (`customer`, `admin`).
- **Installable Mobile PWA**: Full Progressive Web App (`manifest.webmanifest`, `sw.js`, top-right **Install App** button, mobile bottom navigation, and custom SVG shield logo).
- **Scan & Pay (Paytm App + Web)**:
  - Live camera QR scanning (`BarcodeDetector` + `jsQR` with center-crop & native rear-camera `capture="environment"` photo fallback), QR image upload, and EMVCo/BharatQR + UPI ID parsing.
  - On-screen numeric keypad & quick-add chips (`+₹50`, `+₹100`, `+₹500`, `+₹1000`).
  - Device-aware **Pay Now**: launches the **Paytm app** directly on phones (`paytmmp://pay?...`) and redirects to **Paytm Web** on laptops.
- **₹100 → ₹20 Insurance Coupon Rules Engine**:
  - Every ₹100 of verified Paytm Scan & Pay unlocks a **₹20 Gadget Insurance Coupon** (`INS20-XXXXXX`) with cumulative rollover, 5/day & 25/month caps, and 90-day validity.
  - Full 10-rule specification in [Coupon_Rules.md](insuresecurebackend/docs/Coupon_Rules.md).
- **Insurance Savings Wallet (`/wallet`)**: View available/redeemed balances, ₹100 milestone progress bar, active ₹20 coupons with one-click redemption, keypad top-up (`POST /api/v1/wallet/add-money`), and append-only `wallet_ledger`.
- **Device Registration + Gemini AI Recommender (`/policy`)**: Register gadgets (`smartphone`, `laptop`, `tablet`, `smartwatch`), answer the **Personalize Cover** questionnaire, and receive **Gemini AI** (`gemini-2.5-flash`) plan recommendations with versioned system prompts (`v1.0.0`, `v1.1.0`) and stacked ₹20 coupon discounts.
- **AI Support Chatbot**: Floating **AI Chat** widget backed by `POST /api/v1/ai/chat` with live read-only wallet/coupon context, versioned system prompts, and strict financial guardrails.

---

## Repository Structure

```text
insuresecure/
├── insuresecurebackend/        # FastAPI + SQLAlchemy + Alembic + PostgreSQL
│   ├── app/
│   │   ├── api/                # Auth, Users, Admin, Payments, Wallet, Devices, Policies, AI
│   │   ├── core/               # Config, Database, Security
│   │   ├── models/             # User, WalletAccount, WalletLedger, PaymentTransaction, InsuranceCoupon
│   │   ├── prompts/            # Versioned system prompts registry (v1.0.0, v1.1.0)
│   │   ├── schemas/            # Pydantic v2 request/response schemas
│   │   └── services/           # Business logic & Gemini AI integration
│   ├── docs/
│   │   ├── Coupon_Rules.md
│   │   ├── InsureSave_Features.md
│   │   └── Presentation_Script.md
│   ├── migrations/             # Alembic migrations (up to 20261216_0003)
│   └── tests/                  # Pytest integration & unit tests
└── frontend-insuresecure/        # Next.js 15 (App Router) + PWA
    ├── public/                 # manifest.webmanifest, sw.js, PNG app icons
    └── src/
        ├── app/                # Landing, Login, Register, Dashboard, Scan & Pay, Wallet, Policy, Profile, Admin
        ├── components/         # AppShell, Navbar, BrandLogo, ChatbotWidget, PwaRegistrar
        └── lib/                # API client & form validation
```

---

## Quick Start

### 1. Backend (`insuresecurebackend`)

```powershell
cd "d:\paytm hackthon\insuresecure\insuresecurebackend"
Copy-Item .env.example .env   # Configure DATABASE_URL and optional GEMINI_API_KEY
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- API Swagger Docs: `http://127.0.0.1:8000/docs`
- Run tests & linter:
  ```powershell
  uv run pytest
  uv run ruff check app tests
  ```

### 2. Frontend (`frontend insuresecure`)

```powershell
cd "d:\paytm hackthon\insuresecure\frontend-insuresecure"
npm install
npm run dev
```

- Web App: `http://localhost:3000`
- Production build: `npm run build`
