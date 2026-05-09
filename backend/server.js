// server.js  –  FraudShield Node/Express API
require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const cookieParser = require("cookie-parser");

const paymentRoutes = require("./routes/payments");
const authRoutes = require("./routes/auth");

// ── App Setup ──────────────────────────────────────────────────────────────
const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: { 
    origin: process.env.FRONTEND_URL || "http://localhost:3000", 
    methods: ["GET", "POST", "PATCH", "DELETE", "PUT", "OPTIONS"],
    credentials: true
  },
});

// Make io accessible in controllers via app.locals
app.locals.io = io;

// ── Middleware ─────────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({ 
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true
}));
app.use(cookieParser());
app.use(morgan("dev"));
app.use(express.json({ limit: "10kb" }));

// Rate limiting: 60 payment requests/min per IP
const paymentLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: { success: false, error: "Too many requests, slow down." },
});

// ── Routes ─────────────────────────────────────────────────────────────────
app.get("/", (_, res) =>
  res.json({
    message: "Welcome to FraudShield API",
    health: "/health",
    status: "active",
  })
);

app.use("/api/auth", authRoutes);
app.use("/api/payments", paymentLimiter, paymentRoutes);

app.get("/health", (_, res) =>
  res.json({ status: "ok", service: "FraudShield API", ts: new Date().toISOString() })
);

// ── Socket.IO ──────────────────────────────────────────────────────────────
io.on("connection", (socket) => {
  console.log(`[WS] Client connected: ${socket.id}`);
  socket.on("disconnect", () => console.log(`[WS] Client disconnected: ${socket.id}`));
});

// ── MongoDB ────────────────────────────────────────────────────────────────
const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/fraudshield";

async function startDB() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("✅ MongoDB connected");
  } catch (err) {
    console.log("⚠️ Local MongoDB failed, starting mongodb-memory-server...");
    const { MongoMemoryServer } = require("mongodb-memory-server");
    const mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    console.log("✅ MongoDB Memory Server connected");
  }
}

startDB()
  .then(() => {
    // Watch Transaction collection and broadcast new docs in real time
    try {
      const changeStream = mongoose.connection.collection("transactions").watch(
        [{ $match: { operationType: "insert" } }],
        { fullDocument: "updateLookup" }
      );
      changeStream.on("change", (event) => {
        io.emit("new_transaction", event.fullDocument);
      });
      changeStream.on("error", (err) => {
        console.warn("⚠️ Change stream error (requires replica set). Real-time updates disabled locally.");
      });
    } catch (err) {
      console.warn("⚠️ Could not start change stream:", err.message);
    }

    const PORT = process.env.PORT || 4000;
    httpServer.listen(PORT, () =>
      console.log(`🚀 FraudShield API running on http://localhost:${PORT}`)
    );
  })
  .catch((err) => {
    console.error("❌ MongoDB connection failed:", err.message);
    process.exit(1);
  });

// ── Graceful shutdown ──────────────────────────────────────────────────────
process.on("SIGTERM", async () => {
  await mongoose.connection.close();
  httpServer.close(() => process.exit(0));
});
