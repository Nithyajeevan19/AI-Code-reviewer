import './config/dns.js';
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import mongoose from "mongoose";

import authenticateRoute from "./routes/authenticateRoutes.js";
import historyRoutes from "./routes/historyRoute.js";
import analysisRoutes from "./routes/analysisRoute.js";
import connectDb from './config/db.js';
import { getJwtSecret } from './middlewares/authMiddleware.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;
const mongoURI = process.env.MONGO_URI;

const defaultAllowedOrigins = [
  "https://ai-code-reviewer-liart-iota.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];
const envAllowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);
const allowedOrigins = new Set([...defaultAllowedOrigins, ...envAllowedOrigins]);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/$/, "");
    if (allowedOrigins.has(normalized)) {
      return callback(null, true);
    }
    return callback(new Error("Not allowed by CORS"));
  },
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true
}));

app.use(express.json({ limit: "256kb" }));

// Health check endpoint
app.get("/", (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.json({
    success: true,
    message: "Backend is running",
    db: dbConnected ? "connected" : "disconnected"
  });
});

app.use("/api", authenticateRoute);
app.use("/api/history", historyRoutes);
app.use("/api/analysis", analysisRoutes);

const connectWithRetry = async () => {
  const connected = await connectDb(mongoURI);
  if (!connected) {
    setTimeout(connectWithRetry, 10000);
  }
};

const serverRunning = async () => {
  try {
    // Validate critical JWT config on startup (throws in production if unset)
    getJwtSecret();

    await connectDb(mongoURI);
    if (mongoose.connection.readyState !== 1) {
      setTimeout(connectWithRetry, 10000);
    }

    app.listen(port, () => {
      console.log(`Server started on port ${port}`);
    });
  } catch (error) {
    console.error("Server startup error:", error.message);
    process.exit(1);
  }
};

serverRunning();


