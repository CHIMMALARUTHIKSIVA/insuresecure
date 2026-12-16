"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { logoutUser } from "@/lib/api";

export default function Navbar({ user, onLoggedOut }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logoutUser();
    } catch {
      // Clear local session state even if server call fails
    } finally {
      setLoggingOut(false);
      if (onLoggedOut) {
        onLoggedOut();
      }
      router.push("/login");
    }
  }

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link href="/" className="brand">
          <span className="brand-mark">IS</span>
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
                className={`nav-link ${pathname === "/dashboard" ? "active" : ""}`}
              >
                Dashboard
              </Link>
              <Link
                href="/scan-pay"
                className={`nav-link ${pathname === "/scan-pay" ? "active" : ""}`}
              >
                Scan &amp; Pay
              </Link>
              <Link
                href="/wallet"
                className={`nav-link ${pathname === "/wallet" ? "active" : ""}`}
              >
                Wallet
              </Link>
              <Link
                href="/profile"
                className={`nav-link ${pathname === "/profile" ? "active" : ""}`}
              >
                Profile
              </Link>
              {user.role === "admin" && (
                <Link
                  href="/admin"
                  className={`nav-link ${pathname === "/admin" ? "active" : ""}`}
                >
                  Admin
                </Link>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? "Signing out..." : "Sign out"}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={`nav-link ${pathname === "/login" ? "active" : ""}`}
              >
                Login
              </Link>
              <Link href="/register" className="btn btn-primary btn-sm">
                Create account
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
