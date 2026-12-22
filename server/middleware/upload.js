const os = require("os");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const AppError = require("../utils/AppError");

const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime", "video/x-matroska", "video/ogg"];
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const MAX_VIDEO_MB = Number(process.env.MAX_VIDEO_MB) || 300;
const MAX_IMAGE_MB = 5;

// Uploaded files are written to a temporary folder on disk, not kept in memory.
// A 300 MB video held in RAM could crash a small server (Render's free plan has
// 512 MB in total). The controller deletes the temp files when it's done.
const TEMP_DIR = path.join(os.tmpdir(), "silentvox-uploads");
fs.mkdirSync(TEMP_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: TEMP_DIR,
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase().replace(/[^.a-z0-9]/g, "");
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_VIDEO_MB * 1024 * 1024, files: 2 },
  fileFilter: (req, file, cb) => {
    if (file.fieldname === "video" && VIDEO_TYPES.includes(file.mimetype)) return cb(null, true);
    if (file.fieldname === "thumbnail" && IMAGE_TYPES.includes(file.mimetype)) return cb(null, true);
    if (file.fieldname === "video") {
      return cb(new AppError("Only MP4, WebM, MOV, MKV or OGG videos are allowed", 400));
    }
    if (file.fieldname === "thumbnail") {
      return cb(new AppError("Thumbnail must be a JPG, PNG or WebP image", 400));
    }
    cb(new AppError(`Unexpected file field "${file.fieldname}"`, 400));
  },
});

const uploadVideoFiles = upload.fields([
  { name: "video", maxCount: 1 },
  { name: "thumbnail", maxCount: 1 },
]);

// Deletes the temporary files of a request (called after success or failure).
const removeTempFiles = async (req) => {
  const files = Object.values(req.files || {}).flat();
  await Promise.all(files.map((f) => fs.promises.rm(f.path, { force: true })));
};

// Thumbnails share multer's per-file limit with videos, so check their size here.
const checkThumbnailSize = async (req, res, next) => {
  const thumb = req.files?.thumbnail?.[0];
  if (thumb && thumb.size > MAX_IMAGE_MB * 1024 * 1024) {
    await removeTempFiles(req);
    throw new AppError(`Thumbnail is too large (max ${MAX_IMAGE_MB} MB)`, 413);
  }
  next();
};

module.exports = { uploadVideoFiles, checkThumbnailSize, removeTempFiles, MAX_VIDEO_MB, MAX_IMAGE_MB, TEMP_DIR };
