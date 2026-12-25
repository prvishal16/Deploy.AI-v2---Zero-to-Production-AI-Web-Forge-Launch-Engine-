import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import UserDatabase from "../model/user.js";
import { getCookieOptions, getJwtSecret } from "../config/env.js";
import { PLANS } from "../config/plan.js";
import { publicUser } from "../utils/serialize.js";
import { verifyFirebaseIdToken } from "../services/googleAuth.js";

const DUMMY_HASH = bcrypt.hashSync("deploy-ai-placeholder-password", 10);

function issueSession(res, user) {
  const token = jwt.sign({ userid: user._id.toString() }, getJwtSecret(), { expiresIn: "7d" });
  res.cookie("token", token, getCookieOptions());
}

function clearSession(res) {
  const { maxAge, ...options } = getCookieOptions();
  res.clearCookie("token", options);
}

export const GoogleAuth = async (req, res, next) => {
  try {
    const { idToken } = req.body || {};
    let profile;
    try {
      profile = await verifyFirebaseIdToken(idToken);
    } catch {
      return res.status(401).json({
        message: "Google sign-in could not be verified. Please close the popup and try again.",
        success: false,
      });
    }

    let user = await UserDatabase.findOne({ email: profile.email });
    if (user?.isTestAccount) {
      return res.status(403).json({
        message: "That email belongs to a shared test account. Use the email and password form instead.",
        success: false,
      });
    }

    if (!user) {
      const fallbackName = profile.email.split("@")[0].slice(0, 80) || "Builder";
      user = await UserDatabase.create({
        name: (profile.name || fallbackName).slice(0, 80),
        email: profile.email,
        avatar: profile.picture ? profile.picture.slice(0, 500) : "",
        credit: PLANS.free.credits,
        plan: "free",
        googleId: profile.uid,
      });
    } else if (!user.googleId) {
      user.googleId = profile.uid;
      if (!user.avatar && profile.picture) user.avatar = profile.picture.slice(0, 500);
      await user.save();
    }

    issueSession(res, user);
    return res.status(200).json({ message: "Signed in.", success: true, user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
};

export const LoginEmail = async (req, res, next) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required.", success: false });
    }
    if (email.length > 254 || password.length > 200) {
      return res.status(400).json({ message: "Email or password is too long.", success: false });
    }

    const user = await UserDatabase.findOne({ email }).select("+passwordHash");
    let valid = false;
    if (user?.passwordHash) {
      valid = await bcrypt.compare(password, user.passwordHash);
    } else {
      await bcrypt.compare(password, DUMMY_HASH);
    }

    if (!user || !valid) {
      return res.status(401).json({ message: "Incorrect email or password.", success: false });
    }

    issueSession(res, user);
    return res.status(200).json({ message: "Signed in.", success: true, user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const RegisterEmail = async (req, res, next) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";

    if (!email || !password) {
      return res.status(400).json({ message: "Name, email and password are required.", success: false });
    }
    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      return res.status(400).json({ message: "Enter a valid email address.", success: false });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters.", success: false });
    }
    if (password.length > 200) {
      return res.status(400).json({ message: "Password is too long.", success: false });
    }
    if (rawName.length > 80) {
      return res.status(400).json({ message: "Name must be 80 characters or fewer.", success: false });
    }

    const existing = await UserDatabase.findOne({ email });
    if (existing) {
      return res.status(409).json({
        message: "An account with this email already exists. Sign in instead.",
        success: false,
        code: "EMAIL_TAKEN",
      });
    }

    const name = rawName || email.split("@")[0].slice(0, 80) || "Builder";
    const passwordHash = await bcrypt.hash(password, 10);
    let user;
    try {
      user = await UserDatabase.create({
        name,
        email,
        passwordHash,
        credit: PLANS.free.credits,
        plan: "free",
      });
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({
          message: "An account with this email already exists. Sign in instead.",
          success: false,
          code: "EMAIL_TAKEN",
        });
      }
      throw error;
    }

    issueSession(res, user);
    return res.status(201).json({ message: "Account created.", success: true, user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
};

export const Logout = async (req, res) => {
  clearSession(res);
  return res.status(200).json({ message: "Signed out.", success: true });
};
