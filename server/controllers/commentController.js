const Comment = require("../models/Comment");
const Video = require("../models/Video");
const AppError = require("../utils/AppError");
const { getPagination, buildPage } = require("../utils/pagination");
const { isNonEmptyString, isValidObjectId } = require("../utils/validators");
const { findVideoOr404 } = require("./videoController");

const validateText = (text) => {
  if (!isNonEmptyString(text) || text.trim().length > 1000) {
    throw new AppError("Comment must be 1 to 1000 characters", 400, { text: "Comment must be 1 to 1000 characters" });
  }
  return text.trim();
};

const findCommentOr404 = async (id) => {
  if (!isValidObjectId(id)) throw new AppError("Invalid comment id", 400);
  const comment = await Comment.findById(id);
  if (!comment) throw new AppError("Comment not found", 404);
  return comment;
};

// GET /api/videos/:id/comments?page=1
const getComments = async (req, res) => {
  const video = await findVideoOr404(req.params.id);
  const pageInfo = getPagination(req.query, { defaultLimit: 20 });
  const filter = { video: video._id };
  const [comments, total] = await Promise.all([
    Comment.find(filter).sort({ createdAt: -1 }).skip(pageInfo.skip).limit(pageInfo.limit).populate("user", "name"),
    Comment.countDocuments(filter),
  ]);
  const { items, pagination } = buildPage(comments, total, pageInfo);
  res.json({ comments: items, pagination });
};

// POST /api/videos/:id/comments   { text }
const addComment = async (req, res) => {
  const video = await findVideoOr404(req.params.id);
  const text = validateText(req.body?.text);

  const comment = await Comment.create({ video: video._id, user: req.user._id, text });
  await Video.updateOne({ _id: video._id }, { $inc: { commentsCount: 1 } });
  await comment.populate("user", "name");

  res.status(201).json({ comment });
};

// PATCH /api/comments/:commentId   { text }   (only the author can edit)
const updateComment = async (req, res) => {
  const comment = await findCommentOr404(req.params.commentId);
  if (!comment.user.equals(req.user._id)) throw new AppError("You can only edit your own comments", 403);

  comment.text = validateText(req.body?.text);
  await comment.save();
  await comment.populate("user", "name");
  res.json({ comment });
};

// DELETE /api/comments/:commentId
// Allowed for the comment's author OR the owner of the video (moderation).
const deleteComment = async (req, res) => {
  const comment = await findCommentOr404(req.params.commentId);
  const video = await Video.findById(comment.video).select("uploadedBy");

  const isAuthor = comment.user.equals(req.user._id);
  const isVideoOwner = video && video.uploadedBy.equals(req.user._id);
  if (!isAuthor && !isVideoOwner) {
    throw new AppError("You are not allowed to delete this comment", 403);
  }

  await Comment.deleteOne({ _id: comment._id });
  if (video) {
    await Video.updateOne({ _id: video._id, commentsCount: { $gt: 0 } }, { $inc: { commentsCount: -1 } });
  }
  res.json({ message: "Comment deleted" });
};

module.exports = { getComments, addComment, updateComment, deleteComment };
