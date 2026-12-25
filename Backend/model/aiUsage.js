import mongoose from "mongoose";

const aiUsageSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    day: { type: String, required: true },
    count: { type: Number, default: 0 },
  },
  { timestamps: true },
);

aiUsageSchema.index({ key: 1, day: 1 }, { unique: true });

const AiUsage = mongoose.model("AiUsage", aiUsageSchema);
export default AiUsage;
