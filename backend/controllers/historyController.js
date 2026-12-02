import History from "../models/HistoryModel.js";
import mongoose from "mongoose";

export const saveHistory = async (req, res) => {
  try {
    const { code, language, format, tone, analysisResult, title } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized user", ok: false });
    }

    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        message: "Database unavailable. History could not be saved.",
        ok: false,
      });
    }

    const safeTitle = String(title || `${language || "Code"} Review`).slice(0, 100);

    const newHistory = await History.create({
      userId,
      code,
      language,
      format,
      tone,
      analysisResult,
      title: safeTitle,
    });

    return res.status(201).json({
      message: "History saved successfully",
      history: newHistory,
      ok: true,
    });
  } catch (err) {
    console.error("Save history error:", err);
    res.status(500).json({ message: "Error saving history", ok: false });
  }
};

export const getUserHistory = async (req, res) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized user", ok: false });
    }

    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        message: "Database unavailable. History could not be fetched.",
        ok: false,
      });
    }

    const history = await History.find({ userId }).sort({ createdAt: -1 });
    return res.status(200).json({ history, ok: true });
  } catch (err) {
    console.error("Fetch history error:", err);
    res.status(500).json({ message: "Error fetching history", ok: false });
  }
};


