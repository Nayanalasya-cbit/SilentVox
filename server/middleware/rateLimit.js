const { rateLimit } = require("express-rate-limit");

const skip = () => process.env.NODE_ENV === "test";

// Slows down password-guessing attacks on login/register.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many attempts, please try again in 15 minutes" },
  skip,
});

// General limit for the whole API.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests, please slow down" },
  skip,
});

const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Upload limit reached, please try again later" },
  skip,
});

module.exports = { authLimiter, apiLimiter, uploadLimiter };
