"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { getCurrentUser } from "@/lib/api";

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((currentUser) => {
        if (!active) return;
        if (!currentUser) {
          router.replace("/login");
          return;
        }
        setUser(currentUser);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) {
          router.replace("/login");
        } else {
          setError(err.message || "Unable to load your dashboard.");
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [router]);

  if (error) {
    return (
      <AppShell>
        <div className="alert alert-error">{error}</div>
      </AppShell>
    );
  }

  if (loading || !user) {
    return (
      <AppShell>
        <div className="card">Loading your dashboard...</div>
      </AppShell>
    );
  }

  return (
    <AppShell user={user} onLoggedOut={() => setUser(null)}>
      <div className="page-header">
        <div>
          <h1>Welcome, {user.full_name}</h1>
          <p>
            Signed in as <strong>{user.email}</strong>{" "}
            <span className={`badge badge-${user.role}`}>{user.role}</span>
          </p>
        </div>
        <div className="hero-actions">
          <Link href="/profile" className="btn btn-secondary">
            Profile &amp; Security
          </Link>
          {user.role === "admin" && (
            <Link href="/admin" className="btn btn-primary">
              Admin Console
            </Link>
          )}
        </div>
      </div>

      <div className="alert alert-info">
        <strong>Earn now. Protect later.</strong> Cashback earning and insurance purchasing are
        separate activities — you can build your Insurance Savings Wallet before choosing any gadget
        plan.
      </div>

      <div className="grid-3" style={{ marginBottom: "22px" }}>
        <div className="card">
          <div className="stat-label">Available Wallet Balance</div>
          <div className="stat-value">₹0.00</div>
          <div className="stat-sub">Ready for eligible premium discounts</div>
        </div>
        <div className="card">
          <div className="stat-label">Pending Cashback</div>
          <div className="stat-value">₹0.00</div>
          <div className="stat-sub">Awaiting verified partner settlement</div>
        </div>
        <div className="card">
          <div className="stat-label">Gadgets / Active Policies</div>
          <div className="stat-value">0 / 0</div>
          <div className="stat-sub">Gadget &amp; policy modules coming next</div>
        </div>
      </div>

      <div className="card">
        <h2 style={{ fontSize: "18px", marginBottom: "10px" }}>Account Snapshot</h2>
        <div className="grid-2">
          <div>
            <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>Account ID</p>
            <p style={{ fontFamily: "monospace", fontSize: "13px" }}>{user.id}</p>
          </div>
          <div>
            <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>Phone</p>
            <p>{user.phone || "Not provided"}</p>
          </div>
          <div>
            <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>Last Login</p>
            <p>
              {user.last_login_at
                ? new Date(user.last_login_at).toLocaleString()
                : "Current session"}
            </p>
          </div>
          <div>
            <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>Account Status</p>
            <span className={`badge ${user.is_active ? "badge-active" : "badge-inactive"}`}>
              {user.is_active ? "Active" : "Deactivated"}
            </span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
