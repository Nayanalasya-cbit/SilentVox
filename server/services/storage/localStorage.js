const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

// Development-only storage: saves files to server/uploads and serves them at
// /uploads. Lets you run the whole app without a Cloudinary account.
// Not for production: hosts like Render wipe the disk on every deploy.
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, "..", "..", "uploads");

const baseUrl = () => (process.env.SERVER_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, "");

// Copies multer's temporary file into the uploads folder.
const writeFile = async (file) => {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const ext = path.extname(file.originalname || "").toLowerCase().replace(/[^.a-z0-9]/g, "") || ".bin";
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
  await fs.copyFile(file.path, path.join(UPLOAD_DIR, filename));
  return filename;
};

const saveVideo = async (file) => {
  const filename = await writeFile(file);
  // No thumbnail or duration without a video processing service; the
  // frontend falls back to showing the first frame.
  return { url: `${baseUrl()}/uploads/${filename}`, storageId: filename, duration: 0, thumbnailUrl: "" };
};

const saveImage = async (file) => {
  const filename = await writeFile(file);
  return { url: `${baseUrl()}/uploads/${filename}`, storageId: filename };
};

const remove = async (storageId) => {
  if (!storageId) return;
  // path.basename stops a stored value like "../../.env" from escaping the folder
  await fs.rm(path.join(UPLOAD_DIR, path.basename(storageId)), { force: true });
};

module.exports = { name: "local", saveVideo, saveImage, remove, UPLOAD_DIR };
