const mongoose = require("mongoose");

const videoSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, default: "", trim: true, maxlength: 5000 },
    videoUrl: { type: String, required: true },
    // ID of the file in storage (Cloudinary public_id or local filename),
    // needed to delete the file when the video is deleted.
    storageId: { type: String, default: "" },
    storageProvider: { type: String, enum: ["cloudinary", "local"], default: "cloudinary" },
    thumbnailUrl: { type: String, default: "" },
    thumbnailStorageId: { type: String, default: "" },
    duration: { type: Number, default: 0 }, // seconds
    tags: { type: [String], default: [] },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    views: { type: Number, default: 0, min: 0 },
    // Counters kept in sync with the Like and Comment collections, so the feed
    // can show "1.2K likes" without an extra query per video.
    likesCount: { type: Number, default: 0, min: 0 },
    commentsCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

// Indexes match the queries the app actually runs:
videoSchema.index({ createdAt: -1 }); // home feed, newest first
videoSchema.index({ views: -1 }); // "Popular" sort
videoSchema.index({ uploadedBy: 1, createdAt: -1 }); // channel page / My Videos
videoSchema.index({ tags: 1 }); // related videos

videoSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    delete ret.storageId;
    delete ret.thumbnailStorageId;
    return ret;
  },
});

module.exports = mongoose.model("Video", videoSchema);
