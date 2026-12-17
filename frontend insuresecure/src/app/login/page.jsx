"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { getCurrentUser, getStoredToken, loginUser } from "@/lib/api";
import { validateLoginForm } from "@/lib/validation";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const justRegistered = searchParams.get("registered") === "1";

  const [form, setForm] = useState({
    email: "",
    password: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [checkingSession, setCheckingSession] = useState(false);

  useEffect(() => {
    if (!getStoredToken()) {
      return;
    }
    let active = true;
    setCheckingSession(true);
    getCurrentUser()
      .then(() => {
        if (active) {
          router.replace("/dashboard");
        }
      })
      .catch(() => {
        if (active) {
          setCheckingSession(false);
        }
      });
    return () => {
      active = false;
    };
  }, [router]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    setServerError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const validation = validateLoginForm(form);
    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      return;
    }

    setSubmitting(true);
    try {
      const auth = await loginUser({
        email: form.email,
        password: form.password,
      });
      if (auth?.user?.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
    } catch (error) {
      setServerError(error.message || "Invalid email or password.");
    } finally {
      setSubmitting(false);
    }
  }

  if (checkingSession) {
    return (
      <div className="auth-wrapper">
        <div className="card">Checking session...</div>
      </div>
    );
  }

  return (
    <div className="stitch-auth-shell">
      <aside className="stitch-auth-aside">
        <div>
          <span
            style={{
              display: "inline-block",
              padding: "4px 10px",
              borderRadius: "999px",
              background: "rgba(255,255,255,0.16)",
              fontSize: "12px",
              fontWeight: 700,
              marginBottom: "12px",
            }}
          >
            InsureSave · Earn now. Protect later.
          </span>
          <h2 style={{ fontSize: "24px", lineHeight: 1.25, marginBottom: "8px" }}>
            Your Paytm scans power your gadget protection.
          </h2>
          <p style={{ fontSize: "14px", opacity: 0.9 }}>
            Sign in to access your QR camera scanner, Insurance Savings Wallet, and Gemini AI plan
            advisor.
          </p>
        </div>

        <div className="stitch-trust-list">
          <div className="stitch-trust-item">1. Scan &amp; Pay via Paytm App or Web</div>
          <div className="stitch-trust-item">2. Unlock ₹20 Coupon on every ₹100 spent</div>
          <div className="stitch-trust-item">3. Redeem up to 5 coupons on Gadget Policies</div>
        </div>
      </aside>

      <div className="card">
        <div className="auth-header">
          <h1>Welcome back</h1>
          <p>Sign in to your InsureSave wallet and protection account.</p>
        </div>

        {justRegistered && (
          <div className="alert alert-success" role="status">
            Account created successfully. Please sign in with your email and password.
          </div>
        )}

        {serverError && (
          <div className="alert alert-error" role="alert">
            {serverError}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              className={`input ${fieldErrors.email ? "input-error" : ""}`}
              placeholder="aarav@example.com"
              value={form.email}
              onChange={handleChange}
              required
            />
            {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="input-wrap">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                className={`input has-toggle ${fieldErrors.password ? "input-error" : ""}`}
                placeholder="Enter your password"
                value={form.password}
                onChange={handleChange}
                required
              />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="auth-footer">
          New to InsureSave? <Link href="/register">Create a customer account</Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="auth-wrapper">
            <div className="card">Loading login...</div>
          </div>
        }
      >
        <LoginFormContent />
      </Suspense>
    </AppShell>
  );
}
