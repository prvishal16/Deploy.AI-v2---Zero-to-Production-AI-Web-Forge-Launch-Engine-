import express from "express";
import { GoogleAuth, LoginEmail, Logout, RegisterEmail } from "../controller/userAuth.js";
import { isAuthenticated } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimit.js";
import currentUser from "../controller/userData.js";

const auth = express.Router();

auth.post("/google", authLimiter, GoogleAuth);
auth.post("/login", authLimiter, LoginEmail);
auth.post("/register", authLimiter, RegisterEmail);
auth.get("/me", isAuthenticated, currentUser);
auth.post("/logout", Logout);
auth.get("/logout", Logout);

export default auth;
