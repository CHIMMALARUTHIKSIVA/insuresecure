"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { changePassword, getCurrentUser, updateProfile } from "@/lib/api";
import { validatePasswordStrength } from "@/lib/validation";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const [profileForm, setProfileForm] = useState({ full_name: "", phone: "" });
  const [profileMsg, setProfileMsg] = useState({ type: "", text: "" });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [pwMsg, setPwMsg] = useState({ type: "", text: "" });
  const [savingPw, setSavingPw] = useState(false);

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
        setProfileForm({
          full_name: currentUser.full_name || "",
          phone: currentUser.phone || "",
        });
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

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    setPwMsg({ type: "", text: "" });

    if (!pwForm.current_password) {
      setPwMsg({ type: "error", text: "Current password is required." });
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
    } catch (error) {
      setPwMsg({ type: "error", text: error.message || "Could not change password." });
    } finally {
      setSavingPw(false);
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

  return (
    <AppShell user={user} onLoggedOut={() => setUser(null)}>
      <div className="page-header">
        <div>
          <h1>Profile &amp; Security</h1>
          <p>Manage your personal contact information and password.</p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 style={{ fontSize: "18px", marginBottom: "14px" }}>Personal Details</h2>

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
              <label htmlFor="profile_full_name">Full name</label>
              <input
                id="profile_full_name"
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
                placeholder="+91 9876543210"
                value={profileForm.phone}
                onChange={(e) => setProfileForm((prev) => ({ ...prev, phone: e.target.value }))}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              {savingProfile ? "Saving..." : "Save profile"}
            </button>
          </form>
        </div>

        <div className="card">
          <h2 style={{ fontSize: "18px", marginBottom: "14px" }}>Change Password</h2>

          {pwMsg.text && (
            <div className={`alert alert-${pwMsg.type === "success" ? "success" : "error"}`}>
              {pwMsg.text}
            </div>
          )}

          <form className="form-stack" onSubmit={handlePasswordSubmit} noValidate>
            <div className="field">
              <label htmlFor="current_password">Current password</label>
              <input
                id="current_password"
                type="password"
                autoComplete="current-password"
                className="input"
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
                autoComplete="new-password"
                className="input"
                value={pwForm.new_password}
                onChange={(e) =>
                  setPwForm((prev) => ({ ...prev, new_password: e.target.value }))
                }
                required
              />
              <span className="field-hint">
                At least 8 characters with uppercase, lowercase, and a number.
              </span>
            </div>

            <div className="field">
              <label htmlFor="confirm_new_password">Confirm new password</label>
              <input
                id="confirm_new_password"
                type="password"
                autoComplete="new-password"
                className="input"
                value={pwForm.confirm_password}
                onChange={(e) =>
                  setPwForm((prev) => ({ ...prev, confirm_password: e.target.value }))
                }
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={savingPw}>
              {savingPw ? "Updating..." : "Update password"}
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
