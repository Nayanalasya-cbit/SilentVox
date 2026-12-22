const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const mongoose = require("mongoose");

const { getAllowedOrigins } = require("./config/env");
const { apiLimiter } = require("./middleware/rateLimit");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const authRoutes = require("./routes/authRoutes");
const videoRoutes = require("./routes/videoRoutes");
const commentRoutes = require("./routes/commentRoutes");
const userRoutes = require("./routes/userRoutes");
const { UPLOAD_DIR } = require("./services/storage/localStorage");

// The app is built here and started in server.js. Keeping them apart lets the
// tests import the app without opening a real network port.
const app = express();

// Render, Railway etc. sit behind a proxy; this makes req.ip the real client IP
// (needed for rate limiting).
app.set("trust proxy", 1);

// Security headers (XSS protection, no MIME sniffing, etc.).
// crossOriginResourcePolicy is relaxed so the frontend can play videos served from /uploads.
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

// CORS: only our own frontend(s) may call this API from a browser.
const allowedOrigins = getAllowedOrigins();
app.use(
  cors({
    origin: (origin, cb) => {
      // Requests without an Origin header (Postman, curl, server-to-server) are allowed.
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      cb(null, false);
    },
  })
);

app.use(express.json({ limit: "20kb" })); // JSON bodies are small; videos use multipart
if (process.env.NODE_ENV === "development") app.use(morgan("dev"));

// Health check for uptime monitors and hosting platforms.
app.get("/api/health", (req, res) => {
  const dbStates = ["disconnected", "connected", "connecting", "disconnecting"];
  res.json({ status: "ok", database: dbStates[mongoose.connection.readyState] || "unknown" });
});

app.get("/", (req, res) => res.send("SilentVox API is running"));

// Development-only file serving for the local storage driver.
app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "1d" }));

app.use("/api", apiLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/videos", videoRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/users", userRoutes);

app.use("/api", notFound);
app.use(errorHandler);

module.exports = app;
