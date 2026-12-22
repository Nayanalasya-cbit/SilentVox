const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 50 },
    email: {
      type: String,
      required: true,
      unique: true, // creates a unique index: two accounts can't share an email
      lowercase: true, // "A@x.com" and "a@x.com" are the same account
      trim: true,
    },
    // select: false means password is never returned by queries unless asked for
    // explicitly with .select("+password") (only the login controller does that).
    password: { type: String, required: true, select: false },
    bio: { type: String, default: "", maxlength: 300 },
    // Stored as counters (denormalised) so profile pages don't need to count
    // documents on every request.
    subscribersCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

// Never leak the password hash or internal __v in JSON responses.
userSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("User", userSchema);
