const mongoose = require("mongoose");
const AppError = require("./AppError");

// Small hand-written validators. Every value from the client is checked to be
// the type we expect. This also blocks NoSQL injection: a body like
// { "email": { "$gt": "" } } is an object, not a string, so it is rejected
// before it can reach a MongoDB query.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const isNonEmptyString = (v) => typeof v === "string" && v.trim().length > 0;

const optionalString = (v) => v === undefined || typeof v === "string";

const isValidEmail = (v) => typeof v === "string" && EMAIL_RE.test(v.trim());

// At least 8 characters with at least one letter and one number.
const isStrongPassword = (v) =>
  typeof v === "string" && v.length >= 8 && v.length <= 128 && /[A-Za-z]/.test(v) && /\d/.test(v);

const isValidObjectId = (v) => typeof v === "string" && mongoose.Types.ObjectId.isValid(v) && /^[a-f\d]{24}$/i.test(v);

// Throws a 400 with all problems at once, so the form can show every error.
const assertValid = (errors) => {
  const fields = Object.keys(errors);
  if (fields.length > 0) {
    throw new AppError(errors[fields[0]], 400, errors);
  }
};

// "react, node , react" -> ["react", "node"]  (max 10 tags, 30 chars each)
const parseTags = (input) => {
  if (input === undefined || input === null || input === "") return [];
  const list = Array.isArray(input) ? input : String(input).split(",");
  const clean = list
    .filter((t) => typeof t === "string")
    .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
    .filter((t) => t.length > 0 && t.length <= 30);
  return [...new Set(clean)].slice(0, 10);
};

// Escape characters that have special meaning in regular expressions, so a
// search for "c++" or ".*" is treated as plain text (prevents ReDoS / regex injection).
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = {
  isNonEmptyString,
  optionalString,
  isValidEmail,
  isStrongPassword,
  isValidObjectId,
  assertValid,
  parseTags,
  escapeRegex,
};
