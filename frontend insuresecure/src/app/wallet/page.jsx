"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import {
  addWalletMoney,
  getCouponsOverview,
  getCurrentUser,
  getWalletSummary,
  redeemCoupon,
} from "@/lib/api";

const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"];
const QUICK_AMOUNTS = [100, 500, 1000, 2000];

function detectDeviceType() {
  if (typeof navigator === "undefined") {
    return "desktop";
  }
  const ua = navigator.userAgent || "";
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)
    ? "mobile"
    : "desktop";
}

export default function WalletPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [couponsData, setCouponsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deviceType, setDeviceType] = useState("desktop");

  const [amountInput, setAmountInput] = useState("500");
  const [paymentMethod, setPaymentMethod] = useState("paytm");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [redeemingId, setRedeemingId] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [lastTopup, setLastTopup] = useState(null);

  useEffect(() => {
    setDeviceType(detectDeviceType());
    let active = true;
    Promise.all([getCurrentUser(), getWalletSummary(), getCouponsOverview()])
      .then(([currentUser, walletData, couponsOverview]) => {
        if (!active) return;
        if (!currentUser) {
          router.replace("/login");
          return;
        }
        setUser(currentUser);
        setWallet(walletData);
        setCouponsData(couponsOverview);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) {
          router.replace("/login");
        } else {
          setError(err.message || "Unable to load your wallet.");
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [router]);

  function handleKeypadPress(key) {
    setError("");
    if (key === "⌫") {
      setAmountInput((prev) => (prev.length <= 1 ? "0" : prev.slice(0, -1)));
      return;
    }
    if (key === ".") {
      setAmountInput((prev) => (prev.includes(".") ? prev : `${prev}.`));
      return;
    }
    setAmountInput((prev) => {
      if (prev === "0") {
        return key;
      }
      const [, decimals] = prev.split(".");
      if (decimals !== undefined && decimals.length >= 2) {
        return prev;
      }
      if (prev.length >= 8) {
        return prev;
      }
      return `${prev}${key}`;
    });
  }

  function handleQuickAdd(delta) {
    setError("");
    setAmountInput((prev) => {
      const current = Number.parseFloat(prev) || 0;
      const next = Math.min(current + delta, 100000);
      return Number.isInteger(next) ? String(next) : next.toFixed(2);
    });
  }

  async function handleAddMoney(e) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    const numericAmount = Number.parseFloat(amountInput);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Please enter an amount greater than ₹0.00.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await addWalletMoney({
        amount: numericAmount.toFixed(2),
        payment_method: paymentMethod,
        note: note.trim() || null,
        device_type: deviceType,
      });
      setWallet(result.wallet);
      setLastTopup(result);
      setSuccessMsg(result.message);
      setNote("");
    } catch (err) {
      setError(err.message || "Unable to add money to wallet.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRedeemCoupon(coupon) {
    setError("");
    setSuccessMsg("");
    setRedeemingId(coupon.id);
    try {
      const redeemed = await redeemCoupon(coupon.id);
      const [freshWallet, freshCoupons] = await Promise.all([
        getWalletSummary(),
        getCouponsOverview(),
      ]);
      setWallet(freshWallet);
      setCouponsData(freshCoupons);
      setSuccessMsg(
        `Redeemed ${redeemed.coupon_code} (₹${Number(redeemed.amount_inr).toFixed(2)}) toward Gadget Insurance!`,
      );
    } catch (err) {
      setError(err.message || "Unable to redeem coupon.");
    } finally {
      setRedeemingId("");
    }
  }

  if (loading || !user) {
    return (
      <AppShell>
        <div className="card">Loading your InsureSave Wallet...</div>
      </AppShell>
    );
  }

  const numericAmount = Number.parseFloat(amountInput) || 0;
  const ledger = wallet?.recent_ledger || [];
  const coupons = couponsData?.coupons || [];
  const rules = couponsData?.rules || [];
  const progressInr = Number(couponsData?.milestone_progress_inr ?? wallet?.milestone_progress_inr ?? 0);
  const remainingInr = Number(
    couponsData?.next_coupon_remaining_inr ?? wallet?.next_coupon_remaining_inr ?? 100,
  );
  const progressPct = Math.min(100, Math.max(0, (progressInr / 100) * 100));

  return (
    <AppShell user={user} onLoggedOut={() => setUser(null)}>
      <div className="page-header">
        <div>
          <h1>InsureSave Wallet &amp; ₹20 Coupons</h1>
          <p>
            Every ₹100 of verified Paytm Scan &amp; Pay unlocks a ₹20 Gadget Insurance Coupon.
          </p>
        </div>
        <div className="hero-actions">
          <Link href="/scan-pay" className="btn btn-primary">
            Scan &amp; Pay
          </Link>
          <Link href="/dashboard" className="btn btn-secondary">
            &larr; Dashboard
          </Link>
        </div>
      </div>

      <div className="grid-3" style={{ marginBottom: "22px" }}>
        <div className="card">
          <div className="stat-label">Available Wallet Balance</div>
          <div className="stat-value">
            ₹{wallet ? Number(wallet.available_balance_inr).toFixed(2) : "0.00"}
          </div>
          <div className="stat-sub">Available for insurance &amp; savings</div>
        </div>
        <div className="card">
          <div className="stat-label">Active ₹20 Coupons</div>
          <div className="stat-value">{couponsData?.active_coupons_count ?? 0}</div>
          <div className="stat-sub">
            Total coupon rewards: ₹{wallet ? Number(wallet.total_earned_inr).toFixed(2) : "0.00"}
          </div>
        </div>
        <div className="card">
          <div className="stat-label">Total Redeemed</div>
          <div className="stat-value">
            ₹{wallet ? Number(wallet.total_redeemed_inr).toFixed(2) : "0.00"}
          </div>
          <div className="stat-sub">Applied towards gadget policies</div>
        </div>
      </div>

      {/* ₹100 Paytm Milestone Progress */}
      <div className="card" style={{ marginBottom: "22px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
            marginBottom: "8px",
          }}
        >
          <h2 style={{ fontSize: "17px" }}>₹100 Paytm Payment Milestone</h2>
          <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--primary)" }}>
            ₹{progressInr.toFixed(2)} / ₹100.00
          </span>
        </div>
        <div
          style={{
            width: "100%",
            height: "12px",
            borderRadius: "999px",
            background: "var(--border)",
            overflow: "hidden",
            marginBottom: "8px",
          }}
        >
          <div
            style={{
              width: `${progressPct}%`,
              height: "100%",
              background: "linear-gradient(90deg, #0f766e, #14b8a6)",
              transition: "width 0.25s ease",
            }}
          />
        </div>
        <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>
          Pay <strong>₹{remainingInr.toFixed(2)}</strong> more via Paytm Scan &amp; Pay to unlock
          your next <strong>₹20 Gadget Insurance Coupon</strong>.
        </p>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="alert alert-success" role="status">
          {successMsg}
        </div>
      )}

      {/* Coupons + Rules */}
      <div className="scan-grid" style={{ marginBottom: "22px" }}>
        <div className="card">
          <h2 style={{ fontSize: "18px", marginBottom: "10px" }}>My ₹20 Insurance Coupons</h2>
          {coupons.length === 0 ? (
            <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
              No coupons yet. Complete ₹100 in Paytm Scan &amp; Pay transactions to unlock your
              first ₹20 Insurance Coupon!
            </p>
          ) : (
            <div style={{ display: "grid", gap: "10px" }}>
              {coupons.map((coupon) => (
                <div
                  key={coupon.id}
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: "12px",
                    padding: "12px 14px",
                    background: "var(--surface-muted)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span
                        style={{
                          fontFamily: "monospace",
                          fontWeight: 800,
                          fontSize: "14px",
                          color: "var(--primary)",
                        }}
                      >
                        {coupon.coupon_code}
                      </span>
                      <span
                        className={`badge ${
                          coupon.status === "active"
                            ? "badge-active"
                            : coupon.status === "redeemed"
                              ? "badge-customer"
                              : "badge-inactive"
                        }`}
                      >
                        {coupon.status}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: "14px", marginTop: "2px" }}>
                      ₹{Number(coupon.amount_inr).toFixed(2)} — {coupon.title}
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                      Expires {new Date(coupon.expires_at).toLocaleDateString()}
                      {coupon.payment_order_id ? ` · Order ${coupon.payment_order_id}` : ""}
                    </div>
                  </div>
                  {coupon.status === "active" && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={redeemingId === coupon.id}
                      onClick={() => handleRedeemCoupon(coupon)}
                    >
                      {redeemingId === coupon.id ? "Redeeming..." : "Redeem ₹20"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h2 style={{ fontSize: "18px", marginBottom: "10px" }}>Insurance Coupon Rules</h2>
          <div style={{ display: "grid", gap: "10px" }}>
            {rules.map((rule, index) => (
              <div
                key={rule.code}
                style={{
                  borderLeft: "3px solid var(--primary)",
                  paddingLeft: "10px",
                }}
              >
                <div style={{ fontWeight: 700, fontSize: "14px" }}>
                  {index + 1}. {rule.title}
                </div>
                <div style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                  {rule.description}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Add Money + Ledger */}
      <div className="scan-grid">
        <div className="card">
          <h2 style={{ fontSize: "18px", marginBottom: "8px" }}>Add Money to Wallet</h2>
          <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "12px" }}>
            Use the keypad or quick chips to top up your InsureSave Wallet.
          </p>

          <form onSubmit={handleAddMoney}>
            <div className="amount-display">
              <div style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "4px" }}>
                Top-up Amount (INR)
              </div>
              <div className="amount-display-value">₹{amountInput}</div>
            </div>

            <div className="quick-chips">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  className="chip-btn"
                  onClick={() => handleQuickAdd(amt)}
                >
                  +₹{amt}
                </button>
              ))}
              <button
                type="button"
                className="chip-btn"
                onClick={() => setAmountInput("0")}
              >
                Clear
              </button>
            </div>

            <div className="keypad-grid" role="group" aria-label="Wallet amount keypad">
              {KEYPAD_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  className="keypad-btn"
                  onClick={() => handleKeypadPress(key)}
                >
                  {key}
                </button>
              ))}
            </div>

            <div className="form-group">
              <label htmlFor="wallet-method">Funding Method</label>
              <select
                id="wallet-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="paytm">Paytm (App on Phone / Web on Laptop)</option>
                <option value="upi">UPI</option>
                <option value="test_mode">Instant Prototype Top-up</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="wallet-note">Note (optional)</label>
              <input
                id="wallet-note"
                type="text"
                placeholder="e.g. Gadget protection savings"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <button
              type="submit"
              className="paytm-btn"
              disabled={submitting || numericAmount <= 0}
            >
              {submitting ? "Adding Money..." : `Add ₹${numericAmount.toFixed(2)} to Wallet`}
            </button>
          </form>

          {lastTopup && (
            <div
              style={{
                marginTop: "14px",
                padding: "12px",
                borderRadius: "10px",
                border: "1px solid var(--border)",
                background: "var(--surface-muted)",
              }}
            >
              <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "6px" }}>
                Reference: {lastTopup.reference_id}
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <a href={lastTopup.paytm_deeplink} className="btn btn-secondary btn-sm">
                  Open Paytm App (Phone)
                </a>
                <a
                  href={lastTopup.desktop_redirect_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                >
                  Open Paytm Web (Laptop)
                </a>
              </div>
            </div>
          )}
        </div>

        <div className="card">
          <h2 style={{ fontSize: "18px", marginBottom: "10px" }}>Wallet Ledger</h2>
          {ledger.length === 0 ? (
            <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
              No wallet entries yet. Add money or complete ₹100 in Paytm Scan &amp; Pay to see
              entries here.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Details</th>
                    <th>Amount</th>
                    <th>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.map((entry) => (
                    <tr key={entry.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{entry.description}</div>
                        <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                          {entry.reference_id || entry.entry_type} ·{" "}
                          {new Date(entry.created_at).toLocaleString()}
                        </div>
                      </td>
                      <td
                        style={{
                          color: entry.entry_type === "redeem" ? "var(--danger)" : "var(--success)",
                          fontWeight: 700,
                        }}
                      >
                        {entry.entry_type === "redeem" ? "-" : "+"}₹
                        {Number(entry.amount_inr).toFixed(2)}
                      </td>
                      <td>₹{Number(entry.balance_after_inr).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
