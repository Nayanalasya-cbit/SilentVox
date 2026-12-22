const cloudinary = require("../../config/cloudinary");
const AppError = require("../../utils/AppError");

const CHUNK_SIZE = 20 * 1024 * 1024; // send big videos to Cloudinary in 20 MB pieces

// Cloudinary errors come back as { http_code, message }. Turn the common
// "file too big for your plan" error into a clear 413 for the user.
const toAppError = (error) => {
  const message = error?.message || error?.error?.message || "Upload to Cloudinary failed";
  if (/file size too large/i.test(message)) {
    return new AppError(
      "This video is larger than your Cloudinary plan allows (the free plan accepts videos up to 100 MB)",
      413
    );
  }
  return new AppError(`Video storage error: ${message}`, 502);
};

// upload_large uploads in chunks, so a dropped connection doesn't restart a
// 300 MB upload from zero. It's callback-based, so we wrap it in a Promise.
const uploadLarge = (filePath, options) =>
  new Promise((resolve, reject) => {
    cloudinary.uploader.upload_large(filePath, { ...options, chunk_size: CHUNK_SIZE }, (error, result) => {
      if (error) return reject(toAppError(error));
      if (!result?.public_id) return reject(toAppError(result?.error || result));
      resolve(result);
    });
  });

const saveVideo = async (file) => {
  const result = await uploadLarge(file.path, {
    resource_type: "video",
    folder: "silentvox/videos",
  });

  // Cloudinary can generate a thumbnail from any frame of a video just by
  // changing the URL, so no extra upload is needed.
  const thumbnailUrl = cloudinary.url(result.public_id, {
    resource_type: "video",
    format: "jpg",
    secure: true,
    transformation: [{ start_offset: "1" }, { width: 640, height: 360, crop: "fill" }],
  });

  return {
    url: result.secure_url,
    storageId: result.public_id,
    duration: Math.round(result.duration || 0),
    thumbnailUrl,
  };
};

const saveImage = async (file) => {
  try {
    const result = await cloudinary.uploader.upload(file.path, {
      resource_type: "image",
      folder: "silentvox/thumbnails",
      transformation: [{ width: 1280, height: 720, crop: "fill" }],
    });
    return { url: result.secure_url, storageId: result.public_id };
  } catch (error) {
    throw toAppError(error);
  }
};

const remove = async (storageId, resourceType = "video") => {
  if (!storageId) return;
  await cloudinary.uploader.destroy(storageId, { resource_type: resourceType });
};

module.exports = { name: "cloudinary", saveVideo, saveImage, remove };
