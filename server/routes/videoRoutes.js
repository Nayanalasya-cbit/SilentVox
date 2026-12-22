const express = require("express");
const video = require("../controllers/videoController");
const comment = require("../controllers/commentController");
const { protect, optionalAuth } = require("../middleware/auth");
const { uploadVideoFiles, checkThumbnailSize } = require("../middleware/upload");
const { uploadLimiter } = require("../middleware/rateLimit");

const router = express.Router();

// Fixed paths must come BEFORE "/:id", otherwise Express would treat
// "search" or "mine" as a video id.
router.get("/", video.getVideos);
router.get("/search", video.searchVideos);
router.get("/mine", protect, video.getMyVideos);
router.get("/liked", protect, video.getLikedVideos);
router.get("/subscriptions", protect, video.getSubscriptionFeed);

router.post("/upload", protect, uploadLimiter, uploadVideoFiles, checkThumbnailSize, video.uploadVideo);

router.get("/:id", optionalAuth, video.getVideoById);
router.patch("/:id", protect, video.updateVideo);
router.delete("/:id", protect, video.deleteVideo);

router.get("/:id/related", video.getRelatedVideos);
router.post("/:id/view", video.addView);
router.post("/:id/like", protect, video.likeVideo);
router.delete("/:id/like", protect, video.unlikeVideo);

router.get("/:id/comments", comment.getComments);
router.post("/:id/comments", protect, comment.addComment);

module.exports = router;
