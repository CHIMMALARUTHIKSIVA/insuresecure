"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import AppShell from "@/components/AppShell";
import {
  addWalletMoney,
  getCachedApiData,
  getCachedUser,
  getCouponsOverview,
  getCurrentUser,
  getWalletSummary,
  redeemCoupon,
} from "@/lib/api";

const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"];
const QUICK_AMOUNTS = [100, 500, 1000, 2000];

const WALLET_TABS = [
  { id: "add-money", label: "Add Money" },
  { id: "coupons", label: "My ₹20 Coupons" },
  { id: "ledger", label: "Wallet Ledger" },
];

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
  const [user, setUser] = useState(() => getCachedUser());
  const [wallet, setWallet] = useState(() => getCachedApiData("/api/v1/wallet/me"));
  const [couponsData, setCouponsData] = useState(() => getCachedApiData("/api/v1/wallet/coupons"));
  const [loading, setLoading] = useState(() => !getCachedUser());
  const [deviceType, setDeviceType] = useState("desktop");

  const [activeTab, setActiveTab] = useState("add-money");
  const [couponFilter, setCouponFilter] = useState("all");
  const [ledgerFilter, setLedgerFilter] = useState("all");
  const [ledgerSearch, setLedgerSearch] = useState("");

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
        `Redeemed ${redeemed.coupon_code} (₹${Number(redeemed.amount_inr).toFixed(2)}) toward Gadget Insurance!`
      );
    } catch (err) {
      setError(err.message || "Unable to redeem coupon.");
    } finally {
      setRedeemingId("");
    }
  }

  const coupons = couponsData?.coupons || [];
  const ledger = wallet?.recent_ledger || [];

  const filteredCoupons = useMemo(() => {
    if (couponFilter === "all") return coupons;
    return coupons.filter((c) => c.status === couponFilter);
  }, [coupons, couponFilter]);

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return ledger.filter((entry) => {
      if (ledgerFilter === "credit" && entry.entry_type === "redeem") return false;
      if (ledgerFilter === "redeem" && entry.entry_type !== "redeem") return false;
      if (!q) return true;
      return (
        (entry.description || "").toLowerCase().includes(q) ||
        (entry.reference_id || "").toLowerCase().includes(q)
      );
    });
  }, [ledger, ledgerFilter, ledgerSearch]);

  if (loading || !user) {
    return (
      <AppShell>
        <div className="card">Loading your InsureSave Wallet...</div>
      </AppShell>
    );
  }

  const numericAmount = Number.parseFloat(amountInput) || 0;
  const progressInr = Number(couponsData?.milestone_progress_inr ?? wallet?.milestone_progress_inr ?? 0);
  const remainingInr = Number(
    couponsData?.next_coupon_remaining_inr ?? wallet?.next_coupon_remaining_inr ?? 100
  );
  const progressPct = Math.min(100, Math.max(0, (progressInr / 100) * 100));

  return (
    <AppShell user={user} onLoggedOut={() => setUser(null)}>
      {/* Header: Title on left, Scan & Pay aligned to the right (no Dashboard button) */}
      <div className="wallet-page-header">
        <div>
          <h1>InsureSave Wallet &amp; ₹20 Coupons</h1>
          <p>
            Every ₹100 of verified Paytm Scan &amp; Pay unlocks a ₹20 Gadget Insurance Coupon.
          </p>
        </div>
        <Link href="/scan-pay" className="btn btn-primary">
          Scan &amp; Pay
        </Link>
      </div>

      {/* Paytm-styled Interactive Wallet Hero + Stats */}
      <section className="wallet-hero-grid" aria-label="Wallet summary">
        <div className="card wallet-balance-hero">
          <div className="wallet-balance-top">
            <div>
              <span className="wallet-hero-label">Available Wallet Balance</span>
              <div className="wallet-hero-amount">
                ₹{wallet ? Number(wallet.available_balance_inr).toFixed(2) : "0.00"}
              </div>
              <span className="wallet-hero-sub">Ready for instant policy claims &amp; savings</span>
            </div>
            <div className="wallet-hero-actions">
              <button
                type="button"
                className="btn wallet-hero-btn-light btn-sm"
                onClick={() => setActiveTab("add-money")}
              >
                + Add Money
              </button>
              <Link href="/policy" className="btn wallet-hero-btn-outline btn-sm">
                Claim Policy
              </Link>
            </div>
          </div>

          {/* ₹100 Milestone Progress inside Hero */}
          <div className="wallet-milestone-box">
            <div className="wallet-milestone-head">
              <span>₹100 Paytm Scan &amp; Pay Milestone</span>
              <strong>₹{progressInr.toFixed(2)} / ₹100.00</strong>
            </div>
            <div
              className="wallet-milestone-track"
              role="progressbar"
              aria-valuenow={Math.round(progressPct)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="₹100 Paytm milestone progress"
            >
              <div className="wallet-milestone-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <span className="wallet-milestone-note">
              Pay ₹{remainingInr.toFixed(2)} more via Scan &amp; Pay to unlock your next ₹20 coupon.
            </span>
          </div>
        </div>

        <div className="wallet-side-stats">
          <button
            type="button"
            className="card wallet-stat-card"
            onClick={() => setActiveTab("coupons")}
          >
            <div className="stat-label">Active ₹20 Coupons</div>
            <div className="stat-value">{couponsData?.active_coupons_count ?? 0}</div>
            <div className="stat-sub">
              Rewards earned: ₹{wallet ? Number(wallet.total_earned_inr).toFixed(2) : "0.00"}
            </div>
          </button>

          <button
            type="button"
            className="card wallet-stat-card"
            onClick={() => setActiveTab("ledger")}
          >
            <div className="stat-label">Total Redeemed</div>
            <div className="stat-value">
              ₹{wallet ? Number(wallet.total_redeemed_inr).toFixed(2) : "0.00"}
            </div>
            <div className="stat-sub">Applied toward gadget policies</div>
          </button>
        </div>
      </section>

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

      {/* Accessible Interactive Tab Bar */}
      <div className="wallet-tabs-bar" role="tablist" aria-label="Wallet sections">
        {WALLET_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`wallet-tab-btn ${isActive ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span>{tab.label}</span>
              {tab.id === "coupons" && (
                <span className="wallet-tab-count">{coupons.length}</span>
              )}
              {tab.id === "ledger" && (
                <span className="wallet-tab-count">{ledger.length}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Panel: Add Money */}
      {activeTab === "add-money" && (
        <section className="card wallet-panel" role="tabpanel" aria-label="Add Money">
          <div className="wallet-add-grid">
            <div>
              <h2 style={{ fontSize: "20px", marginBottom: "6px" }}>Add Money to Wallet</h2>
              <p style={{ fontSize: "14px", color: "var(--text-muted)", marginBottom: "14px" }}>
                Use quick amount chips or the keypad to top up your InsureSave Wallet.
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

                <div className="form-group">
                  <label htmlFor="wallet-method">Funding Method</label>
                  <select
                    id="wallet-method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  >
                    <option value="paytm">Paytm UPI (App / Web)</option>
                    <option value="upi">UPI</option>
                    <option value="test_mode">Instant Top-up</option>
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
                <div className="wallet-topup-ref">
                  <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "6px" }}>
                    Reference: {lastTopup.reference_id}
                  </div>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <a href={lastTopup.paytm_deeplink} className="btn btn-secondary btn-sm">
                      Open Paytm App
                    </a>
                    <a
                      href={lastTopup.desktop_redirect_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                    >
                      Open Paytm Web
                    </a>
                  </div>
                </div>
              )}
            </div>

            <div>
              <h3 style={{ fontSize: "15px", marginBottom: "10px", color: "var(--text-muted)" }}>
                Amount Keypad
              </h3>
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
            </div>
          </div>
        </section>
      )}

      {/* Tab Panel: My ₹20 Coupons */}
      {activeTab === "coupons" && (
        <section className="card wallet-panel" role="tabpanel" aria-label="My ₹20 Coupons">
          <div className="wallet-panel-head">
            <div>
              <h2 style={{ fontSize: "20px" }}>My ₹20 Insurance Coupons</h2>
              <p style={{ fontSize: "14px", color: "var(--text-muted)" }}>
                Redeem active coupons directly into your wallet balance.
              </p>
            </div>
            <div className="wallet-filter-pills" role="group" aria-label="Filter coupons">
              {["all", "active", "redeemed"].map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`chip-btn ${couponFilter === status ? "active" : ""}`}
                  onClick={() => setCouponFilter(status)}
                >
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {filteredCoupons.length === 0 ? (
            <div className="profile-insurance-empty">
              <p>
                No {couponFilter === "all" ? "" : couponFilter} coupons found. Complete ₹100 in
                Paytm Scan &amp; Pay transactions to unlock ₹20 Insurance Coupons!
              </p>
              <Link href="/scan-pay" className="btn btn-primary btn-sm">
                Go to Scan &amp; Pay
              </Link>
            </div>
          ) : (
            <div className="wallet-coupon-grid">
              {filteredCoupons.map((coupon) => (
                <article key={coupon.id} className="wallet-coupon-card">
                  <div className="wallet-coupon-top">
                    <span className="wallet-coupon-code">{coupon.coupon_code}</span>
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
                  <h3>
                    ₹{Number(coupon.amount_inr).toFixed(2)} — {coupon.title}
                  </h3>
                  <p className="wallet-coupon-meta">
                    Expires {new Date(coupon.expires_at).toLocaleDateString("en-IN")}
                    {coupon.payment_order_id ? ` · Order ${coupon.payment_order_id}` : ""}
                  </p>
                  {coupon.status === "active" && (
                    <div className="wallet-coupon-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={redeemingId === coupon.id}
                        onClick={() => handleRedeemCoupon(coupon)}
                      >
                        {redeemingId === coupon.id ? "Redeeming..." : "Redeem ₹20"}
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab Panel: Wallet Ledger */}
      {activeTab === "ledger" && (
        <section className="card wallet-panel" role="tabpanel" aria-label="Wallet Ledger">
          <div className="wallet-panel-head">
            <div>
              <h2 style={{ fontSize: "20px" }}>Wallet Ledger</h2>
              <p style={{ fontSize: "14px", color: "var(--text-muted)" }}>
                Track all wallet credits, cashback unlocks, and policy redemptions.
              </p>
            </div>
            <div className="wallet-ledger-controls">
              <input
                type="search"
                className="input"
                style={{ maxWidth: "240px" }}
                placeholder="Search description or ref..."
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                aria-label="Search wallet ledger"
              />
              <div className="wallet-filter-pills" role="group" aria-label="Filter ledger entries">
                {[
                  { id: "all", label: "All" },
                  { id: "credit", label: "Credits" },
                  { id: "redeem", label: "Redeems" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`chip-btn ${ledgerFilter === f.id ? "active" : ""}`}
                    onClick={() => setLedgerFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredLedger.length === 0 ? (
            <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
              No matching wallet entries found.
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
                  {filteredLedger.map((entry) => (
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
        </section>
      )}
    </AppShell>
  );
}
