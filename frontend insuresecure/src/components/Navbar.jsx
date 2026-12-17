"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import BrandLogo from "@/components/BrandLogo";

export default function Navbar({ user }) {
  const pathname = usePathname();
  const [canInstall, setCanInstall] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncInstall = () => {
      setCanInstall(Boolean(window.__insuresaveInstallPrompt));
    };
    syncInstall();
    window.addEventListener("insuresave-install-ready", syncInstall);
    return () => {
      window.removeEventListener("insuresave-install-ready", syncInstall);
    };
  }, []);

  async function handleInstallClick() {
    const promptEvent = window.__insuresaveInstallPrompt;
    if (!promptEvent) return;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice?.outcome === "accepted") {
      window.__insuresaveInstallPrompt = null;
      setCanInstall(false);
    }
  }

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link href="/" className="brand">
          <BrandLogo size={36} />
          <span className="brand-text">
            <span className="brand-name">InsureSave</span>
            <span className="brand-tagline">Earn now. Protect later.</span>
          </span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          {user ? (
            <>
              <Link
                href="/dashboard"
                prefetch
                className={`nav-link ${pathname === "/dashboard" ? "active" : ""}`}
              >
                Dashboard
              </Link>
              <Link
                href="/scan-pay"
                prefetch
                className={`nav-link ${pathname === "/scan-pay" ? "active" : ""}`}
              >
                Scan &amp; Pay
              </Link>
              <Link
                href="/wallet"
                prefetch
                className={`nav-link ${pathname === "/wallet" ? "active" : ""}`}
              >
                Wallet
              </Link>
              <Link
                href="/policy"
                prefetch
                className={`nav-link ${pathname === "/policy" ? "active" : ""}`}
              >
                Policy
              </Link>
              {user.role === "admin" && (
                <Link
                  href="/admin"
                  prefetch
                  className={`nav-link ${pathname === "/admin" ? "active" : ""}`}
                >
                  Admin
                </Link>
              )}
              <Link
                href="/profile"
                prefetch
                className={`nav-profile-icon-btn ${pathname === "/profile" ? "active" : ""}`}
                aria-label="Profile"
                title="Profile"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                prefetch
                className={`nav-link ${pathname === "/login" ? "active" : ""}`}
              >
                Login
              </Link>
              <Link href="/register" prefetch className="btn btn-primary btn-sm">
                Create account
              </Link>
              {canInstall && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="btn btn-secondary btn-sm"
                  style={{ borderRadius: "999px" }}
                >
                  Install App
                </button>
              )}
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
