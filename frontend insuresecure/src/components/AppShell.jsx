"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import BrandLogo from "@/components/BrandLogo";
import ChatbotWidget from "@/components/ChatbotWidget";
import Navbar from "@/components/Navbar";

export default function AppShell({ user = null, onLoggedOut, children }) {
  const pathname = usePathname();

  return (
    <div className="app-shell">
      <Navbar user={user} onLoggedOut={onLoggedOut} />
      <main className={`main-content ${user ? "has-mobile-nav" : ""}`}>
        <div key={pathname} className="container page-transition">
          {children}
        </div>
      </main>
      {user && (
        <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
          <Link
            href="/dashboard"
            className={`mobile-nav-item ${pathname === "/dashboard" ? "active" : ""}`}
          >
            <span>Home</span>
          </Link>
          <Link
            href="/scan-pay"
            className={`mobile-nav-item ${pathname === "/scan-pay" ? "active" : ""}`}
          >
            <span>Scan &amp; Pay</span>
          </Link>
          <Link
            href="/wallet"
            className={`mobile-nav-item ${pathname === "/wallet" ? "active" : ""}`}
          >
            <span>Wallet</span>
          </Link>
          <Link
            href="/policy"
            className={`mobile-nav-item ${pathname === "/policy" ? "active" : ""}`}
          >
            <span>Policy</span>
          </Link>
          <Link
            href="/profile"
            className={`mobile-nav-item ${pathname === "/profile" ? "active" : ""}`}
          >
            <span>Profile</span>
          </Link>
        </nav>
      )}
      <ChatbotWidget user={user} />
      <footer className="footer">
        <div className="container footer-inner" style={{ alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <BrandLogo size={28} />
            <span>
              <strong>InsureSave</strong> — Earn now. Protect later.
            </span>
          </div>
          <span>Cashback earning and insurance purchasing are separate activities.</span>
        </div>
      </footer>
    </div>
  );
}
