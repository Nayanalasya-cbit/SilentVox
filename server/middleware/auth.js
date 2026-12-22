const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("../utils/AppError");

const getTokenFromHeader = (req) => {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  return scheme === "Bearer" && token ? token : null;
};

const loadUser = async (token) => {
  const decoded = jwt.verify(token, process.env.JWT_SECRET); // throws if invalid or expired
  return User.findById(decoded.id);
};

// Route requires a logged-in user. Sets req.user.
const protect = async (req, res, next) => {
  const token = getTokenFromHeader(req);
  if (!token) throw new AppError("Not authorized, no token provided", 401);

  let user;
  try {
    user = await loadUser(token);
  } catch {
    throw new AppError("Not authorized, invalid or expired token", 401);
  }
  // The token can be valid while the account no longer exists.
  if (!user) throw new AppError("Not authorized, user no longer exists", 401);

  req.user = user;
  next();
};

// Route works for everyone, but knows who you are if you send a token
// (e.g. to show whether *you* liked this video). Bad tokens are ignored.
const optionalAuth = async (req, res, next) => {
  const token = getTokenFromHeader(req);
  if (token) {
    try {
      req.user = await loadUser(token);
    } catch {
      req.user = null;
    }
  }
  next();
};

module.exports = { protect, optionalAuth };
