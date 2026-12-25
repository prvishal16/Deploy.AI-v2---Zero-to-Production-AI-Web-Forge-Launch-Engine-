import mongoose from "mongoose";

export default async function connectDb(uri = process.env.MONGO_URI || process.env.MONGO_URL) {
  if (!uri) {
    throw new Error("MONGO_URI is not set");
  }
  await mongoose.connect(uri);
  return mongoose.connection;
}
