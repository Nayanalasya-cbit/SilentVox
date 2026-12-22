require("dotenv").config();

const { validateEnv, isCloudinaryConfigured } = require("./config/env");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 5000;

const start = async () => {
  validateEnv();
  await connectDB(); // start accepting requests only after the database is reachable

  const app = require("./app");
  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Video storage: ${isCloudinaryConfigured() ? "Cloudinary" : "local disk (development only)"}`);
  });

  // Node stops any request after 5 minutes by default. A 300 MB video on a
  // slow connection can take longer than that, so allow 30 minutes.
  server.requestTimeout = 30 * 60 * 1000;
  server.headersTimeout = 60 * 1000;
};

start().catch((error) => {
  console.error("Startup failed:", error.message);
  process.exit(1);
});
