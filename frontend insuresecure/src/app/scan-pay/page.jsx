"use client";

import jsQR from "jsqr";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import AppShell from "@/components/AppShell";
import {
  getCachedUser,
  getCurrentUser,
  getWalletSummary,
  initiatePayment,
  parseQrPayload,
  verifyPayment,
} from "@/lib/api";

const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"];
const QUICK_AMOUNTS = [50, 100, 500, 1000];

function detectDeviceType() {
  if (typeof navigator === "undefined") {
    return "desktop";
  }
  const ua = navigator.userAgent || "";
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)
    ? "mobile"
    : "desktop";
}

export default function ScanPayPage() {
  const router = useRouter();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const decodingRef = useRef(false);

  const [user, setUser] = useState(() => getCachedUser());
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(() => !getCachedUser());
  const [deviceType, setDeviceType] = useState("desktop");

  // Camera & QR scan state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [manualQrInput, setManualQrInput] = useState("");
  const [parsedPayee, setParsedPayee] = useState(null);

  // Keypad & amount state
  const [amountInput, setAmountInput] = useState("0");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Active Paytm handoff & verification state
  const [activePayment, setActivePayment] = useState(null);
  const [verifying, setVerifying] = useState(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    setDeviceType(detectDeviceType());
    let active = true;
    Promise.all([getCurrentUser(), getWalletSummary()])
      .then(([currentUser, walletData]) => {
        if (!active) return;
        if (!currentUser) {
          router.replace("/login");
          return;
        }
        setUser(currentUser);
        setWallet(walletData);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) {
          router.replace("/login");
        } else {
          setError(err.message || "Unable to load Scan & Pay.");
          setLoading(false);
        }
      });

    return () => {
      active = false;
      stopCamera();
    };
  }, [router, stopCamera]);

  const handleDecodedQr = useCallback(
    async (rawQr) => {
      setError("");
      setSuccessMsg("");
      setManualQrInput(rawQr);
      try {
        const parsed = await parseQrPayload(rawQr);
        setParsedPayee(parsed);
        if (parsed.amount && Number(parsed.amount) > 0) {
          setAmountInput(String(Number(parsed.amount)));
        }
        if (parsed.note) {
          setNote(parsed.note);
        }
        stopCamera();
        setSuccessMsg(`Scanned ${parsed.payee_name} (${parsed.payee_vpa}). Enter amount on keypad.`);
        return true;
      } catch (err) {
        setError(`${err.message || "Invalid UPI QR code."} (Read: ${rawQr.slice(0, 80)})`);
        return false;
      }
    },
    [stopCamera],
  );

  const decodeCanvasQr = useCallback(async (canvas) => {
    // 1. Try native BarcodeDetector when available
    if (typeof window !== "undefined" && "BarcodeDetector" in window) {
      try {
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        const barcodes = await detector.detect(canvas);
        if (barcodes.length > 0 && barcodes[0].rawValue) {
          return barcodes[0].rawValue;
        }
      } catch {
        // Fall through to jsQR
      }
    }

    // 2. Fallback to jsQR on full frame (attemptBoth handles dark/light inverted QRs)
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, canvas.width, canvas.height, {
      inversionAttempts: "attemptBoth",
    });
    if (code?.data) {
      return code.data;
    }

    // 3. Center-crop fallback for wide-angle phone cameras
    const cropSize = Math.round(Math.min(canvas.width, canvas.height) * 0.68);
    if (cropSize >= 120) {
      const sx = Math.round((canvas.width - cropSize) / 2);
      const sy = Math.round((canvas.height - cropSize) / 2);
      const cropData = ctx.getImageData(sx, sy, cropSize, cropSize);
      const cropCode = jsQR(cropData.data, cropSize, cropSize, {
        inversionAttempts: "attemptBoth",
      });
      if (cropCode?.data) {
        return cropCode.data;
      }
    }

    return null;
  }, []);

  const scanVideoFrame = useCallback(async () => {
    if (!streamRef.current) {
      return;
    }
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2 || decodingRef.current) {
      rafRef.current = requestAnimationFrame(scanVideoFrame);
      return;
    }

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (vw && vh) {
      const scale = Math.min(1, 720 / Math.max(vw, vh));
      const width = Math.max(1, Math.round(vw * scale));
      const height = Math.max(1, Math.round(vh * scale));
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(video, 0, 0, width, height);

      decodingRef.current = true;
      try {
        const rawValue = await decodeCanvasQr(canvas);
        if (rawValue) {
          const accepted = await handleDecodedQr(rawValue);
          if (accepted) {
            return;
          }
        }
      } finally {
        decodingRef.current = false;
      }
    }

    rafRef.current = requestAnimationFrame(scanVideoFrame);
  }, [decodeCanvasQr, handleDecodedQr]);

  async function startCamera() {
    setCameraError("");
    setError("");
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setCameraError(
        "Live camera preview requires HTTPS on phones. Tap 'Take QR Photo' to open your phone camera directly.",
      );
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Live camera API is unavailable here. Tap 'Take QR Photo' or upload a QR image below.",
      );
      return;
    }

    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        // Fallback for devices rejecting facingMode/resolution constraints
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      rafRef.current = requestAnimationFrame(scanVideoFrame);
    } catch {
      setCameraActive(false);
      setCameraError(
        "Camera permission denied or unavailable. Use 'Take QR Photo' or upload a QR image below.",
      );
    }
  }

  function handleQrImageUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setCameraError("");

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const scale = Math.min(1, 800 / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = canvasRef.current || document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, width, height);

        const rawValue = await decodeCanvasQr(canvas);
        if (rawValue) {
          await handleDecodedQr(rawValue);
        } else {
          setError("Could not detect a QR code in that image. Try a clearer image or enter UPI ID.");
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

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

  async function handlePayNow() {
    setError("");
    setSuccessMsg("");
    if (!parsedPayee?.payee_vpa) {
      setError("Please scan a QR code or enter a merchant UPI ID first.");
      return;
    }
    const numericAmount = Number.parseFloat(amountInput);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Please enter an amount greater than ₹0.00 using the keypad.");
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `pay-${Date.now()}`;

      const result = await initiatePayment({
        payee_vpa: parsedPayee.payee_vpa,
        payee_name: parsedPayee.payee_name,
        amount: numericAmount.toFixed(2),
        note: note.trim() || null,
        raw_qr_data: parsedPayee.raw_qr_data,
        device_type: deviceType,
        idempotency_key: idempotencyKey,
      });

      setActivePayment(result);

      if (deviceType === "mobile") {
        // On phone: open Paytm app directly via paytmmp:// deep link
        window.location.href = result.transaction.paytm_deeplink;
      } else {
        // On laptop/desktop: redirect to Paytm web checkout/redirect URL
        window.open(result.transaction.desktop_redirect_url, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setError(err.message || "Unable to initiate Paytm payment.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyStatus(status) {
    if (!activePayment?.transaction?.order_id) return;
    setVerifying(true);
    setError("");
    try {
      const updated = await verifyPayment(activePayment.transaction.order_id, {
        status,
        paytm_txn_id:
          status === "success" ? `PTM_${activePayment.transaction.order_id}` : null,
      });
      setActivePayment((prev) => ({
        ...prev,
        transaction: updated,
      }));
      const freshWallet = await getWalletSummary();
      setWallet(freshWallet);
      if (status === "success") {
        setSuccessMsg(
          Number(updated.cashback_inr) > 0
            ? `Payment confirmed! ₹${Number(updated.cashback_inr).toFixed(2)} in ₹20 Insurance Coupons credited to your Wallet.`
            : "Payment confirmed! Added to your ₹100 Paytm milestone tracker.",
        );
      } else {
        setError("Payment marked as failed. No cashback was credited.");
      }
    } catch (err) {
      setError(err.message || "Unable to verify payment status.");
    } finally {
      setVerifying(false);
    }
  }

  if (loading || !user) {
    return (
      <AppShell>
        <div className="card">Loading Scan &amp; Pay...</div>
      </AppShell>
    );
  }

  const numericAmount = Number.parseFloat(amountInput) || 0;
  const currentMilestone = wallet ? Number(wallet.milestone_progress_inr || 0) : 0;
  const projectedTotal = currentMilestone + numericAmount;
  const projectedCoupons = Math.min(Math.floor(projectedTotal / 100), 5);
  const estimatedCouponValue = projectedCoupons * 20;

  return (
    <AppShell user={user} onLoggedOut={() => setUser(null)}>
      <div className="page-header">
        <div>
          <h1>Scan &amp; Pay with Paytm</h1>
          <p>
            Detected device:{" "}
            <strong>{deviceType === "mobile" ? "Phone (Opens Paytm App)" : "Laptop/Desktop (Redirects to Paytm Web)"}</strong>
            {" · "}
            Wallet Balance:{" "}
            <strong>
              ₹{wallet ? Number(wallet.available_balance_inr).toFixed(2) : "0.00"}
            </strong>
          </p>
        </div>
        <div className="hero-actions">
          <Link href="/wallet" className="btn btn-primary">
            Wallet &amp; ₹20 Coupons
          </Link>
        </div>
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

      <div className="scan-grid">
        {/* Left column: Camera Scanner + QR / UPI Input */}
        <div className="card">
          <h2 style={{ fontSize: "18px", marginBottom: "8px" }}>1. Camera QR Scan</h2>
          <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "12px" }}>
            Point your camera at any Paytm or UPI QR code, upload a QR image, or enter a UPI ID.
          </p>

          <div className="scanner-viewport" style={{ marginBottom: "12px" }}>
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              style={{
                opacity: cameraActive ? 1 : 0,
                position: cameraActive ? "relative" : "absolute",
                inset: 0,
              }}
            />
            <canvas ref={canvasRef} style={{ display: "none" }} />
            {cameraActive ? (
              <div className="scanner-reticle" />
            ) : (
              <div style={{ textAlign: "center", padding: "20px", position: "relative", zIndex: 1 }}>
                <div style={{ fontSize: "15px", fontWeight: 600, marginBottom: "6px" }}>
                  Camera Scanner Ready
                </div>
                <div style={{ fontSize: "13px", color: "#94a3b8" }}>
                  Click &ldquo;Start Camera Scan&rdquo; to scan a UPI QR code
                </div>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="alert alert-info" style={{ marginBottom: "12px" }}>
              {cameraError}
            </div>
          )}

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "16px" }}>
            {!cameraActive ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={startCamera}>
                Start Camera Scan
              </button>
            ) : (
              <button type="button" className="btn btn-secondary btn-sm" onClick={stopCamera}>
                Stop Camera
              </button>
            )}

            <label className="btn btn-secondary btn-sm" style={{ cursor: "pointer" }}>
              Take QR Photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleQrImageUpload}
                style={{ display: "none" }}
              />
            </label>

            <label className="btn btn-secondary btn-sm" style={{ cursor: "pointer" }}>
              Upload QR Image
              <input
                type="file"
                accept="image/*"
                onChange={handleQrImageUpload}
                style={{ display: "none" }}
              />
            </label>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                handleDecodedQr("upi://pay?pa=insuresave.merchant@paytm&pn=InsureSave%20Partner&cu=INR")
              }
            >
              Use Demo QR
            </button>
          </div>

          <div className="form-group" style={{ marginBottom: "10px" }}>
            <label htmlFor="manual-qr">Or enter UPI ID / QR string</label>
            <div style={{ display: "flex", gap: "8px", alignItems: "stretch" }}>
              <input
                id="manual-qr"
                type="text"
                placeholder="merchant@paytm or upi://pay?pa=..."
                value={manualQrInput}
                onChange={(e) => setManualQrInput(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ whiteSpace: "nowrap" }}
                onClick={() => handleDecodedQr(manualQrInput)}
                disabled={!manualQrInput.trim()}
              >
                Load
              </button>
            </div>
          </div>

          {parsedPayee && (
            <div
              style={{
                background: "var(--surface-muted)",
                border: "1px solid var(--border)",
                borderRadius: "10px",
                padding: "12px",
                marginTop: "12px",
              }}
            >
              <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>Paying To</div>
              <div style={{ fontSize: "16px", fontWeight: 700 }}>{parsedPayee.payee_name}</div>
              <div style={{ fontSize: "13px", fontFamily: "monospace", color: "var(--primary)" }}>
                {parsedPayee.payee_vpa}
              </div>
            </div>
          )}
        </div>

        {/* Right column: Keypad, Add Money, Pay Now & Paytm Redirect */}
        <div className="card">
          <h2 style={{ fontSize: "18px", marginBottom: "8px" }}>2. Enter Amount &amp; Pay Now</h2>
          <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "12px" }}>
            Use the keypad to add money, then click <strong>Pay Now</strong> to pay via Paytm.
          </p>

          <div className="amount-display">
            <div style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "4px" }}>
              Amount to Pay (INR)
            </div>
            <div className="amount-display-value">₹{amountInput}</div>
            <div style={{ fontSize: "12px", color: "var(--success)", marginTop: "4px" }}>
              {estimatedCouponValue > 0
                ? `Unlocks ${projectedCoupons}× ₹20 Insurance Coupon (+₹${estimatedCouponValue.toFixed(2)})`
                : `Milestone: ₹${currentMilestone.toFixed(0)}/₹100 · Pay ₹${Math.max(0, 100 - projectedTotal).toFixed(0)} more for a ₹20 coupon`}
            </div>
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

          <div className="keypad-grid" role="group" aria-label="Numeric amount keypad">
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
            <label htmlFor="pay-note">Payment Note (optional)</label>
            <input
              id="pay-note"
              type="text"
              placeholder="e.g. Coffee, Grocery, Mobile Recharge"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="paytm-btn"
            onClick={handlePayNow}
            disabled={submitting || !parsedPayee || numericAmount <= 0}
          >
            {submitting
              ? "Connecting to Paytm..."
              : deviceType === "mobile"
                ? `Pay Now ₹${numericAmount.toFixed(2)} in Paytm App`
                : `Pay Now ₹${numericAmount.toFixed(2)} on Paytm`}
          </button>

          {activePayment && (
            <div
              style={{
                marginTop: "16px",
                padding: "14px",
                borderRadius: "12px",
                border: "1px solid var(--border)",
                background: "var(--surface-muted)",
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: "4px" }}>
                Order {activePayment.transaction.order_id} ({activePayment.transaction.status.toUpperCase()})
              </div>
              <p style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "10px" }}>
                {activePayment.mode_notice}
              </p>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
                <a
                  href={activePayment.transaction.paytm_deeplink}
                  className="btn btn-secondary btn-sm"
                >
                  Open Paytm App (Phone)
                </a>
                <a
                  href={activePayment.transaction.desktop_redirect_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                >
                  Open Paytm Web (Laptop)
                </a>
                <a
                  href={activePayment.transaction.upi_deeplink}
                  className="btn btn-secondary btn-sm"
                >
                  Other UPI App
                </a>
              </div>

              {activePayment.transaction.status !== "success" && (
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={verifying}
                    onClick={() => handleVerifyStatus("success")}
                  >
                    {verifying ? "Verifying..." : "Confirm Payment Success"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    disabled={verifying}
                    onClick={() => handleVerifyStatus("failed")}
                  >
                    Mark Failed
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
