import { rateLimit, ipKeyGenerator } from "express-rate-limit";

function jsonMessage(message, code) {
  return { message, success: false, code };
}

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: jsonMessage("Too many sign-in attempts. Please wait a few minutes and try again.", "RATE_LIMITED"),
});

export const aiIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: jsonMessage("Too many AI requests from this network. Please wait a few minutes.", "RATE_LIMITED"),
});

export const aiUserLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => `u:${req.user ? String(req.user._id) : ipKeyGenerator(req.ip)}`,
  message: jsonMessage("You have made many AI requests in a short time. Please wait a few minutes.", "RATE_LIMITED"),
});

export const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: jsonMessage("Too many payment requests. Please wait a few minutes.", "RATE_LIMITED"),
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: jsonMessage("Too many requests. Please slow down.", "RATE_LIMITED"),
});
