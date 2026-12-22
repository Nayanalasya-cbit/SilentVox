// A custom error type that carries an HTTP status code.
// Controllers `throw new AppError("Video not found", 404)` and the
// central error handler turns it into a JSON response.
class AppError extends Error {
  constructor(message, statusCode = 500, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details; // optional: per-field validation errors
    this.isOperational = true; // expected error, safe to show to the user
  }
}

module.exports = AppError;
