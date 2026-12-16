"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { getCurrentUser } from "@/lib/api";

export default function LandingPage() {
  const [user, setUser] = useState(null);

  useEffect(() => {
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

  return (
    <AppShell user={user} onLoggedOut={() => setUser(null)}>
      <section className="hero-grid">
        <div className="card">
          <span className="hero-badge">Earn now. Protect later.</span>
          <h1 className="hero-title">
            Turn everyday transaction rewards into future gadget protection.
          </h1>
          <p className="hero-subtitle">
            InsureSave helps customers earn cashback from eligible recharges, utility bills, and
            online shopping, store rewards in a dedicated Insurance Savings Wallet, and apply
            eligible rewards later to reduce gadget-insurance premiums.
          </p>

          <div className="alert alert-info">
            <strong>Important:</strong> Cashback earning and insurance purchasing are separate
            activities. Customers do not need to buy insurance to earn cashback.
          </div>

          <div className="hero-actions">
            {user ? (
              <>
                <Link href="/dashboard" className="btn btn-primary">
                  Open Dashboard
                </Link>
                <Link href="/profile" className="btn btn-secondary">
                  Manage Profile
                </Link>
              </>
            ) : (
              <>
                <Link href="/register" className="btn btn-primary">
                  Create Customer Account
                </Link>
                <Link href="/login" className="btn btn-secondary">
                  Sign In
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="card">
          <h2 style={{ fontSize: "20px", marginBottom: "8px" }}>Authentication &amp; Access</h2>
          <p style={{ fontSize: "14px", color: "var(--text-muted)", marginBottom: "14px" }}>
            Connected directly to the InsureSave FastAPI backend.
          </p>
          <div className="feature-list">
            <div className="feature-item">
              <h3>Customer Registration</h3>
              <p>
                Email, password strength checks, optional phone number, and automatic{" "}
                <code>customer</code> role assignment.
              </p>
            </div>
            <div className="feature-item">
              <h3>JWT + HttpOnly Cookie Login</h3>
              <p>
                Signed access tokens paired with server-side token revocation on logout.
              </p>
            </div>
            <div className="feature-item">
              <h3>Profile &amp; Role-Based Controls</h3>
              <p>
                Self-service profile updates, password rotation, and admin-only audit visibility.
              </p>
            </div>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
