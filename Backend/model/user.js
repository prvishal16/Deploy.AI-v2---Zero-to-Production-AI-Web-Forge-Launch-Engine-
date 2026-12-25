import mongoose from "mongoose";
import { PLANS } from "../config/plan.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    avatar: { type: String, default: "" },
    passwordHash: { type: String, select: false },
    googleId: { type: String, default: null },
    credit: { type: Number, default: PLANS.free.credits, min: 0 },
    plan: {
      type: String,
      enum: ["free", "pro", "enterprise"],
      default: "free",
    },
    isTestAccount: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const UserDatabase = mongoose.model("Userdata", userSchema);
export default UserDatabase;
