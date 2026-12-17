"use client";

import { useEffect } from "react";

export default function PwaRegistrar() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    function handleBeforeInstall(event) {
      event.preventDefault();
      window.__insuresaveInstallPrompt = event;
      window.dispatchEvent(new Event("insuresave-install-ready"));
    }

    function handleInstalled() {
      window.__insuresaveInstallPrompt = null;
      window.dispatchEvent(new Event("insuresave-install-ready"));
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  return null;
}
