import express from "express";
import currentUser from "../controller/userData.js";
import { isAuthenticated } from "../middleware/auth.js";

const userRoutes = express.Router();

userRoutes.get("/currentData", isAuthenticated, currentUser);

export default userRoutes;
