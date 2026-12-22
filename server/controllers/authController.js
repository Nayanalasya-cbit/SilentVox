const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { isNonEmptyString, isValidEmail, isStrongPassword, assertValid } = require("../utils/validators");

const signToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

// POST /api/auth/register
const registerUser = async (req, res) => {
  const { name, email, password } = req.body || {};

  const errors = {};
  if (!isNonEmptyString(name) || name.trim().length > 50) errors.name = "Name is required (max 50 characters)";
  if (!isValidEmail(email)) errors.email = "A valid email is required";
  if (!isStrongPassword(password)) {
    errors.password = "Password must be at least 8 characters and include a letter and a number";
  }
  assertValid(errors);

  const normalizedEmail = email.trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) {
    throw new AppError("An account with this email already exists", 409, {
      email: "An account with this email already exists",
    });
  }

  // bcrypt adds a random salt and is deliberately slow (cost factor 10),
  // so stolen hashes are very hard to crack.
  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await User.create({ name: name.trim(), email: normalizedEmail, password: hashedPassword });

  // Return a token too, so the user is logged in right after signing up.
  res.status(201).json({ user, token: signToken(user._id) });
};

// POST /api/auth/login
const loginUser = async (req, res) => {
  const { email, password } = req.body || {};

  if (!isValidEmail(email) || typeof password !== "string" || !password) {
    throw new AppError("Email and password are required", 400);
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");

  // Same message whether the email or the password is wrong, so attackers
  // can't use this endpoint to discover which emails are registered.
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new AppError("Invalid email or password", 401);
  }

  res.json({ user, token: signToken(user._id) });
};

// GET /api/auth/me  (also available as /api/auth/profile)
const getMe = async (req, res) => {
  res.json({ user: req.user });
};

module.exports = { registerUser, loginUser, getMe };
