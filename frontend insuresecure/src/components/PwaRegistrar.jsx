"use client";

import { useEffect, useState } from "react";

export default function PwaRegistrar() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    function handleBeforeInstall(event) {
      event.preventDefault();
      setInstallPrompt(event);
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  async function handleInstall() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === "accepted") {
      setInstallPrompt(null);
    }
  }

  if (!installPrompt || dismissed) {
    return null;
  }

  return (
    <div className="pwa-install-banner" role="region" aria-label="Install InsureSave App">
      <div>
        <strong>Install InsureSave App</strong>
        <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
          Add to your phone home screen for instant QR Scan &amp; Paytm Pay.
        </div>
      </div>
      <div style={{ display: "flex", gap: "8px" }}>
        <button type="button" className="btn btn-primary btn-sm" onClick={handleInstall}>
          Install
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setDismissed(true)}
        >
          Later
        </button>
      </div>
    </div>
  );
}
