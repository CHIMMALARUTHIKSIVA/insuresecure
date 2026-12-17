const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");
const TOKEN_STORAGE_KEY = "insuresave_access_token";
const USER_CACHE_KEY = "insuresave_cached_user";
let memoryCachedUser = null;
const memoryApiCache = new Map();

export function getCachedApiData(key) {
  return memoryApiCache.get(key) ?? null;
}

function setCachedApiData(key, value) {
  memoryApiCache.set(key, value);
}

export function getCachedUser() {
  if (memoryCachedUser) {
    return memoryCachedUser;
  }
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(USER_CACHE_KEY);
    if (raw) {
      memoryCachedUser = JSON.parse(raw);
      return memoryCachedUser;
    }
  } catch {
    return null;
  }
  return null;
}

export function setCachedUser(user) {
  memoryCachedUser = user || null;
  if (typeof window === "undefined") {
    return;
  }
  try {
    if (user) {
      window.localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(USER_CACHE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function getStoredToken() {
  if (typeof window === "undefined") {
    return null;
  }
  return (
    window.localStorage.getItem(TOKEN_STORAGE_KEY) ||
    window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
  );
}

export function setStoredToken(token) {
  if (typeof window === "undefined") {
    return;
  }
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function clearStoredToken() {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  setCachedUser(null);
  memoryApiCache.clear();
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

function formatErrorMessage(data, fallbackStatus) {
  if (!data) {
    return `Request failed with status ${fallbackStatus}.`;
  }
  if (typeof data.detail === "string") {
    return data.detail;
  }
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    return data.detail
      .map((item) => {
        const field = Array.isArray(item.loc)
          ? item.loc.filter((part) => part !== "body").join(".")
          : "";
        const msg = item.msg ? item.msg.replace(/^Value error,\s*/i, "") : "Invalid value";
        return field ? `${field}: ${msg}` : msg;
      })
      .join(" ");
  }
  if (typeof data.message === "string") {
    return data.message;
  }
  return `Request failed with status ${fallbackStatus}.`;
}

export async function apiRequest(path, options = {}) {
  const { method = "GET", body, headers = {}, auth = true } = options;

  const requestHeaders = {
    Accept: "application/json",
    ...headers,
  };

  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }

  if (auth) {
    const token = getStoredToken();
    if (token && !requestHeaders.Authorization) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      credentials: "include",
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      "Unable to reach the InsureSave backend. Ensure the FastAPI server is running.",
      0,
    );
  }

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && auth) {
      clearStoredToken();
    }
    throw new ApiError(formatErrorMessage(data, response.status), response.status, data);
  }

  return data;
}

export async function registerUser({ full_name, email, phone, password }) {
  return apiRequest("/api/v1/auth/register", {
    method: "POST",
    auth: false,
    body: {
      full_name: full_name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone && phone.trim() ? phone.trim() : null,
      password,
    },
  });
}

export async function loginUser({ email, password }) {
  const result = await apiRequest("/api/v1/auth/login", {
    method: "POST",
    auth: false,
    body: {
      email: email.trim().toLowerCase(),
      password,
    },
  });
  if (result?.access_token) {
    setStoredToken(result.access_token);
  }
  return result;
}

export async function logoutUser() {
  try {
    return await apiRequest("/api/v1/auth/logout", {
      method: "POST",
      auth: true,
    });
  } finally {
    clearStoredToken();
  }
}

export async function getCurrentUser() {
  const user = await apiRequest("/api/v1/users/me", {
    method: "GET",
    auth: true,
  });
  setCachedUser(user);
  return user;
}

export async function updateProfile({ full_name, phone }) {
  return apiRequest("/api/v1/users/me", {
    method: "PATCH",
    auth: true,
    body: {
      full_name: full_name.trim(),
      phone: phone && phone.trim() ? phone.trim() : null,
    },
  });
}

export async function changePassword({ current_password, new_password }) {
  return apiRequest("/api/v1/users/me/password", {
    method: "POST",
    auth: true,
    body: {
      current_password,
      new_password,
    },
  });
}

export async function listAdminUsers() {
  return apiRequest("/api/v1/admin/users", {
    method: "GET",
    auth: true,
  });
}

export async function updateAdminUser(userId, payload) {
  return apiRequest(`/api/v1/admin/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    auth: true,
    body: payload,
  });
}

export async function listAuditLogs() {
  return apiRequest("/api/v1/admin/audit-logs", {
    method: "GET",
    auth: true,
  });
}

export async function getWalletSummary() {
  const data = await apiRequest("/api/v1/wallet/me", {
    method: "GET",
    auth: true,
  });
  setCachedApiData("/api/v1/wallet/me", data);
  return data;
}

export async function addWalletMoney({ amount, payment_method = "paytm", note, device_type }) {
  return apiRequest("/api/v1/wallet/add-money", {
    method: "POST",
    auth: true,
    body: {
      amount,
      payment_method,
      note: note || null,
      device_type: device_type || "desktop",
    },
  });
}

export async function getCouponsOverview() {
  const data = await apiRequest("/api/v1/wallet/coupons", {
    method: "GET",
    auth: true,
  });
  setCachedApiData("/api/v1/wallet/coupons", data);
  return data;
}

export async function redeemCoupon(couponId) {
  return apiRequest(`/api/v1/wallet/coupons/${encodeURIComponent(couponId)}/redeem`, {
    method: "POST",
    auth: true,
  });
}

export async function getAiPrompts() {
  return apiRequest("/api/v1/ai/prompts", {
    method: "GET",
    auth: true,
  });
}

export async function getAiRecommendations(payload) {
  return apiRequest("/api/v1/ai/recommend", {
    method: "POST",
    auth: true,
    body: payload,
  });
}

export async function sendAiChatMessage(payload) {
  return apiRequest("/api/v1/ai/chat", {
    method: "POST",
    auth: true,
    body: payload,
  });
}

export async function parseQrPayload(rawQr) {
  return apiRequest("/api/v1/payments/parse-qr", {
    method: "POST",
    auth: true,
    body: { raw_qr: rawQr },
  });
}

export async function initiatePayment({
  payee_vpa,
  payee_name,
  amount,
  note,
  raw_qr_data,
  device_type,
  idempotency_key,
}) {
  return apiRequest("/api/v1/payments/initiate", {
    method: "POST",
    auth: true,
    body: {
      payee_vpa,
      payee_name,
      amount,
      note: note || null,
      raw_qr_data: raw_qr_data || null,
      device_type,
      idempotency_key: idempotency_key || null,
    },
  });
}

export async function verifyPayment(orderId, { status, paytm_txn_id }) {
  return apiRequest(`/api/v1/payments/${encodeURIComponent(orderId)}/verify`, {
    method: "POST",
    auth: true,
    body: {
      status,
      paytm_txn_id: paytm_txn_id || null,
    },
  });
}

export async function listPayments() {
  const data = await apiRequest("/api/v1/payments", {
    method: "GET",
    auth: true,
  });
  setCachedApiData("/api/v1/payments", data);
  return data;
}

export async function getMyPolicies() {
  const data = await apiRequest("/api/v1/policies/my", {
    method: "GET",
    auth: true,
  });
  setCachedApiData("/api/v1/policies/my", data);
  return data;
}

export async function claimPolicy({
  policy_id,
  title,
  category,
  coverage_limit,
  premium_inr,
  payment_mode,
  manual_payment_method,
}) {
  return apiRequest("/api/v1/policies/claim", {
    method: "POST",
    auth: true,
    body: {
      policy_id,
      title,
      category,
      coverage_limit,
      premium_inr,
      payment_mode,
      manual_payment_method: manual_payment_method || null,
    },
  });
}

export async function getRegisteredDevices() {
  const data = await apiRequest("/api/v1/devices", {
    method: "GET",
    auth: true,
  });
  setCachedApiData("/api/v1/devices", data);
  return data;
}

export async function registerDevice(payload) {
  return apiRequest("/api/v1/devices", {
    method: "POST",
    auth: true,
    body: payload,
  });
}

export async function deleteRegisteredDevice(deviceId) {
  return apiRequest(`/api/v1/devices/${encodeURIComponent(deviceId)}`, {
    method: "DELETE",
    auth: true,
  });
}

export async function chatWithSaveAssistant({ message, ui_state }) {
  return apiRequest("/api/v1/assistant/chat", {
    method: "POST",
    auth: true,
    body: {
      message,
      ui_state: ui_state || {},
    },
  });
}
