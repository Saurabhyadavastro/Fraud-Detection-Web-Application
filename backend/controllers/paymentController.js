// controllers/paymentController.js
const axios = require("axios");
const { v4: uuidv4 } = require("uuid");
const Transaction = require("../models/Transaction");
const User = require("../models/User");

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || "http://localhost:8000";
const ML_TIMEOUT_MS = parseInt(process.env.ML_TIMEOUT_MS || "5000", 10);

// ── Helpers ────────────────────────────────────────────────────────────────
const getISOCountry = (ip) => {
  // In production: use MaxMind GeoIP2 or ipinfo.io
  // Stub: returns random country for demo purposes
  const countries = ["US", "US", "US", "GB", "DE", "NG", "RO", "IN", "CN", "UA"];
  const idx = parseInt(ip.split(".").pop(), 10) % countries.length;
  return countries[idx];
};

const detectVPN = (ip) => {
  // In production: call an IP intelligence API
  // Stub: flag IPs starting with 10.x as VPN for demo
  return ip.startsWith("10.");
};

/**
 * Get velocity metrics for a user from MongoDB.
 * Counts transactions in the last 1h and 24h windows.
 */
async function getVelocityMetrics(userId) {
  const now = new Date();
  const oneHourAgo = new Date(now - 60 * 60 * 1000);
  const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000);

  const [lastHour, last24h] = await Promise.all([
    Transaction.countDocuments({ userId, createdAt: { $gte: oneHourAgo } }),
    Transaction.countDocuments({ userId, createdAt: { $gte: oneDayAgo } }),
  ]);
  return { lastHour, last24h };
}

// ── POST /api/payments/process ─────────────────────────────────────────────
/**
 * @desc    Submit a payment for real-time fraud evaluation
 * @access  Public (in production, require auth middleware)
 *
 * Body: {
 *   userId, amount, currency?, merchant?, description?,
 *   locationCountry?, ipAddress, deviceFingerprint
 * }
 */
exports.processPayment = async (req, res) => {
  const startTime = Date.now();

  try {
    const userId = req.user.id; // Use authenticated user ID
    const {
      amount,
      currency = "USD",
      merchant = "Unknown",
      description = "",
      ipAddress,
      deviceFingerprint,
    } = req.body;

    // ── 1. Validate required fields ────────────────────────────────────────
    if (!amount || !ipAddress || !deviceFingerprint) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: amount, ipAddress, deviceFingerprint",
      });
    }
    if (isNaN(amount) || Number(amount) <= 0) {
      return res.status(400).json({ success: false, error: "Amount must be a positive number" });
    }

    // ── 2. Load user context ───────────────────────────────────────────────
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ success: false, error: "User not found" });
    if (user.isSuspended) {
      return res.status(403).json({ success: false, error: "Account suspended", reason: user.suspendedReason });
    }

    // ── 3. Enrich request metadata ─────────────────────────────────────────
    const transactionId = `TXN-${uuidv4().toUpperCase().replace(/-/g, "").slice(0, 16)}`;
    const now = new Date();
    const locationCountry = req.body.locationCountry || getISOCountry(ipAddress);
    const isVpnDetected = detectVPN(ipAddress);
    const isNewDevice = !user.trustedDevices.some((d) => d.fingerprint === deviceFingerprint);

    // ── 4. Velocity lookup ─────────────────────────────────────────────────
    const { lastHour, last24h } = await getVelocityMetrics(userId);

    // ── 5. Build ML feature payload ────────────────────────────────────────
    const mlPayload = {
      transaction_id: transactionId,
      user_id: userId,
      amount: Number(amount),
      location_country: locationCountry,
      user_home_country: user.homeCountry,
      ip_address: ipAddress,
      device_fingerprint: deviceFingerprint,
      hour_of_day: now.getUTCHours(),
      day_of_week: now.getUTCDay() === 0 ? 6 : now.getUTCDay() - 1, // 0=Mon
      transactions_last_hour: lastHour,
      transactions_last_24h: last24h,
      account_age_days: Math.floor((now - user.createdAt) / (1000 * 60 * 60 * 24)),
      avg_transaction_amount: user.avgTransactionAmount || 100,
      is_new_device: isNewDevice,
      is_vpn_detected: isVpnDetected,
    };

    // ── 6. Call Python ML Microservice ─────────────────────────────────────
    let mlResult;
    try {
      const mlResponse = await axios.post(`${ML_SERVICE_URL}/score`, mlPayload, {
        timeout: ML_TIMEOUT_MS,
        headers: { "Content-Type": "application/json" },
      });
      mlResult = mlResponse.data;
    } catch (mlError) {
      // If ML service is down, fall back to a conservative score
      const isTimeout = mlError.code === "ECONNABORTED";
      console.error(`[ML] ${isTimeout ? "Timeout" : "Error"}: ${mlError.message}`);
      mlResult = {
        fraud_score: 65,          // Flag by default on ML failure
        risk_level: "medium",
        action: "flag",
        confidence: 0.5,
        triggered_rules: ["ML service unavailable – defaulting to manual review"],
        scored_at: now.toISOString(),
      };
    }

    // ── 7. Persist transaction to MongoDB ──────────────────────────────────
    const transaction = await Transaction.create({
      transactionId,
      userId,
      amount: Number(amount),
      currency,
      merchant,
      description,
      locationCountry,
      ipAddress,
      deviceFingerprint,
      isNewDevice,
      isVpnDetected,
      hourOfDay: now.getUTCHours(),
      dayOfWeek: mlPayload.day_of_week,
      transactionsLastHour: lastHour,
      transactionsLast24h: last24h,
      fraudScore: mlResult.fraud_score,
      riskLevel: mlResult.risk_level,
      action: mlResult.action,
      mlConfidence: mlResult.confidence,
      triggeredRules: mlResult.triggered_rules,
      mlScoredAt: new Date(mlResult.scored_at),
      ...(mlResult.action === "flag" && { adminAction: "pending" }),
    });

    // ── 8. Update user aggregate stats (fire-and-forget) ──────────────────
    User.findByIdAndUpdate(userId, {
      $inc: {
        totalTransactions: 1,
        totalFlagged: mlResult.action === "flag" ? 1 : 0,
        totalBlocked: mlResult.action === "block" ? 1 : 0,
      },
    }).catch((e) => console.error("[User update error]", e));

    // ── 9. Respond ─────────────────────────────────────────────────────────
    const latency = Date.now() - startTime;
    const statusCode = mlResult.action === "block" ? 402 : 200;

    return res.status(statusCode).json({
      success: mlResult.action !== "block",
      transactionId,
      action: mlResult.action,
      fraudScore: mlResult.fraud_score,
      riskLevel: mlResult.risk_level,
      message: {
        approve: "Transaction approved.",
        flag: "Transaction approved but flagged for manual review.",
        block: "Transaction blocked due to high fraud risk.",
      }[mlResult.action],
      triggeredRules: mlResult.triggered_rules,
      processingMs: latency,
    });
  } catch (error) {
    console.error("[processPayment] Unhandled error:", error);
    return res.status(500).json({
      success: false,
      error: "Internal server error during payment processing",
    });
  }
};

// ── GET /api/payments/transactions ────────────────────────────────────────
/**
 * @desc    Paginated transaction list for the admin dashboard
 */
exports.getTransactions = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      action,
      riskLevel,
      adminAction,
      userId,
      sortBy = "createdAt",
      order = "desc",
    } = req.query;

    const filter = {};
    if (action) filter.action = action;
    if (riskLevel) filter.riskLevel = riskLevel;
    if (adminAction) filter.adminAction = adminAction;
    if (userId) filter.userId = userId;

    const sort = { [sortBy]: order === "asc" ? 1 : -1 };
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [transactions, total] = await Promise.all([
      Transaction.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(parseInt(limit))
        .populate("userId", "name email homeCountry")
        .lean(),
      Transaction.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: transactions,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("[getTransactions]", error);
    return res.status(500).json({ success: false, error: "Failed to retrieve transactions" });
  }
};

// ── GET /api/payments/stats ────────────────────────────────────────────────
/**
 * @desc    Aggregate stats for the dashboard overview cards
 */
exports.getDashboardStats = async (req, res) => {
  try {
    const [totals, recent24h, scoreDistribution] = await Promise.all([
      Transaction.aggregate([
        {
          $group: {
            _id: "$action",
            count: { $sum: 1 },
            totalAmount: { $sum: "$amount" },
            avgScore: { $avg: "$fraudScore" },
          },
        },
      ]),
      Transaction.aggregate([
        { $match: { createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } },
        { $group: { _id: "$action", count: { $sum: 1 } } },
      ]),
      Transaction.aggregate([
        {
          $bucket: {
            groupBy: "$fraudScore",
            boundaries: [0, 20, 40, 60, 80, 100],
            default: "100",
            output: { count: { $sum: 1 } },
          },
        },
      ]),
    ]);

    const stats = { approve: {}, flag: {}, block: {} };
    totals.forEach(({ _id, ...rest }) => (stats[_id] = rest));

    return res.json({
      success: true,
      data: {
        totals: stats,
        last24h: recent24h,
        scoreDistribution,
      },
    });
  } catch (error) {
    console.error("[getDashboardStats]", error);
    return res.status(500).json({ success: false, error: "Failed to retrieve stats" });
  }
};

// ── PATCH /api/payments/:id/review ────────────────────────────────────────
/**
 * @desc    Admin manually approves or rejects a flagged transaction
 */
exports.reviewTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    const { adminAction, adminNotes } = req.body;
    const adminId = req.user?._id; // requires auth middleware

    if (!["approved", "rejected"].includes(adminAction)) {
      return res.status(400).json({ success: false, error: "adminAction must be 'approved' or 'rejected'" });
    }

    const transaction = await Transaction.findByIdAndUpdate(
      id,
      {
        adminAction,
        adminNotes,
        adminReviewedBy: adminId,
        adminReviewedAt: new Date(),
      },
      { new: true }
    );

    if (!transaction) return res.status(404).json({ success: false, error: "Transaction not found" });

    return res.json({ success: true, data: transaction });
  } catch (error) {
    console.error("[reviewTransaction]", error);
    return res.status(500).json({ success: false, error: "Failed to update transaction" });
  }
};
