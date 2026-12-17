"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import BrandLogo from "@/components/BrandLogo";
import { getCurrentUser, getStoredToken } from "@/lib/api";

const SPEND_PRESETS = [200, 500, 1000, 2000];

export default function LandingPage() {
  const [user, setUser] = useState(null);
  const [monthlySpend, setMonthlySpend] = useState(1000);

  useEffect(() => {
    if (!getStoredToken()) {
      return;
    }
    let active = true;
    getCurrentUser()
      .then((currentUser) => {
        if (active) {
          setUser(currentUser);
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const couponsEarned = Math.min(25, Math.floor(monthlySpend / 100));
  const ringProgress = Math.min(100, (couponsEarned / 25) * 100);
  const circumference = 2 * Math.PI * 88;
  const dashOffset = circumference - (ringProgress / 100) * circumference;

  return (
    <AppShell user={user} onLoggedOut={() => setUser(null)}>
      {/* 1. Hero Section */}
      <section className="landing-flow-hero">
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              marginBottom: "14px",
              flexWrap: "wrap",
            }}
          >
            <BrandLogo size={34} />
            <span className="stitch-pill" style={{ marginBottom: 0 }}>
              InsureSave · Earn now. Protect later.
            </span>
          </div>
          <h1 className="landing-headline">
            Everyday payments. <span>Effortless gadget protection.</span>
          </h1>
          <p className="landing-sub">
            Build a dedicated protection reserve from your routine UPI activity—no upfront policy
            commitment required.
          </p>

          <div className="hero-actions" style={{ marginBottom: "18px" }}>
            {user ? (
              <>
                <Link href="/dashboard" className="btn btn-primary">
                  Open Dashboard
                </Link>
                <Link href="/scan-pay" className="btn btn-secondary">
                  Scan &amp; Pay
                </Link>
              </>
            ) : (
              <>
                <Link href="/register" className="btn btn-primary">
                  Create Free Account
                </Link>
                <Link href="/login" className="btn btn-secondary">
                  Sign In
                </Link>
              </>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "12px", color: "var(--text-muted)", fontWeight: 600 }}>
              Preview monthly spend:
            </span>
            {SPEND_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                className="chip-btn"
                onClick={() => setMonthlySpend(amt)}
                style={
                  monthlySpend === amt
                    ? {
                        background: "var(--primary)",
                        color: "#ffffff",
                        borderColor: "var(--primary)",
                      }
                    : undefined
                }
              >
                ₹{amt.toLocaleString("en-IN")}
              </button>
            ))}
          </div>
        </div>

        <div className="landing-orb-stage" aria-label="Animated Savings Ring">
          <div className="landing-orb-glow" />
          <div className="landing-ring-wrap">
            <svg width="220" height="220" viewBox="0 0 220 220">
              <circle cx="110" cy="110" r="88" fill="none" stroke="#dcebf7" strokeWidth="12" />
              <circle
                cx="110"
                cy="110"
                r="88"
                fill="none"
                stroke="#00baf2"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 110 110)"
                style={{ transition: "stroke-dashoffset 0.35s ease" }}
              />
            </svg>
            <div className="landing-ring-center">
              <div style={{ fontSize: "12px", color: "var(--text-muted)", fontWeight: 600 }}>
                Protection Reserve
              </div>
              <div style={{ fontSize: "30px", fontWeight: 800, color: "var(--accent)" }}>
                ₹{couponsEarned * 20}
              </div>
              <div style={{ fontSize: "12px", color: "var(--success)", fontWeight: 700 }}>
                {couponsEarned} voucher{couponsEarned === 1 ? "" : "s"} / mo
              </div>
            </div>
          </div>

          <span className="landing-float-chip top-left">UPI QR Ready</span>
          <span className="landing-float-chip top-right">Gemini AI</span>
          <span className="landing-float-chip bottom-right">+₹20 Unlocked</span>
        </div>
      </section>

      {/* 2. Stitch Section 1: How It Works */}
      <section className="stitch-section-wrap" id="how-it-works" aria-label="How It Works">
        <div className="stitch-section-title">
          <span className="stitch-pill">How It Works</span>
          <h2>Three simple steps to effortless protection</h2>
          <p>
            Turn your everyday UPI payments into automatic gadget coverage without changing how you
            spend.
          </p>
        </div>

        <div className="stitch-how-grid">
          <div className="stitch-how-card">
            <div className="stitch-card-top-row">
              <div className="stitch-svg-box">
                <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                  <path d="M3 7V5a2 2 0 0 1 2-2h2" />
                  <path d="M17 3h2a2 2 0 0 1 2 2v2" />
                  <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
                  <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
                  <rect width="10" height="10" x="7" y="7" rx="1" />
                </svg>
              </div>
              <span className="stitch-step-pill">Step 01</span>
            </div>
            <h3 style={{ fontSize: "19px", marginBottom: "8px", color: "var(--text)" }}>
              Scan &amp; Pay
            </h3>
            <p style={{ fontSize: "14px", color: "var(--text-muted)" }}>
              Scan any merchant QR code or enter a UPI ID using our fast camera scanner and keypad.
            </p>
          </div>

          <div className="stitch-how-card">
            <div className="stitch-card-top-row">
              <div className="stitch-svg-box">
                <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                  <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6" />
                  <path d="M12 12V3" />
                  <path d="m8 7 4-4 4 4" />
                  <rect width="20" height="3" x="2" y="9" rx="1" />
                </svg>
              </div>
              <span className="stitch-step-pill">Step 02</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "8px" }}>
              <h3 style={{ fontSize: "19px", color: "var(--text)" }}>Earn ₹20 Coupons</h3>
              <span className="stitch-saved-pill">+₹20 Saved</span>
            </div>
            <p style={{ fontSize: "14px", color: "var(--text-muted)" }}>
              Every ₹100+ transaction unlocks a ₹20 insurance coupon deposited straight into your
              savings wallet.
            </p>
          </div>

          <div className="stitch-how-card">
            <div className="stitch-card-top-row">
              <div className="stitch-svg-box">
                <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
              </div>
              <span className="stitch-step-pill">Step 03</span>
            </div>
            <h3 style={{ fontSize: "19px", marginBottom: "8px", color: "var(--text)" }}>
              AI Gadget Protection
            </h3>
            <p style={{ fontSize: "14px", color: "var(--text-muted)" }}>
              Redeem your accumulated balance for tailored smartphone and gadget coverage matched by
              Gemini AI.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Stitch Section 2: Core Features */}
      <section className="stitch-section-wrap" id="features" aria-label="Core Features">
        <div className="stitch-section-title">
          <span className="stitch-pill">Core Features</span>
          <h2>Built for speed, clarity, and peace of mind</h2>
          <p>
            Everything you need to pay seamlessly, track your rewards, and protect your devices in
            one place.
          </p>
        </div>

        <div className="stitch-feat-grid">
          <div className="stitch-feat-card">
            <div className="stitch-svg-box-sm" style={{ color: "var(--primary)" }}>
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                <rect width="7" height="7" x="3" y="3" rx="1" />
                <rect width="7" height="7" x="14" y="3" rx="1" />
                <rect width="7" height="7" x="3" y="14" rx="1" />
                <path d="M14 14h3v3h-3z" />
                <path d="M17 17h4v4h-4z" />
              </svg>
            </div>
            <h3 style={{ fontSize: "17px", color: "var(--text)" }}>Camera QR + Keypad</h3>
            <p style={{ fontSize: "14px", color: "var(--text-muted)" }}>
              Instant camera QR scanning paired with a responsive numeric keypad for quick manual
              entries.
            </p>
          </div>

          <div className="stitch-feat-card">
            <div className="stitch-svg-box-sm" style={{ color: "var(--accent)" }}>
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
            </div>
            <h3 style={{ fontSize: "17px", color: "var(--text)" }}>Paytm App &amp; Web Routing</h3>
            <p style={{ fontSize: "14px", color: "var(--text-muted)" }}>
              Seamlessly routes payments to your Paytm app on mobile or web checkout on desktop.
            </p>
          </div>

          <div className="stitch-feat-card">
            <div className="stitch-svg-box-sm" style={{ color: "var(--primary)" }}>
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                <path d="M12 2v20" />
                <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </svg>
            </div>
            <h3 style={{ fontSize: "17px", color: "var(--text)" }}>₹100→₹20 Milestone Rules</h3>
            <p style={{ fontSize: "14px", color: "var(--text-muted)" }}>
              Transparent reward logic that automatically credits ₹20 for every qualifying ₹100+
              scan.
            </p>
          </div>

          <div className="stitch-feat-card">
            <div className="stitch-svg-box-sm" style={{ color: "var(--accent)" }}>
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
                <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
                <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
              </svg>
            </div>
            <h3 style={{ fontSize: "17px", color: "var(--text)" }}>Insurance Savings Wallet</h3>
            <p style={{ fontSize: "14px", color: "var(--text-muted)" }}>
              Track your accumulated protection balance in real time with an append-only ledger.
            </p>
          </div>

          <div className="stitch-feat-card">
            <div className="stitch-svg-box-sm" style={{ color: "var(--primary)" }}>
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
              </svg>
            </div>
            <h3 style={{ fontSize: "17px", color: "var(--text)" }}>Gemini AI Plan Match</h3>
            <p style={{ fontSize: "14px", color: "var(--text-muted)" }}>
              Intelligent coverage recommendations tailored to your exact device model and savings
              pace.
            </p>
          </div>

          <div className="stitch-feat-card">
            <div className="stitch-svg-box-sm" style={{ color: "var(--accent)" }}>
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
                <path d="M12 18h.01" />
              </svg>
            </div>
            <h3 style={{ fontSize: "17px", color: "var(--text)" }}>Installable PWA</h3>
            <p style={{ fontSize: "14px", color: "var(--text-muted)" }}>
              Add InsureSave directly to your home screen for native-like speed without app store
              downloads.
            </p>
          </div>
        </div>
      </section>

      {/* 4. Stitch Section 3: Bottom CTA Banner */}
      <section className="stitch-cta-banner" aria-label="Get Started">
        <div style={{ maxWidth: "600px" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "5px 12px",
              borderRadius: "999px",
              background: "rgba(255,255,255,0.16)",
              border: "1px solid rgba(255,255,255,0.28)",
              marginBottom: "14px",
              fontSize: "13px",
              fontWeight: 700,
            }}
          >
            <BrandLogo size={22} />
            <span>InsureSave</span>
          </div>
          <h2 style={{ fontSize: "clamp(22px, 3vw, 30px)", lineHeight: 1.2, marginBottom: "8px" }}>
            Start turning everyday scans into gadget protection today.
          </h2>
          <p style={{ fontSize: "14px", opacity: 0.92 }}>
            Join smart spenders building automatic device coverage with every ₹100+ UPI payment.
          </p>
        </div>

        <div className="hero-actions">
          {user ? (
            <Link
              href="/scan-pay"
              className="btn"
              style={{ background: "#ffffff", color: "var(--accent)", fontWeight: 700 }}
            >
              Open Scan &amp; Pay
            </Link>
          ) : (
            <>
              <Link
                href="/register"
                className="btn"
                style={{ background: "#ffffff", color: "var(--accent)", fontWeight: 700 }}
              >
                Create Free Account
              </Link>
              <Link
                href="/login"
                className="btn"
                style={{
                  background: "rgba(255,255,255,0.16)",
                  color: "#ffffff",
                  border: "1px solid rgba(255,255,255,0.4)",
                }}
              >
                Sign In
              </Link>
            </>
          )}
        </div>
      </section>
    </AppShell>
  );
}
