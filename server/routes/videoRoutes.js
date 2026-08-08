const express = require("express");
const {
  uploadVideo,
  getAllVideos,
} = require("../controllers/videoController");

const { protect } = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();

router.get("/", getAllVideos);

router.post(
  "/upload",
  protect,
  upload.single("video"),
  uploadVideo
);

module.exports = router;