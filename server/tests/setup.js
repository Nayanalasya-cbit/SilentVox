// Runs before each test file: test settings + a separate test database.
const os = require("os");
const path = require("path");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-tests-123";
process.env.MONGO_URL = process.env.MONGO_URL_TEST || "mongodb://127.0.0.1:27017/silentvox_test";
process.env.UPLOAD_DIR = path.join(os.tmpdir(), "silentvox-test-uploads");
// Small limit so the "file too large" test doesn't need a 300 MB file.
process.env.MAX_VIDEO_MB = "1";
// Tests use the local storage driver, so they never upload to your real Cloudinary account.
delete process.env.CLOUDINARY_CLOUD_NAME;
delete process.env.CLOUDINARY_API_KEY;
delete process.env.CLOUDINARY_API_SECRET;
