"use client";

import Navbar from "@/components/Navbar";

export default function AppShell({ user = null, onLoggedOut, children }) {
  return (
    <div className="app-shell">
      <Navbar user={user} onLoggedOut={onLoggedOut} />
      <main className="main-content">
        <div className="container">{children}</div>
      </main>
      <footer className="footer">
        <div className="container footer-inner">
          <span>InsureSave — Embedded gadget-insurance cashback wallet</span>
          <span>Cashback earning and insurance purchasing are separate activities.</span>
        </div>
      </footer>
    </div>
  );
}
