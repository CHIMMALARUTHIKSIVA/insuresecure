const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9][0-9\s\-]{6,18}[0-9]$/;

export function getUtf8ByteLength(value) {
  return new TextEncoder().encode(value || "").length;
}

export function getPasswordChecks(password) {
  const value = password || "";
  const minLength = value.length >= 8;
  const maxBytes = getUtf8ByteLength(value) <= 72;
  const hasUpper = /[A-Z]/.test(value);
  const hasLower = /[a-z]/.test(value);
  const hasDigit = /\d/.test(value);

  return {
    minLength,
    maxBytes,
    hasUpper,
    hasLower,
    hasDigit,
    isValid: minLength && maxBytes && hasUpper && hasLower && hasDigit,
  };
}

export function validatePasswordStrength(password) {
  const checks = getPasswordChecks(password);
  if (!checks.minLength) {
    return "Password must be at least 8 characters long.";
  }
  if (!checks.maxBytes) {
    return "Password must not exceed 72 bytes.";
  }
  if (!checks.hasUpper) {
    return "Password must include at least one uppercase letter.";
  }
  if (!checks.hasLower) {
    return "Password must include at least one lowercase letter.";
  }
  if (!checks.hasDigit) {
    return "Password must include at least one digit.";
  }
  return "";
}

export function validateRegisterForm({ full_name, email, phone, password, confirmPassword }) {
  const errors = {};

  const normalizedName = (full_name || "").trim().replace(/\s+/g, " ");
  if (normalizedName.length < 2 || normalizedName.length > 120) {
    errors.full_name = "Full name must be between 2 and 120 characters.";
  }

  const normalizedEmail = (email || "").trim().toLowerCase();
  if (!normalizedEmail || !EMAIL_PATTERN.test(normalizedEmail)) {
    errors.email = "Enter a valid email address.";
  }

  const cleanedPhone = (phone || "").trim();
  if (cleanedPhone && !PHONE_PATTERN.test(cleanedPhone)) {
    errors.phone = "Phone number must be 8–20 characters (digits, spaces, or hyphens).";
  }

  const passwordError = validatePasswordStrength(password);
  if (passwordError) {
    errors.password = passwordError;
  }

  if (confirmPassword !== undefined && password !== confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
  };
}

export function validateLoginForm({ email, password }) {
  const errors = {};

  const normalizedEmail = (email || "").trim().toLowerCase();
  if (!normalizedEmail || !EMAIL_PATTERN.test(normalizedEmail)) {
    errors.email = "Enter a valid email address.";
  }

  if (!password) {
    errors.password = "Password is required.";
  }

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
  };
}
