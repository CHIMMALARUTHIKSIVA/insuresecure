"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { getCurrentUser, getStoredToken, registerUser } from "@/lib/api";
import { getPasswordChecks, validateRegisterForm } from "@/lib/validation";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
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

  const passwordChecks = getPasswordChecks(form.password);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    setServerError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const validation = validateRegisterForm(form);
    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      return;
    }

    setSubmitting(true);
    try {
      await registerUser({
        full_name: form.full_name,
        email: form.email,
        phone: form.phone,
        password: form.password,
      });
      router.push("/login?registered=1");
    } catch (error) {
      setServerError(error.message || "Registration failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (checkingSession) {
    return (
      <AppShell>
        <div className="auth-wrapper">
          <div className="card">Checking session...</div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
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
              Free Customer Account
            </span>
            <h2 style={{ fontSize: "24px", lineHeight: 1.25, marginBottom: "8px" }}>
              Start earning ₹20 Insurance Coupons today.
            </h2>
            <p style={{ fontSize: "14px", opacity: 0.9 }}>
              No insurance purchase required to sign up. Scan UPI QRs via Paytm, grow your wallet,
              and protect your gadgets whenever you are ready.
            </p>
          </div>

          <div className="stitch-trust-list">
            <div className="stitch-trust-item">✓ Every ₹100 Paytm scan unlocks a ₹20 coupon</div>
            <div className="stitch-trust-item">✓ Phone PWA + Laptop Web supported</div>
            <div className="stitch-trust-item">✓ Gemini AI gadget plan recommendations</div>
          </div>
        </aside>

        <div className="card">
          <div className="auth-header">
            <h1>Create your InsureSave account</h1>
            <p>Start earning cashback rewards today — no insurance purchase required.</p>
          </div>

          {serverError && (
            <div className="alert alert-error" role="alert">
              {serverError}
            </div>
          )}

          <form className="form-stack" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="full_name">Full name</label>
              <input
                id="full_name"
                name="full_name"
                type="text"
                autoComplete="name"
                className={`input ${fieldErrors.full_name ? "input-error" : ""}`}
                placeholder="Aarav Sharma"
                value={form.full_name}
                onChange={handleChange}
                required
              />
              {fieldErrors.full_name && (
                <span className="field-error">{fieldErrors.full_name}</span>
              )}
            </div>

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
              <label htmlFor="phone">
                Phone number <span className="optional-tag">(optional)</span>
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                className={`input ${fieldErrors.phone ? "input-error" : ""}`}
                placeholder="+91 9876543210"
                value={form.phone}
                onChange={handleChange}
              />
              {fieldErrors.phone ? (
                <span className="field-error">{fieldErrors.phone}</span>
              ) : (
                <span className="field-hint">8–20 characters using digits, spaces, or hyphens.</span>
              )}
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="input-wrap">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  className={`input has-toggle ${fieldErrors.password ? "input-error" : ""}`}
                  placeholder="Create a strong password"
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
              {fieldErrors.password && (
                <span className="field-error">{fieldErrors.password}</span>
              )}

              <div className="password-rules" aria-live="polite">
                <span className={`rule-item ${passwordChecks.minLength ? "passed" : ""}`}>
                  {passwordChecks.minLength ? "✓" : "•"} At least 8 characters
                </span>
                <span className={`rule-item ${passwordChecks.hasUpper ? "passed" : ""}`}>
                  {passwordChecks.hasUpper ? "✓" : "•"} One uppercase letter
                </span>
                <span className={`rule-item ${passwordChecks.hasLower ? "passed" : ""}`}>
                  {passwordChecks.hasLower ? "✓" : "•"} One lowercase letter
                </span>
                <span className={`rule-item ${passwordChecks.hasDigit ? "passed" : ""}`}>
                  {passwordChecks.hasDigit ? "✓" : "•"} One number
                </span>
              </div>
            </div>

            <div className="field">
              <label htmlFor="confirmPassword">Confirm password</label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                className={`input ${fieldErrors.confirmPassword ? "input-error" : ""}`}
                placeholder="Re-enter your password"
                value={form.confirmPassword}
                onChange={handleChange}
                required
              />
              {fieldErrors.confirmPassword && (
                <span className="field-error">{fieldErrors.confirmPassword}</span>
              )}
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
              {submitting ? "Creating account..." : "Create customer account"}
            </button>
          </form>

          <div className="auth-footer">
            Already have an account? <Link href="/login">Sign in</Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
