const express = require("express");
const user = require("../controllers/userController");
const { protect, optionalAuth } = require("../middleware/auth");

const router = express.Router();

router.patch("/me", protect, user.updateMe);
router.get("/me/subscriptions", protect, user.getMySubscriptions);

router.get("/:id", optionalAuth, user.getUserProfile);
router.get("/:id/videos", user.getUserVideos);
router.post("/:id/subscribe", protect, user.subscribe);
router.delete("/:id/subscribe", protect, user.unsubscribe);

module.exports = router;
