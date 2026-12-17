"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import {
  addWalletMoney,
  changePassword,
  deleteRegisteredDevice,
  getCachedApiData,
  getCachedUser,
  getCurrentUser,
  getMyPolicies,
  getRegisteredDevices,
  getWalletSummary,
  logoutUser,
  updateProfile,
} from "@/lib/api";
import { validatePasswordStrength } from "@/lib/validation";

function getAvatarStorageKey(user) {
  return `insuresave_avatar_${user?.id || user?.email || "user"}`;
}

function formatPaymentMethodLabel(raw) {
  if (!raw) return "Manual Pay";
  const map = {
    upi: "UPI",
    upi_autopay: "UPI (Auto-Pay)",
    card: "Card",
    card_autopay: "Card (Auto-Pay)",
    netbanking: "NetBanking",
    netbanking_autopay: "NetBanking (Auto-Pay)",
    paytm: "Paytm",
    paytm_autopay: "Paytm (Auto-Pay)",
  };
  return map[raw] || raw.replace(/_/g, " ");
}

function getInitials(name, email) {
  const source = (name || email || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

const SIDEBAR_TABS = [
  { id: "my-insurance", label: "My Insurance" },
  { id: "wallet", label: "Wallet & Add Balance" },
  { id: "personal-details", label: "Personal Details" },
  { id: "devices", label: "Registered Devices" },
  { id: "change-password", label: "Change Password" },
];

const QUICK_ADD_AMOUNTS = [100, 500, 1000, 2000];

export default function ProfilePage() {
  const router = useRouter();
  const cached = getCachedUser();
  const [user, setUser] = useState(cached);
  const [wallet, setWallet] = useState(() => getCachedApiData("/api/v1/wallet/me"));
  const [myPolicies, setMyPolicies] = useState(
    () => getCachedApiData("/api/v1/policies/my")?.policies || []
  );
  const [devices, setDevices] = useState(
    () => getCachedApiData("/api/v1/devices")?.devices || []
  );
  const [loading, setLoading] = useState(!cached);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [activeTab, setActiveTab] = useState("my-insurance");

  const [profileForm, setProfileForm] = useState({
    full_name: cached?.full_name || "",
    phone: cached?.phone || "",
  });
  const [profileMsg, setProfileMsg] = useState({ type: "", text: "" });
  const [savingProfile, setSavingProfile] = useState(false);

  const [addAmount, setAddAmount] = useState("500");
  const [addMethod, setAddMethod] = useState("paytm");
  const [paytmUpiId, setPaytmUpiId] = useState("");
  const [paytmMobile, setPaytmMobile] = useState("");
  const [cardHolderName, setCardHolderName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [walletMsg, setWalletMsg] = useState({ type: "", text: "" });
  const [addingBalance, setAddingBalance] = useState(false);

  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [pwForm, setPwForm] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [pwMsg, setPwMsg] = useState({ type: "", text: "" });
  const [savingPw, setSavingPw] = useState(false);
  const [signOutModalOpen, setSignOutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [deletingDeviceId, setDeletingDeviceId] = useState("");
  const [deviceMsg, setDeviceMsg] = useState({ type: "", text: "" });

  useEffect(() => {
    let active = true;
    Promise.all([getCurrentUser(), getWalletSummary(), getMyPolicies(), getRegisteredDevices()])
      .then(([currentUser, walletData, policiesData, devicesData]) => {
        if (!active) return;
        if (!currentUser) {
          router.replace("/login");
          return;
        }
        setUser(currentUser);
        setWallet(walletData);
        setMyPolicies(policiesData?.policies || []);
        setDevices(devicesData?.devices || []);
        setProfileForm({
          full_name: currentUser.full_name || "",
          phone: currentUser.phone || "",
        });
        if (typeof window !== "undefined") {
          const savedAvatar = window.localStorage.getItem(getAvatarStorageKey(currentUser));
          if (savedAvatar) {
            setAvatarUrl(savedAvatar);
          }
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) {
          router.replace("/login");
        } else {
          setProfileMsg({ type: "error", text: err.message || "Failed to load profile." });
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [router]);

  function handleAvatarChange(event) {
    const file = event.target.files?.[0];
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) {
      setProfileMsg({ type: "error", text: "Please select a valid image file." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (dataUrl) {
        setAvatarUrl(dataUrl);
        window.localStorage.setItem(getAvatarStorageKey(user), dataUrl);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleRemoveAvatar() {
    if (!user) return;
    setAvatarUrl("");
    window.localStorage.removeItem(getAvatarStorageKey(user));
  }

  async function handleProfileSubmit(event) {
    event.preventDefault();
    setProfileMsg({ type: "", text: "" });

    if (profileForm.full_name.trim().length < 2) {
      setProfileMsg({ type: "error", text: "Full name must be at least 2 characters." });
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await updateProfile(profileForm);
      setUser(updated);
      setProfileForm({
        full_name: updated.full_name || "",
        phone: updated.phone || "",
      });
      setProfileMsg({ type: "success", text: "Profile updated successfully." });
    } catch (error) {
      setProfileMsg({ type: "error", text: error.message || "Could not update profile." });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddWalletBalance(event) {
    event.preventDefault();
    setWalletMsg({ type: "", text: "" });
    const amt = Number(addAmount);
    if (!amt || amt <= 0) {
      setWalletMsg({ type: "error", text: "Please enter a valid amount greater than ₹0." });
      return;
    }

    if (addMethod === "paytm") {
      if (!paytmUpiId.trim().includes("@")) {
        setWalletMsg({
          type: "error",
          text: "Please enter a valid Paytm UPI ID (e.g. name@paytm).",
        });
        return;
      }
    } else if (addMethod === "card") {
      const cleanCard = cardNumber.replace(/\s+/g, "");
      if (!cardHolderName.trim()) {
        setWalletMsg({ type: "error", text: "Please enter the cardholder name." });
        return;
      }
      if (cleanCard.length < 12) {
        setWalletMsg({ type: "error", text: "Please enter a valid 16-digit card number." });
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        setWalletMsg({ type: "error", text: "Please enter expiry in MM/YY format." });
        return;
      }
      if (!/^\d{3,4}$/.test(cardCvv.trim())) {
        setWalletMsg({ type: "error", text: "Please enter a valid 3 or 4 digit CVV." });
        return;
      }
    }

    setAddingBalance(true);
    try {
      const noteText =
        addMethod === "paytm"
          ? `Added via Paytm UPI (${paytmUpiId.trim()})`
          : `Added via Card (****${cardNumber.replace(/\s+/g, "").slice(-4)})`;
      const res = await addWalletMoney({
        amount: amt,
        payment_method: addMethod,
        note: noteText,
      });
      if (res?.wallet) {
        setWallet(res.wallet);
      } else {
        const refreshed = await getWalletSummary();
        setWallet(refreshed);
      }
      setPaytmUpiId("");
      setPaytmMobile("");
      setCardHolderName("");
      setCardNumber("");
      setCardExpiry("");
      setCardCvv("");
      setWalletMsg({
        type: "success",
        text: `₹${amt.toFixed(2)} added to your InsureSave Wallet.`,
      });
    } catch (err) {
      setWalletMsg({ type: "error", text: err.message || "Could not add balance." });
    } finally {
      setAddingBalance(false);
    }
  }

  function openPasswordModal() {
    setPwForm({ current_password: "", new_password: "", confirm_password: "" });
    setPwMsg({ type: "", text: "" });
    setPwModalOpen(true);
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    setPwMsg({ type: "", text: "" });

    if (!pwForm.current_password) {
      setPwMsg({
        type: "error",
        text: "Authorization required: please enter your current password.",
      });
      return;
    }
    const pwErr = validatePasswordStrength(pwForm.new_password);
    if (pwErr) {
      setPwMsg({ type: "error", text: pwErr });
      return;
    }
    if (pwForm.new_password !== pwForm.confirm_password) {
      setPwMsg({ type: "error", text: "New passwords do not match." });
      return;
    }

    setSavingPw(true);
    try {
      const res = await changePassword({
        current_password: pwForm.current_password,
        new_password: pwForm.new_password,
      });
      setPwForm({ current_password: "", new_password: "", confirm_password: "" });
      setPwMsg({ type: "success", text: res?.message || "Password updated successfully." });
      setTimeout(() => {
        setPwModalOpen(false);
      }, 1200);
    } catch (error) {
      setPwMsg({ type: "error", text: error.message || "Authorization failed. Check current password." });
    } finally {
      setSavingPw(false);
    }
  }

  async function handleDeleteDevice(dev) {
    setDeviceMsg({ type: "", text: "" });
    setDeletingDeviceId(dev.id);
    try {
      const res = await deleteRegisteredDevice(dev.id);
      setDevices((prev) => prev.filter((item) => item.id !== dev.id));
      setDeviceMsg({
        type: "success",
        text: res?.message || `Deleted ${dev.brand} ${dev.model}.`,
      });
    } catch (err) {
      setDeviceMsg({ type: "error", text: err.message || "Could not delete device." });
    } finally {
      setDeletingDeviceId("");
    }
  }

  async function handleSignOut() {
    setLoggingOut(true);
    try {
      await logoutUser();
    } catch {
      // Clear local session state even if server call fails
    } finally {
      setUser(null);
      setLoggingOut(false);
      router.push("/login");
    }
  }

  if (loading || (!user && !profileMsg.text)) {
    return (
      <AppShell>
        <div className="card">Loading profile...</div>
      </AppShell>
    );
  }

  if (!user) {
    return (
      <AppShell>
        <div className="alert alert-error">{profileMsg.text || "Session unavailable."}</div>
      </AppShell>
    );
  }

  const memberSince = user.created_at
    ? new Date(user.created_at).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Active Member";

  return (
    <AppShell user={user} onLoggedOut={() => setUser(null)}>
      {/* Profile Hero Card */}
      <section className="card profile-hero-card">
        <div className="profile-hero-left">
          <div className="profile-avatar-container">
            <div className="profile-avatar-wrap">
              {avatarUrl ? (
                <img src={avatarUrl} alt={user.full_name || "Profile"} className="profile-avatar-img" />
              ) : (
                <div className="profile-avatar-fallback">{getInitials(user.full_name, user.email)}</div>
              )}
            </div>
            <label
              className="profile-avatar-camera-btn"
              title="Add or change profile photo"
              aria-label="Add or change profile photo"
            >
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              <input
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                style={{ display: "none" }}
              />
            </label>
          </div>
          <div className="profile-hero-info">
            <div className="profile-hero-name-row">
              <h1>{user.full_name || "InsureSave Member"}</h1>
              <span className="policy-card-tag">{user.role || "customer"}</span>
            </div>
            <p className="profile-hero-meta">{user.email}</p>
            <p className="profile-hero-meta">
              {user.phone || "No phone added"} • Member since {memberSince}
            </p>
            {avatarUrl && (
              <div className="profile-avatar-actions">
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleRemoveAvatar}>
                  Remove Photo
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="profile-hero-stats">
          <div className="profile-stat-box">
            <span>Wallet Balance</span>
            <strong>₹{Number(wallet?.available_balance_inr || 0).toFixed(2)}</strong>
          </div>
          <div className="profile-stat-box">
            <span>My Insurances</span>
            <strong>{myPolicies.length}</strong>
          </div>
        </div>
      </section>

      {/* Sidebar + Content below Profile Card */}
      <div className="profile-body-layout">
        <aside className="card profile-sidebar" aria-label="Profile navigation">
          <div className="profile-sidebar-list">
            {SIDEBAR_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`profile-sidebar-item ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <span>{tab.label}</span>
                {tab.id === "my-insurance" && (
                  <span className="profile-sidebar-badge">{myPolicies.length}</span>
                )}
                {tab.id === "devices" && (
                  <span className="profile-sidebar-badge">{devices.length}</span>
                )}
              </button>
            ))}
          </div>

          <div className="profile-sidebar-footer">
            <button
              type="button"
              className="btn btn-danger btn-full"
              onClick={() => setSignOutModalOpen(true)}
              disabled={loggingOut}
            >
              Sign out
            </button>
          </div>
        </aside>

        <div className="profile-content">
          {activeTab === "my-insurance" && (
            <section className="card profile-insurance-section">
              <div className="profile-section-header">
                <div>
                  <h2>My Insurance</h2>
                  <p>Active gadget policies &amp; insurances claimed from your wallet or manual pay.</p>
                </div>
                <Link href="/policy" className="btn btn-primary btn-sm">
                  Browse
                </Link>
              </div>

              {myPolicies.length === 0 ? (
                <div className="profile-insurance-empty">
                  <p>No claimed insurance or policies yet. Click Browse to claim a plan.</p>
                </div>
              ) : (
                <div className="profile-insurance-grid">
                  {myPolicies.map((pol) => {
                    const startDate = new Date(pol.purchased_at);
                    const years = pol.policy_id?.includes("24") ? 2 : 1;
                    const endDate = new Date(startDate);
                    endDate.setFullYear(endDate.getFullYear() + years);
                    const walletAmt = Number(pol.wallet_used_inr || 0);
                    const manualAmt = Number(pol.manual_paid_inr || 0);

                    return (
                      <article key={pol.id} className="profile-insurance-item">
                        <div>
                          <div className="profile-insurance-top">
                            <span className="policy-card-tag">{pol.category}</span>
                            <span className="profile-status-active">{pol.status}</span>
                          </div>
                          <h3>{pol.title}</h3>
                          <span className="profile-policy-num-pill">{pol.policy_number}</span>
                        </div>

                        <div className="profile-insurance-details-grid">
                          <div className="profile-detail-cell">
                            <span className="profile-detail-label">Coverage Limit</span>
                            <strong>{pol.coverage_limit}</strong>
                          </div>
                          <div className="profile-detail-cell">
                            <span className="profile-detail-label">Plan Premium</span>
                            <strong>₹{Number(pol.premium_inr).toFixed(2)}</strong>
                          </div>
                          <div className="profile-detail-cell">
                            <span className="profile-detail-label">Payment Mode</span>
                            <strong>
                              {walletAmt > 0 && manualAmt > 0
                                ? `₹${walletAmt.toFixed(0)} Wallet + ₹${manualAmt.toFixed(0)} ${formatPaymentMethodLabel(pol.manual_payment_method)}`
                                : walletAmt > 0
                                  ? `₹${walletAmt.toFixed(0)} Wallet`
                                  : `₹${manualAmt.toFixed(0)} ${formatPaymentMethodLabel(pol.manual_payment_method)}`}
                            </strong>
                          </div>
                          <div className="profile-detail-cell">
                            <span className="profile-detail-label">Valid Until</span>
                            <strong>
                              {endDate.toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </strong>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {activeTab === "wallet" && (
            <section className="card profile-insurance-section">
              <div className="profile-section-header">
                <div>
                  <h2>Wallet &amp; Add Balance</h2>
                  <p>Manage your InsureSave wallet balance for instant policy claims.</p>
                </div>
                <Link href="/wallet" className="btn btn-secondary btn-sm">
                  Full Wallet
                </Link>
              </div>

              <div className="profile-wallet-summary-grid">
                <div className="profile-stat-box">
                  <span>Available Balance</span>
                  <strong>₹{Number(wallet?.available_balance_inr || 0).toFixed(2)}</strong>
                </div>
                <div className="profile-stat-box">
                  <span>Pending Cashback</span>
                  <strong>₹{Number(wallet?.pending_balance_inr || 0).toFixed(2)}</strong>
                </div>
                <div className="profile-stat-box">
                  <span>Total Earned</span>
                  <strong>₹{Number(wallet?.total_earned_inr || 0).toFixed(2)}</strong>
                </div>
              </div>

              {walletMsg.text && (
                <div className={`alert alert-${walletMsg.type === "success" ? "success" : "error"}`}>
                  {walletMsg.text}
                </div>
              )}

              <form className="form-stack" onSubmit={handleAddWalletBalance}>
                <div className="field">
                  <label>Quick Select Amount</label>
                  <div className="quick-topup-row" style={{ flexWrap: "wrap" }}>
                    {QUICK_ADD_AMOUNTS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        className={`btn btn-sm ${
                          Number(addAmount) === amt ? "btn-primary" : "btn-secondary"
                        }`}
                        onClick={() => setAddAmount(String(amt))}
                      >
                        + ₹{amt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="quick-topup-row">
                  <div className="field" style={{ flex: 1 }}>
                    <label htmlFor="profile-add-amt">Amount (₹)</label>
                    <input
                      id="profile-add-amt"
                      type="number"
                      min="1"
                      step="1"
                      className="input"
                      value={addAmount}
                      onChange={(e) => setAddAmount(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field" style={{ flex: 1 }}>
                    <label htmlFor="profile-add-method">Payment Method</label>
                    <select
                      id="profile-add-method"
                      className="input"
                      value={addMethod}
                      onChange={(e) => {
                        setAddMethod(e.target.value);
                        setWalletMsg({ type: "", text: "" });
                      }}
                    >
                      <option value="paytm">Paytm UPI</option>
                      <option value="card">Debit / Credit Card</option>
                    </select>
                  </div>
                </div>

                {addMethod === "paytm" && (
                  <div className="quick-topup-box">
                    <div className="profile-pay-grid">
                      <div className="field">
                        <label htmlFor="profile-paytm-upi">Paytm UPI ID</label>
                        <input
                          id="profile-paytm-upi"
                          type="text"
                          className="input"
                          placeholder="e.g. 9876543210@paytm"
                          value={paytmUpiId}
                          onChange={(e) => setPaytmUpiId(e.target.value)}
                          required
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="profile-paytm-mobile">
                          Registered Mobile <span className="optional-tag">(optional)</span>
                        </label>
                        <input
                          id="profile-paytm-mobile"
                          type="tel"
                          className="input"
                          placeholder="+91 98765 43210"
                          value={paytmMobile}
                          onChange={(e) => setPaytmMobile(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {addMethod === "card" && (
                  <div className="quick-topup-box">
                    <div className="profile-pay-grid">
                      <div className="field">
                        <label htmlFor="profile-card-name">Cardholder Name</label>
                        <input
                          id="profile-card-name"
                          type="text"
                          className="input"
                          placeholder="Name on card"
                          value={cardHolderName}
                          onChange={(e) => setCardHolderName(e.target.value)}
                          required
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="profile-card-number">Card Number</label>
                        <input
                          id="profile-card-number"
                          type="text"
                          inputMode="numeric"
                          maxLength={19}
                          className="input"
                          placeholder="1234 5678 9012 3456"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          required
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="profile-card-expiry">Expiry (MM/YY)</label>
                        <input
                          id="profile-card-expiry"
                          type="text"
                          maxLength={5}
                          className="input"
                          placeholder="MM/YY"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          required
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="profile-card-cvv">CVV</label>
                        <input
                          id="profile-card-cvv"
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          className="input"
                          placeholder="•••"
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  </div>
                )}

                <button type="submit" className="btn btn-primary" disabled={addingBalance}>
                  {addingBalance ? "Adding..." : `Add ₹${Number(addAmount || 0).toFixed(2)} to Wallet`}
                </button>
              </form>
            </section>
          )}

          {activeTab === "personal-details" && (
            <section className="card">
              <h2 style={{ fontSize: "20px", marginBottom: "14px" }}>Personal Details</h2>

              {profileMsg.text && (
                <div className={`alert alert-${profileMsg.type === "success" ? "success" : "error"}`}>
                  {profileMsg.text}
                </div>
              )}

              <form className="form-stack" onSubmit={handleProfileSubmit} noValidate>
                <div className="field">
                  <label htmlFor="profile_email">Email address</label>
                  <input
                    id="profile_email"
                    type="email"
                    className="input"
                    value={user?.email || ""}
                    disabled
                  />
                </div>

                <div className="field">
                  <label htmlFor="profile_name">Full name</label>
                  <input
                    id="profile_name"
                    type="text"
                    className="input"
                    value={profileForm.full_name}
                    onChange={(e) =>
                      setProfileForm((prev) => ({ ...prev, full_name: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="profile_phone">Phone number</label>
                  <input
                    id="profile_phone"
                    type="tel"
                    className="input"
                    placeholder="+91 98765 43210"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm((prev) => ({ ...prev, phone: e.target.value }))}
                  />
                </div>

                <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                  {savingProfile ? "Saving..." : "Save profile"}
                </button>
              </form>
            </section>
          )}

          {activeTab === "devices" && (
            <section className="card profile-insurance-section">
              <div className="profile-section-header">
                <div>
                  <h2>Registered Devices</h2>
                  <p>Devices registered for insurance &amp; warranty eligibility.</p>
                </div>
                <Link href="/policy" className="btn btn-primary btn-sm">
                  Register Device
                </Link>
              </div>

              {deviceMsg.text && (
                <div className={`alert alert-${deviceMsg.type === "success" ? "success" : "error"}`}>
                  {deviceMsg.text}
                </div>
              )}

              {devices.length === 0 ? (
                <div className="profile-insurance-empty">
                  <p>No devices registered yet. Register a device on the Policy page.</p>
                </div>
              ) : (
                <div className="profile-insurance-grid">
                  {devices.map((dev) => (
                    <article key={dev.id} className="profile-insurance-item">
                      <div className="profile-insurance-top">
                        <span className="policy-card-tag">{dev.category}</span>
                        <span className="profile-status-active">{dev.condition}</span>
                      </div>
                      <h3>
                        {dev.brand} {dev.model}
                      </h3>
                      <div className="profile-insurance-meta">
                        <span>Purchase Year: {dev.purchase_year}</span>
                        <span>Value: ₹{Number(dev.purchase_price_inr).toLocaleString("en-IN")}</span>
                        {dev.identifier_last4 && <span>ID: ****{dev.identifier_last4}</span>}
                      </div>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        style={{ marginTop: "6px", alignSelf: "flex-start" }}
                        disabled={deletingDeviceId === dev.id}
                        onClick={() => handleDeleteDevice(dev)}
                      >
                        {deletingDeviceId === dev.id ? "Deleting..." : "Delete Permanently"}
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === "change-password" && (
            <section className="card profile-security-card">
              <div>
                <h2 style={{ fontSize: "20px", marginBottom: "8px" }}>Change Password</h2>
                <p style={{ color: "var(--text-muted)", fontSize: "14px", marginBottom: "16px" }}>
                  Password updates are protected and require current-password authorization before any
                  change is applied.
                </p>
                <div className="profile-security-status">
                  <span>Authorization Status:</span>
                  <strong>Protected (Current Password Verification)</strong>
                </div>
              </div>

              <button type="button" className="btn btn-primary" onClick={openPasswordModal}>
                Change Password
              </button>
            </section>
          )}
        </div>
      </div>

      {/* Sign Out Confirmation Modal */}
      {signOutModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="signout-modal-title"
        >
          <div className="card modal-card" style={{ maxWidth: "420px" }}>
            <div className="modal-header">
              <div>
                <span className="policy-card-tag">Confirm Action</span>
                <h2 id="signout-modal-title" style={{ marginTop: "8px" }}>
                  Sign out of InsureSave?
                </h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSignOutModalOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <p style={{ fontSize: "14px", color: "var(--text-muted)", marginBottom: "18px" }}>
              Are you sure you want to sign out? You will need to log in again to access your
              wallet, policies, and registered devices.
            </p>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSignOutModalOpen(false)}
                disabled={loggingOut}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleSignOut}
                disabled={loggingOut}
              >
                {loggingOut ? "Signing out..." : "Yes, Sign Out"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Secured & Authorized Change Password Modal */}
      {pwModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pw-modal-title"
        >
          <div className="card modal-card">
            <div className="modal-header">
              <div>
                <span className="policy-card-tag">Authorized Action</span>
                <h2 id="pw-modal-title" style={{ marginTop: "8px" }}>
                  Verify &amp; Change Password
                </h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setPwModalOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "14px" }}>
              For your security, authorize this request by entering your current password first.
            </p>

            {pwMsg.text && (
              <div className={`alert alert-${pwMsg.type === "success" ? "success" : "error"}`}>
                {pwMsg.text}
              </div>
            )}

            <form className="form-stack" onSubmit={handlePasswordSubmit} noValidate>
              <div className="field">
                <label htmlFor="current_password">Current password (Authorization)</label>
                <input
                  id="current_password"
                  type="password"
                  className="input"
                  autoComplete="current-password"
                  value={pwForm.current_password}
                  onChange={(e) =>
                    setPwForm((prev) => ({ ...prev, current_password: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="new_password">New password</label>
                <input
                  id="new_password"
                  type="password"
                  className="input"
                  autoComplete="new-password"
                  value={pwForm.new_password}
                  onChange={(e) => setPwForm((prev) => ({ ...prev, new_password: e.target.value }))}
                  required
                />
                <span className="field-hint">
                  At least 8 characters with uppercase, lowercase, and a number.
                </span>
              </div>

              <div className="field">
                <label htmlFor="confirm_password">Confirm new password</label>
                <input
                  id="confirm_password"
                  type="password"
                  className="input"
                  autoComplete="new-password"
                  value={pwForm.confirm_password}
                  onChange={(e) =>
                    setPwForm((prev) => ({ ...prev, confirm_password: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setPwModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingPw}>
                  {savingPw ? "Authorizing..." : "Authorize & Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
