"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { getCurrentUser, getWalletSummary, listPayments } from "@/lib/api";

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getCurrentUser(), getWalletSummary(), listPayments()])
      .then(([currentUser, walletData, paymentList]) => {
        if (!active) return;
        if (!currentUser) {
          router.replace("/login");
          return;
        }
        setUser(currentUser);
        setWallet(walletData);
        setPayments(Array.isArray(paymentList) ? paymentList : []);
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
          <Link href="/scan-pay" className="btn btn-primary">
            Scan &amp; Pay (Paytm)
          </Link>
          <Link href="/wallet" className="btn btn-secondary">
            Wallet &amp; Add Money
          </Link>
          <Link href="/profile" className="btn btn-secondary">
            Profile &amp; Security
          </Link>
          {user.role === "admin" && (
            <Link href="/admin" className="btn btn-secondary">
              Admin Console
            </Link>
          )}
        </div>
      </div>

      <div className="alert alert-info">
        <strong>Earn now. Protect later.</strong> Scan any UPI QR code, add money with the keypad,
        and pay via Paytm (Paytm app on phone or Paytm web on laptop) to earn Insurance Savings
        Wallet cashback.
      </div>

      <div className="grid-3" style={{ marginBottom: "22px" }}>
        <div className="card">
          <div className="stat-label">Available Wallet Balance</div>
          <div className="stat-value">
            ₹{wallet ? Number(wallet.available_balance_inr).toFixed(2) : "0.00"}
          </div>
          <div className="stat-sub">Ready for eligible premium discounts</div>
        </div>
        <div className="card">
          <div className="stat-label">Active ₹20 Coupons</div>
          <div className="stat-value">
            {wallet ? wallet.active_coupons_count || 0 : 0}
          </div>
          <div className="stat-sub">
            Milestone: ₹{wallet ? Number(wallet.milestone_progress_inr || 0).toFixed(0) : "0"}/₹100{" "}
            ·{" "}
            <Link href="/wallet" style={{ color: "var(--primary)", fontWeight: 600 }}>
              View coupons &rarr;
            </Link>
          </div>
        </div>
        <div className="card">
          <div className="stat-label">Scan &amp; Pay Transactions</div>
          <div className="stat-value">{payments.length}</div>
          <div className="stat-sub">
            <Link href="/scan-pay" style={{ color: "var(--primary)", fontWeight: 600 }}>
              Open camera scanner &rarr;
            </Link>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: "22px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "12px",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <h2 style={{ fontSize: "18px" }}>Recent Scan &amp; Pay Transactions</h2>
          <Link href="/scan-pay" className="btn btn-primary btn-sm">
            + New Scan &amp; Pay
          </Link>
        </div>

        {payments.length === 0 ? (
          <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
            No payments yet. Click <strong>Scan &amp; Pay (Paytm)</strong> to scan a QR code and
            pay.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Payee</th>
                  <th>Amount</th>
                  <th>Cashback</th>
                  <th>Channel</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {payments.slice(0, 8).map((txn) => (
                  <tr key={txn.id}>
                    <td style={{ fontFamily: "monospace", fontSize: "12px" }}>{txn.order_id}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{txn.payee_name}</div>
                      <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                        {txn.payee_vpa}
                      </div>
                    </td>
                    <td>₹{Number(txn.amount_inr).toFixed(2)}</td>
                    <td style={{ color: "var(--success)", fontWeight: 600 }}>
                      +₹{Number(txn.cashback_inr).toFixed(2)}
                    </td>
                    <td>{txn.channel === "paytm_app" ? "Paytm App" : "Paytm Web"}</td>
                    <td>
                      <span
                        className={`badge ${
                          txn.status === "success"
                            ? "badge-active"
                            : txn.status === "failed"
                              ? "badge-inactive"
                              : "badge-customer"
                        }`}
                      >
                        {txn.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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
