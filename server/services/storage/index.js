const { isCloudinaryConfigured } = require("../../config/env");

// Strategy pattern: the controllers call storage.saveVideo(file) and don't
// care whether the file ends up on Cloudinary or on the local disk.
const getStorage = () => {
  if (isCloudinaryConfigured()) return require("./cloudinaryStorage");
  if (process.env.NODE_ENV === "production") {
    throw new Error("Cloudinary must be configured in production");
  }
  return require("./localStorage");
};

module.exports = { getStorage };
