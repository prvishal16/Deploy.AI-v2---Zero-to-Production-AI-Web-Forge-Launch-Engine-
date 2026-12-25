import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["ai", "user"],
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 20000,
    },
  },
  { timestamps: true },
);

const versionSchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    note: { type: String, default: "", maxlength: 160 },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

const websiteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Userdata",
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: "Untitled website",
      trim: true,
      maxlength: 80,
    },
    latestcode: {
      type: String,
      required: true,
      maxlength: 600000,
    },
    // Legacy field name kept for existing documents; the API exposes it as `conversation`.
    converasation: {
      type: [messageSchema],
      default: [],
    },
    deployed: {
      type: Boolean,
      default: false,
      index: true,
    },
    deployUrl: { type: String, default: null },
    slug: {
      type: String,
      unique: true,
      sparse: true,
      maxlength: 64,
    },
    publishedAt: { type: Date, default: null },
    seeded: { type: Boolean, default: false },
    allowRemix: { type: Boolean, default: false },
    versions: { type: [versionSchema], default: [] },
  },
  { timestamps: true },
);

websiteSchema.index({ user: 1, updatedAt: -1 });

const website = mongoose.model("website", websiteSchema);
export default website;
