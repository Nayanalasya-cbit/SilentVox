const User = require("../models/User");
const Video = require("../models/Video");
const Subscription = require("../models/Subscription");
const AppError = require("../utils/AppError");
const { getPagination, buildPage } = require("../utils/pagination");
const { isNonEmptyString, optionalString, isValidObjectId, assertValid } = require("../utils/validators");
const { UPLOADER_FIELDS } = require("./videoController");

const findUserOr404 = async (id) => {
  if (!isValidObjectId(id)) throw new AppError("Invalid user id", 400);
  const user = await User.findById(id);
  if (!user) throw new AppError("User not found", 404);
  return user;
};

// Only public fields, never the email of another user.
const publicProfile = (user) => ({
  _id: user._id,
  name: user.name,
  bio: user.bio,
  subscribersCount: user.subscribersCount,
  createdAt: user.createdAt,
});

// GET /api/users/:id   (channel page header)
const getUserProfile = async (req, res) => {
  const user = await findUserOr404(req.params.id);

  const [videosCount, viewsAgg, isSubscribed] = await Promise.all([
    Video.countDocuments({ uploadedBy: user._id }),
    Video.aggregate([{ $match: { uploadedBy: user._id } }, { $group: { _id: null, total: { $sum: "$views" } } }]),
    req.user ? Subscription.exists({ subscriber: req.user._id, channel: user._id }).then(Boolean) : false,
  ]);

  res.json({
    user: publicProfile(user),
    stats: { videosCount, totalViews: viewsAgg[0]?.total || 0 },
    isSubscribed,
    isOwnProfile: Boolean(req.user && req.user._id.equals(user._id)),
  });
};

// GET /api/users/:id/videos?page=1&sort=latest|popular
const getUserVideos = async (req, res) => {
  const user = await findUserOr404(req.params.id);
  const pageInfo = getPagination(req.query);
  const sort = req.query.sort === "popular" ? { views: -1, createdAt: -1 } : { createdAt: -1 };
  const filter = { uploadedBy: user._id };

  const [videos, total] = await Promise.all([
    Video.find(filter).sort(sort).skip(pageInfo.skip).limit(pageInfo.limit).populate("uploadedBy", UPLOADER_FIELDS),
    Video.countDocuments(filter),
  ]);
  const { items, pagination } = buildPage(videos, total, pageInfo);
  res.json({ videos: items, pagination });
};

// PATCH /api/users/me   { name?, bio? }
const updateMe = async (req, res) => {
  const { name, bio } = req.body || {};
  const errors = {};
  if (name !== undefined && (!isNonEmptyString(name) || name.trim().length > 50)) {
    errors.name = "Name is required (max 50 characters)";
  }
  if (!optionalString(bio) || (bio && bio.length > 300)) errors.bio = "Bio must be text (max 300 characters)";
  assertValid(errors);

  if (name !== undefined) req.user.name = name.trim();
  if (bio !== undefined) req.user.bio = bio.trim();
  await req.user.save();
  res.json({ user: req.user });
};

// POST /api/users/:id/subscribe   (idempotent)
const subscribe = async (req, res) => {
  const channel = await findUserOr404(req.params.id);
  if (channel._id.equals(req.user._id)) throw new AppError("You cannot subscribe to yourself", 400);

  try {
    await Subscription.create({ subscriber: req.user._id, channel: channel._id });
    await User.updateOne({ _id: channel._id }, { $inc: { subscribersCount: 1 } });
  } catch (error) {
    if (error.code !== 11000) throw error; // already subscribed
  }
  const { subscribersCount } = await User.findById(channel._id).select("subscribersCount");
  res.json({ subscribed: true, subscribersCount });
};

// DELETE /api/users/:id/subscribe
const unsubscribe = async (req, res) => {
  const channel = await findUserOr404(req.params.id);
  const { deletedCount } = await Subscription.deleteOne({ subscriber: req.user._id, channel: channel._id });
  if (deletedCount) {
    await User.updateOne({ _id: channel._id, subscribersCount: { $gt: 0 } }, { $inc: { subscribersCount: -1 } });
  }
  const { subscribersCount } = await User.findById(channel._id).select("subscribersCount");
  res.json({ subscribed: false, subscribersCount });
};

// GET /api/users/me/subscriptions   (channels I follow, for the sidebar)
const getMySubscriptions = async (req, res) => {
  const pageInfo = getPagination(req.query, { defaultLimit: 50, maxLimit: 100 });
  const filter = { subscriber: req.user._id };
  const [subs, total] = await Promise.all([
    Subscription.find(filter).sort({ createdAt: -1 }).skip(pageInfo.skip).limit(pageInfo.limit).populate("channel", "name subscribersCount"),
    Subscription.countDocuments(filter),
  ]);
  const channels = subs.map((s) => s.channel).filter(Boolean);
  const { pagination } = buildPage(channels, total, pageInfo);
  res.json({ channels, pagination });
};

module.exports = { getUserProfile, getUserVideos, updateMe, subscribe, unsubscribe, getMySubscriptions };
