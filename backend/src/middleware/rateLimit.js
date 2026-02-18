import rateLimit from 'express-rate-limit';

/**
 * General API rate limiter
 */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  // NOTE:
  // This app does periodic polling from the UI (dashboards, notifications).
  // 200/15min can be hit surprisingly quickly on shared networks (office/VPN/NAT) or with multiple tabs open.
  max: 600, // limit each IP to 600 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

/**
 * Strict rate limiter for auth endpoints (login/register/verify-otp)
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  // 5/15min is too strict for real usage and especially painful behind NAT/shared IPs.
  max: 20,
  message: 'Too many authentication attempts, please try again later.',
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers including `Retry-After`
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  // Count only failed attempts (e.g., 401/403/400), not successful logins.
  skipSuccessfulRequests: true,
  // Reduce "shared IP" false-positives by also using email when available.
  keyGenerator: (req) => {
    const email = (req.body?.email || '').toString().toLowerCase().trim();
    return email ? `${req.ip}:${email}` : req.ip;
  },
});

/**
 * OTP rate limiter
 */
export const otpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 6, // limit each IP+email to 6 OTP requests per hour
  message: 'Too many OTP requests, please try again later.',
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers including `Retry-After`
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  keyGenerator: (req) => {
    const email = (req.body?.email || '').toString().toLowerCase().trim();
    return email ? `${req.ip}:${email}` : req.ip;
  },
});

/**
 * Milder limiter for OTP verification.
 * Actual OTP validation already enforces max attempts per OTP record (see `utils/otp.js`),
 * this is mainly to avoid abuse and accidental hammering.
 */
export const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30,
  message: 'Too many OTP verification attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const email = (req.body?.email || '').toString().toLowerCase().trim();
    return email ? `${req.ip}:${email}` : req.ip;
  },
});
