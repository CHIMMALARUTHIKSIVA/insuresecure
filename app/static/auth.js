function showAlert(el, message, type) {
  if (!el) return;
  el.textContent = message;
  el.classList.remove("hidden", "alert-error", "alert-success");
  el.classList.add(type === "success" ? "alert-success" : "alert-error");
}

function formatApiError(data) {
  if (!data) return "Request failed. Please try again.";
  if (typeof data.detail === "string") return data.detail;
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    return data.detail.map((item) => item.msg || "Invalid input").join(" ");
  }
  return "Request failed. Please check your input.";
}

async function apiRequest(url, method, body) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { ok: response.ok, status: response.status, data };
}

document.addEventListener("DOMContentLoaded", () => {
  const registerForm = document.getElementById("register-form");
  if (registerForm) {
    const alertBox = document.getElementById("form-alert");
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const formData = new FormData(registerForm);
      const payload = {
        full_name: String(formData.get("full_name") || ""),
        email: String(formData.get("email") || ""),
        phone: String(formData.get("phone") || "") || null,
        password: String(formData.get("password") || ""),
      };

      const res = await apiRequest("/api/v1/auth/register", "POST", payload);
      if (!res.ok) {
        showAlert(alertBox, formatApiError(res.data), "error");
        return;
      }
      window.location.href = "/login?registered=1";
    });
  }

  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    const alertBox = document.getElementById("form-alert");
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const formData = new FormData(loginForm);
      const payload = {
        email: String(formData.get("email") || ""),
        password: String(formData.get("password") || ""),
      };

      const res = await apiRequest("/api/v1/auth/login", "POST", payload);
      if (!res.ok) {
        showAlert(alertBox, formatApiError(res.data), "error");
        return;
      }
      window.location.href = "/dashboard";
    });
  }

  const logoutBtn = document.getElementById("logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      await apiRequest("/api/v1/auth/logout", "POST");
      window.location.href = "/login";
    });
  }

  const profileForm = document.getElementById("profile-form");
  if (profileForm) {
    const alertBox = document.getElementById("profile-alert");
    profileForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const formData = new FormData(profileForm);
      const payload = {
        full_name: String(formData.get("full_name") || ""),
        phone: String(formData.get("phone") || "") || null,
      };
      const res = await apiRequest("/api/v1/users/me", "PATCH", payload);
      if (!res.ok) {
        showAlert(alertBox, formatApiError(res.data), "error");
        return;
      }
      showAlert(alertBox, "Profile updated successfully.", "success");
    });
  }

  const passwordForm = document.getElementById("password-form");
  if (passwordForm) {
    const alertBox = document.getElementById("password-alert");
    passwordForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const formData = new FormData(passwordForm);
      const payload = {
        current_password: String(formData.get("current_password") || ""),
        new_password: String(formData.get("new_password") || ""),
      };
      const res = await apiRequest("/api/v1/users/me/password", "POST", payload);
      if (!res.ok) {
        showAlert(alertBox, formatApiError(res.data), "error");
        return;
      }
      passwordForm.reset();
      showAlert(alertBox, "Password updated successfully.", "success");
    });
  }

  const adminAlert = document.getElementById("admin-alert");
  document.querySelectorAll(".js-toggle-role").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const userId = btn.dataset.userId;
      const nextRole = btn.dataset.nextRole;
      const res = await apiRequest(`/api/v1/admin/users/${userId}`, "PATCH", {
        role: nextRole,
      });
      if (!res.ok) {
        showAlert(adminAlert, formatApiError(res.data), "error");
        return;
      }
      window.location.reload();
    });
  });

  document.querySelectorAll(".js-toggle-active").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const userId = btn.dataset.userId;
      const nextActive = btn.dataset.nextActive === "true";
      const res = await apiRequest(`/api/v1/admin/users/${userId}`, "PATCH", {
        is_active: nextActive,
      });
      if (!res.ok) {
        showAlert(adminAlert, formatApiError(res.data), "error");
        return;
      }
      window.location.reload();
    });
  });
});
