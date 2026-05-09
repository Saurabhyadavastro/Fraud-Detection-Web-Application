// models/User.js
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

/**
 * User Schema
 * Represents both end-users (payers) and admin staff.
 */
const UserSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: ["user", "admin", "superadmin"],
      default: "user",
    },

    // ── Profile & Risk Context ─────────────────────────────────────────────
    homeCountry: { type: String, uppercase: true, maxlength: 2, default: "US" },
    accountAgeDays: {
      type: Number,
      default: 0,
      // Computed virtual in production; stored for ML feature use
    },
    trustedDevices: [
      {
        fingerprint: String,
        addedAt: { type: Date, default: Date.now },
        label: String,
      },
    ],

    // ── Aggregate Stats (denormalised for ML feature extraction speed) ─────
    totalTransactions: { type: Number, default: 0 },
    totalFlagged: { type: Number, default: 0 },
    totalBlocked: { type: Number, default: 0 },
    avgTransactionAmount: { type: Number, default: 0 },

    // ── Account Status ─────────────────────────────────────────────────────
    isActive: { type: Boolean, default: true },
    isSuspended: { type: Boolean, default: false },
    suspendedReason: { type: String },
    suspendedAt: { type: Date },

    lastLoginAt: { type: Date },
    lastLoginIp: { type: String },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// ── Instance Methods ───────────────────────────────────────────────────────
UserSchema.methods.comparePassword = async function (plaintext) {
  return bcrypt.compare(plaintext, this.passwordHash);
};

// ── Pre-save Hook ──────────────────────────────────────────────────────────
UserSchema.pre("save", async function (next) {
  if (!this.isModified("passwordHash")) return next();
  this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
  next();
});

// ── Virtuals ───────────────────────────────────────────────────────────────
UserSchema.virtual("accountAge").get(function () {
  return Math.floor((Date.now() - this.createdAt) / (1000 * 60 * 60 * 24));
});

module.exports = mongoose.model("User", UserSchema);
