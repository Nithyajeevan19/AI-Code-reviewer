import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/UserModel.js";
import { getJwtSecret } from "../middlewares/authMiddleware.js";

const ensureDbConnected = (res) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      message: "Database unavailable. Please try again shortly.",
      ok: false
    });
    return false;
  }
  return true;
};

export const authenticateUserRegister = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const { username, password, email } = req.body;
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const trimmedUsername = typeof username === "string" ? username.trim() : "";

    if (!trimmedUsername || !normalizedEmail || !password) {
      return res.status(400).json({
        message: "All fields are required",
        ok: false
      });
    }

    if (!normalizedEmail.includes("@")) {
      return res.status(400).json({
        message: "Invalid email format",
        ok: false
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters long",
        ok: false
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({
        message: "User already exists with this email",
        ok: false
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await User.create({
      username: trimmedUsername,
      email: normalizedEmail,
      password: hashedPassword,
    });

    res.status(201).json({
      message: "User created successfully",
      result: {
        id: newUser._id,
        username: newUser.username,
        email: newUser.email
      },
      ok: true
    });

  } catch (err) {
    console.error("Registration Error Details:", err);
    res.status(500).json({
      message: "Server error",
      ok: false
    });
  }
};


export const authenticateUserLogin = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;

    const { email, password } = req.body;
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!normalizedEmail || !password) {
      return res.status(400).json({
        message: "Email and password are required",
        ok: false
      });
    }

    if (!normalizedEmail.includes("@")) {
      return res.status(400).json({
        message: "Invalid email format",
        ok: false
      });
    }

    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(400).json({
        message: "Email not registered",
        ok: false
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        message: "Password doesn't match",
        ok: false
      });
    }

    const accesstoken = jwt.sign(
      { id: user._id, email: user.email, username: user.username },
      getJwtSecret(),
      { expiresIn: "2h" }
    );

    res.status(200).json({
      message: "Login successful",
      result: {
        id: user._id,
        username: user.username,
        email: user.email
      },
      jwt_token: accesstoken,
      ok: true
    });

  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      message: "Server error",
      ok: false
    });
  }
};