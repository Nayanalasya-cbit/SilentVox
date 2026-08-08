const cloudinary = require("../config/cloudinary");
const Video = require("../models/Video");

const uploadVideo = async (req, res) => {
  try {
    console.log("BODY:", req.body);
    console.log(
      "FILE:",
      req.file ? req.file.originalname : "NO FILE"
    );
    console.log(
      "USER:",
      req.user ? req.user._id : "NO USER"
    );

    const { title, description } = req.body;

    if (!title || !description) {
      return res.status(400).json({
        message: "Title and description are required",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Video file is required",
      });
    }

    console.log("Starting Cloudinary upload...");

    const uploadResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          resource_type: "video",
          folder: "silentvox/videos",
        },
        (error, result) => {
          if (error) {
            console.error("Cloudinary Error:", error);
            reject(error);
          } else {
            console.log(
              "Cloudinary Upload Successful:",
              result.secure_url
            );
            resolve(result);
          }
        }
      );

      stream.end(req.file.buffer);
    });

    const video = await Video.create({
      title,
      description,
      videoUrl: uploadResult.secure_url,
      uploadedBy: req.user._id,
    });

    console.log("Video saved to MongoDB:", video._id);

    res.status(201).json({
      message: "Video uploaded successfully",
      video,
    });
  } catch (error) {
    console.error("Upload Error:", error);

    res.status(500).json({
      message: error.message,
    });
  }
};

const getAllVideos = async (req, res) => {
  try {
    const videos = await Video.find()
      .populate("uploadedBy", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json(videos);
  } catch (error) {
    console.error("Get Videos Error:", error);

    res.status(500).json({
      message: error.message,
    });
  }
};

module.exports = {
  uploadVideo,
  getAllVideos,
};