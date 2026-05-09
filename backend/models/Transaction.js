// models/Transaction.js
const mongoose = require("mongoose");

/**
 * Transaction Schema
 * Stores every payment attempt + its ML fraud evaluation result.
 */
const TransactionSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    // ── Payer Info ─────────────────────────────────────────────────────────
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // ── Payment Data ───────────────────────────────────────────────────────
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, default: "USD", uppercase: true, maxlength: 3 },
    merchant: { type: String, default: "Unknown" },
    description: { type: String },

    // ── Context / Metadata ─────────────────────────────────────────────────
    locationCountry: { type: String, required: true, uppercase: true, maxlength: 2 },
    ipAddress: { type: String, required: true },
    deviceFingerprint: { type: String, required: true },
    isNewDevice: { type: Boolean, default: false },
    isVpnDetected: { type: Boolean, default: false },
    hourOfDay: { type: Number, min: 0, max: 23 },
    dayOfWeek: { type: Number, min: 0, max: 6 },

    // ── Velocity Context (denormalised for fast querying) ──────────────────
    transactionsLastHour: { type: Number, default: 0 },
    transactionsLast24h: { type: Number, default: 0 },

    // ── ML Evaluation Result ───────────────────────────────────────────────
    fraudScore: { type: Number, min: 0, max: 100, required: true },
    riskLevel: {
      type: String,
      enum: ["low", "medium", "high"],
      required: true,
    },
    action: {
      type: String,
      enum: ["approve", "flag", "block"],
      required: true,
      index: true,
    },
    mlConfidence: { type: Number, min: 0, max: 1 },
    triggeredRules: [{ type: String }],
    mlScoredAt: { type: Date },

    // ── Admin Review (for flagged transactions) ────────────────────────────
    adminAction: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: function () {
        // Only flagged transactions need review; others auto-resolve
        return this.action === "flag" ? "pending" : undefined;
      },
    },
    adminReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    adminNotes: { type: String },
    adminReviewedAt: { type: Date },
  },
  {
    timestamps: true,       // createdAt, updatedAt
    versionKey: false,
  }
);

// Compound index for dashboard queries
TransactionSchema.index({ action: 1, createdAt: -1 });
TransactionSchema.index({ userId: 1, createdAt: -1 });
TransactionSchema.index({ fraudScore: -1, createdAt: -1 });

module.exports = mongoose.model("Transaction", TransactionSchema);
