"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import BrandLogo from "@/components/BrandLogo";
import { getCurrentUser, getStoredToken } from "@/lib/api";

const TIMELINE_STEPS = [
  {
    num: "01",
    title: "Capture & Pay",
    desc: "Scan any UPI QR with your camera, enter the amount on the keypad, and launch Paytm directly.",
  },
  {
    num: "02",
    title: "Rollover Milestones",
    desc: "Every verified payment advances your ₹100 milestone meter and unlocks a ₹20 insurance voucher.",
  },
  {
    num: "03",
    title: "AI-Matched Coverage",
    desc: "Answer a short gadget form and apply up to 5 stacked vouchers toward your ideal plan.",
  },
];

const SPEND_PRESETS = [200, 500, 1000, 2000];

const FEATURES = [
  {
    title: "Camera QR Scan & Keypad",
    desc: "Scan merchant QRs with your phone or laptop camera, add the amount on the keypad, and pay in seconds.",
  },
  {
    title: "Direct Paytm App & Web",
    desc: "Opens the Paytm app directly on mobile phones and redirects smoothly to Paytm web on laptops.",
  },
  {
    title: "₹100 Spend → ₹20 Coupon",
    desc: "Every ₹100 of verified Paytm payments unlocks a ₹20 Gadget Insurance Coupon with automatic rollover.",
  },
  {
    title: "Insurance Savings Wallet",
    desc: "Add money anytime, track every reward credit in an append-only ledger, and redeem when ready.",
  },
  {
    title: "Gemini AI Plan Advisor",
    desc: "Answer a quick gadget questionnaire to get personalized plan recommendations and clear exclusions.",
  },
  {
    title: "Installable Mobile PWA",
    desc: "Install InsureSave on your phone home screen for fast, app-like access with 24/7 AI support.",
  },
];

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
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px", flexWrap: "wrap" }}>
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

      {/* 2. Clean 3-Step Flow */}
      <section className="landing-timeline" aria-label="How It Works">
        {TIMELINE_STEPS.map((step) => (
          <div key={step.num} className="landing-timeline-step">
            <span className="landing-node">{step.num}</span>
            <h2 style={{ fontSize: "18px", marginBottom: "6px", color: "var(--text)" }}>
              {step.title}
            </h2>
            <p style={{ fontSize: "14px", color: "var(--text-muted)" }}>{step.desc}</p>
          </div>
        ))}
      </section>

      {/* 3. Clear & Meaningful Features Section */}
      <section className="stitch-section" aria-label="Key Features">
        <div className="stitch-section-head">
          <h2>Everything you need to scan, save, and protect</h2>
          <p>Simple, mobile-first tools built around everyday UPI payments.</p>
        </div>
        <div className="landing-editorial-grid">
          {FEATURES.map((feat) => (
            <div key={feat.title} className="landing-editorial-item">
              <h3 style={{ fontSize: "16px", marginBottom: "4px", color: "var(--accent)" }}>
                {feat.title}
              </h3>
              <p style={{ fontSize: "14px", color: "var(--text-muted)" }}>{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Clear CTA Section */}
      <section className="stitch-cta-banner" aria-label="Get Started">
        <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
          <BrandLogo size={42} />
          <div>
            <h2 style={{ fontSize: "22px", marginBottom: "4px" }}>
              Ready to build your gadget protection reserve?
            </h2>
            <p style={{ fontSize: "14px", opacity: 0.92 }}>
              Join InsureSave for free — earn ₹20 coupons on ₹100 Paytm scans and insure later.
            </p>
          </div>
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
                  border: "1px solid rgba(255,255,255,0.35)",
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
