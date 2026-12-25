import jwt from "jsonwebtoken";
import UserDatabase from "../model/user.js";
import { getJwtSecret } from "../config/env.js";

function readToken(req) {
  if (req.cookies?.token) return req.cookies.token;
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return null;
}

export async function resolveUserFromRequest(req) {
  const token = readToken(req);
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await UserDatabase.findById(decoded.userid);
    return user || null;
  } catch {
    return null;
  }
}

export const isAuthenticated = async (req, res, next) => {
  try {
    const token = readToken(req);
    if (!token) {
      return res.status(401).json({ message: "Please sign in to continue.", success: false, user: null });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch {
      return res.status(401).json({
        message: "Your session has expired. Please sign in again.",
        success: false,
        user: null,
      });
    }

    const user = await UserDatabase.findById(decoded.userid);
    if (!user) {
      return res.status(401).json({ message: "Your session is no longer valid.", success: false, user: null });
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const optionalAuth = async (req, res, next) => {
  try {
    const user = await resolveUserFromRequest(req);
    if (user) req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};
