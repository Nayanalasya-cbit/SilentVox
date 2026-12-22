const Video = require("../models/Video");
const Like = require("../models/Like");
const Comment = require("../models/Comment");
const Subscription = require("../models/Subscription");
const AppError = require("../utils/AppError");
const { getStorage } = require("../services/storage");
const { removeTempFiles } = require("../middleware/upload");
const { getPagination, buildPage } = require("../utils/pagination");
const {
  isNonEmptyString,
  optionalString,
  isValidObjectId,
  assertValid,
  parseTags,
  escapeRegex,
} = require("../utils/validators");

// Only public uploader fields. Emails are never exposed in video responses.
const UPLOADER_FIELDS = "name subscribersCount";

const SORTS = {
  latest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  popular: { views: -1, createdAt: -1 },
};

const findVideoOr404 = async (id) => {
  if (!isValidObjectId(id)) throw new AppError("Invalid video id", 400);
  const video = await Video.findById(id);
  if (!video) throw new AppError("Video not found", 404);
  return video;
};

// Ownership check used by update and delete. Comparing ObjectIds needs
// .equals() (or toString()), because two ObjectId objects are never ===.
const assertOwner = (video, user) => {
  if (!video.uploadedBy.equals(user._id)) {
    throw new AppError("You can only modify your own videos", 403);
  }
};

const validateVideoFields = ({ title, description }, { requireTitle }) => {
  const errors = {};
  if (requireTitle || title !== undefined) {
    if (!isNonEmptyString(title) || title.trim().length > 100) {
      errors.title = "Title is required (max 100 characters)";
    }
  }
  if (!optionalString(description) || (description && description.length > 5000)) {
    errors.description = "Description must be text (max 5000 characters)";
  }
  assertValid(errors);
};

// Runs one paginated video query and sends the standard response shape.
const sendVideoPage = async (res, filter, query, sort = SORTS.latest) => {
  const pageInfo = getPagination(query);
  const [videos, total] = await Promise.all([
    Video.find(filter)
      .sort(sort)
      .skip(pageInfo.skip)
      .limit(pageInfo.limit)
      .populate("uploadedBy", UPLOADER_FIELDS),
    Video.countDocuments(filter),
  ]);
  const { items, pagination } = buildPage(videos, total, pageInfo);
  res.json({ videos: items, pagination });
};

const buildSearchFilter = (q) => {
  const term = escapeRegex(q.trim());
  return {
    $or: [
      { title: { $regex: term, $options: "i" } },
      { description: { $regex: term, $options: "i" } },
      { tags: { $regex: term, $options: "i" } },
    ],
  };
};

// POST /api/videos/upload   (multipart/form-data: video, thumbnail?, title, description, tags)
const uploadVideo = async (req, res) => {
  try {
    await saveUploadedVideo(req, res);
  } finally {
    await removeTempFiles(req); // always clean up multer's temp files
  }
};

const saveUploadedVideo = async (req, res) => {
  const { title, description = "", tags } = req.body || {};
  validateVideoFields({ title, description }, { requireTitle: true });

  const videoFile = req.files?.video?.[0];
  if (!videoFile) throw new AppError("Video file is required", 400, { video: "Video file is required" });
  const thumbnailFile = req.files?.thumbnail?.[0];

  const storage = getStorage();
  const saved = await storage.saveVideo(videoFile);

  let thumbnail = { url: saved.thumbnailUrl, storageId: "" };
  try {
    if (thumbnailFile) thumbnail = await storage.saveImage(thumbnailFile);

    const video = await Video.create({
      title: title.trim(),
      description: description.trim(),
      tags: parseTags(tags),
      videoUrl: saved.url,
      storageId: saved.storageId,
      storageProvider: storage.name,
      duration: saved.duration,
      thumbnailUrl: thumbnail.url,
      thumbnailStorageId: thumbnail.storageId,
      uploadedBy: req.user._id,
    });

    await video.populate("uploadedBy", UPLOADER_FIELDS);
    res.status(201).json({ message: "Video uploaded successfully", video });
  } catch (error) {
    // The file is already in storage but saving to MongoDB failed:
    // delete the file so storage doesn't fill up with orphaned uploads.
    await storage.remove(saved.storageId, "video").catch(() => {});
    if (thumbnail.storageId) await storage.remove(thumbnail.storageId, "image").catch(() => {});
    throw error;
  }
};

// GET /api/videos?page=1&limit=12&sort=latest|popular|oldest&q=search&tag=react
const getVideos = async (req, res) => {
  const { q, tag } = req.query;
  const sort = SORTS[req.query.sort] || SORTS.latest;

  const filter = {};
  if (typeof q === "string" && q.trim()) Object.assign(filter, buildSearchFilter(q));
  if (typeof tag === "string" && tag.trim()) filter.tags = tag.trim().toLowerCase();

  await sendVideoPage(res, filter, req.query, sort);
};

// GET /api/videos/search?q=react   (search is required here)
const searchVideos = async (req, res) => {
  const { q } = req.query;
  if (typeof q !== "string" || !q.trim()) {
    throw new AppError("Search query is required", 400);
  }
  if (q.length > 100) throw new AppError("Search query is too long", 400);

  const sort = SORTS[req.query.sort] || SORTS.latest;
  await sendVideoPage(res, buildSearchFilter(q), req.query, sort);
};

// GET /api/videos/mine   (creator's own videos, "My Videos" page)
const getMyVideos = async (req, res) => {
  await sendVideoPage(res, { uploadedBy: req.user._id }, req.query);
};

// GET /api/videos/subscriptions   (videos from channels I follow)
const getSubscriptionFeed = async (req, res) => {
  const channelIds = await Subscription.find({ subscriber: req.user._id }).distinct("channel");
  await sendVideoPage(res, { uploadedBy: { $in: channelIds } }, req.query);
};

// GET /api/videos/liked
const getLikedVideos = async (req, res) => {
  const pageInfo = getPagination(req.query);
  const filter = { user: req.user._id };
  const [likes, total] = await Promise.all([
    Like.find(filter)
      .sort({ createdAt: -1 })
      .skip(pageInfo.skip)
      .limit(pageInfo.limit)
      .populate({ path: "video", populate: { path: "uploadedBy", select: UPLOADER_FIELDS } }),
    Like.countDocuments(filter),
  ]);
  const videos = likes.map((l) => l.video).filter(Boolean); // skip videos deleted since
  const { pagination } = buildPage(videos, total, pageInfo);
  res.json({ videos, pagination });
};

// GET /api/videos/:id   (public; also tells a logged-in viewer if they liked it)
const getVideoById = async (req, res) => {
  const video = await findVideoOr404(req.params.id);
  await video.populate("uploadedBy", UPLOADER_FIELDS);

  let isLiked = false;
  let isSubscribed = false;
  if (req.user) {
    [isLiked, isSubscribed] = await Promise.all([
      Like.exists({ user: req.user._id, video: video._id }).then(Boolean),
      Subscription.exists({ subscriber: req.user._id, channel: video.uploadedBy._id }).then(Boolean),
    ]);
  }

  res.json({ video, isLiked, isSubscribed });
};

// GET /api/videos/:id/related   (same tags first, then same creator, then popular)
const getRelatedVideos = async (req, res) => {
  const video = await findVideoOr404(req.params.id);
  const limit = Math.min(parseInt(req.query.limit, 10) || 10, 20);
  const seen = [video._id];

  const pick = async (filter, sort, n) => {
    if (n <= 0) return [];
    const found = await Video.find({ ...filter, _id: { $nin: seen } })
      .sort(sort)
      .limit(n)
      .populate("uploadedBy", UPLOADER_FIELDS);
    seen.push(...found.map((v) => v._id));
    return found;
  };

  const related = [];
  if (video.tags.length) related.push(...(await pick({ tags: { $in: video.tags } }, SORTS.popular, limit)));
  related.push(...(await pick({ uploadedBy: video.uploadedBy }, SORTS.latest, limit - related.length)));
  related.push(...(await pick({}, SORTS.popular, limit - related.length)));

  res.json({ videos: related });
};

// PATCH /api/videos/:id   (owner only: title, description, tags)
const updateVideo = async (req, res) => {
  const video = await findVideoOr404(req.params.id);
  assertOwner(video, req.user);

  const { title, description, tags } = req.body || {};
  validateVideoFields({ title, description }, { requireTitle: false });

  if (title !== undefined) video.title = title.trim();
  if (description !== undefined) video.description = description.trim();
  if (tags !== undefined) video.tags = parseTags(tags);

  await video.save();
  await video.populate("uploadedBy", UPLOADER_FIELDS);
  res.json({ message: "Video updated", video });
};

// DELETE /api/videos/:id   (owner only)
const deleteVideo = async (req, res) => {
  const video = await findVideoOr404(req.params.id);
  assertOwner(video, req.user);

  await Promise.all([
    Video.deleteOne({ _id: video._id }),
    Like.deleteMany({ video: video._id }),
    Comment.deleteMany({ video: video._id }),
  ]);

  // Remove the files too. If storage fails, the database is already clean,
  // so we log the problem instead of failing the request.
  const storage = video.storageProvider === "local" ? require("../services/storage/localStorage") : getStorage();
  await Promise.all([
    storage.remove(video.storageId, "video"),
    storage.remove(video.thumbnailStorageId, "image"),
  ]).catch((err) => console.error("Storage cleanup failed:", err.message));

  res.json({ message: "Video deleted" });
};

// POST /api/videos/:id/view
// $inc is atomic: two viewers at the same moment both get counted,
// unlike "read views, add 1, save" which can lose updates.
const addView = async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError("Invalid video id", 400);
  const video = await Video.findByIdAndUpdate(
    req.params.id,
    { $inc: { views: 1 } },
    { returnDocument: "after" }
  );
  if (!video) throw new AppError("Video not found", 404);
  res.json({ views: video.views });
};

// POST /api/videos/:id/like   (idempotent: liking twice still counts once)
const likeVideo = async (req, res) => {
  const video = await findVideoOr404(req.params.id);
  try {
    await Like.create({ user: req.user._id, video: video._id });
    await Video.updateOne({ _id: video._id }, { $inc: { likesCount: 1 } });
  } catch (error) {
    if (error.code !== 11000) throw error; // 11000 = already liked, nothing to do
  }
  const { likesCount } = await Video.findById(video._id).select("likesCount");
  res.json({ liked: true, likesCount });
};

// DELETE /api/videos/:id/like
const unlikeVideo = async (req, res) => {
  const video = await findVideoOr404(req.params.id);
  const { deletedCount } = await Like.deleteOne({ user: req.user._id, video: video._id });
  if (deletedCount) {
    await Video.updateOne({ _id: video._id, likesCount: { $gt: 0 } }, { $inc: { likesCount: -1 } });
  }
  const { likesCount } = await Video.findById(video._id).select("likesCount");
  res.json({ liked: false, likesCount });
};

module.exports = {
  uploadVideo,
  getVideos,
  getAllVideos: getVideos, // old name kept for compatibility
  searchVideos,
  getMyVideos,
  getSubscriptionFeed,
  getLikedVideos,
  getVideoById,
  getRelatedVideos,
  updateVideo,
  deleteVideo,
  addView,
  likeVideo,
  unlikeVideo,
  findVideoOr404,
  UPLOADER_FIELDS,
};
