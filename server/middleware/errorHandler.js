const multer = require("multer");
const { MAX_VIDEO_MB } = require("./upload");

// 404 for any /api route that doesn't exist.
const notFound = (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
};

// Every error thrown anywhere in a route ends up here (Express 5 forwards
// errors from async handlers automatically, so no try/catch is needed in
// controllers). One place decides the status code and response shape.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = err.statusCode || 500;
  let message = err.message || "Something went wrong";
  let details = err.details;

  if (err instanceof multer.MulterError) {
    status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    message = err.code === "LIMIT_FILE_SIZE" ? `File is too large (max ${MAX_VIDEO_MB} MB)` : err.message;
  } else if (err.name === "CastError") {
    status = 400; // e.g. /api/videos/not-a-valid-id
    message = `Invalid ${err.path}`;
  } else if (err.name === "ValidationError") {
    status = 400;
    details = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
    message = Object.values(details)[0];
  } else if (err.code === 11000) {
    status = 409; // unique index violated
    message = "Duplicate value";
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Invalid JSON in request body";
  } else if (err.type === "entity.too.large") {
    status = 413;
    message = "Request body is too large";
  }

  if (status >= 500) {
    console.error(err);
    // Hide internal details (stack traces, DB messages) from users in production.
    if (process.env.NODE_ENV === "production") message = "Internal server error";
  }

  res.status(status).json({ message, ...(details && { errors: details }) });
};

module.exports = { notFound, errorHandler };
