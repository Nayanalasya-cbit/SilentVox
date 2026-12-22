const mongoose = require("mongoose");

// One document per (user, video) pair. A separate collection scales better than
// an array of user IDs inside each video, which would grow without limit.
const likeSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    video: { type: mongoose.Schema.Types.ObjectId, ref: "Video", required: true },
  },
  { timestamps: true }
);

// The database itself guarantees a user can like a video only once,
// even if two requests arrive at the same moment.
likeSchema.index({ user: 1, video: 1 }, { unique: true });
likeSchema.index({ user: 1, createdAt: -1 }); // "Liked videos" page

module.exports = mongoose.model("Like", likeSchema);
