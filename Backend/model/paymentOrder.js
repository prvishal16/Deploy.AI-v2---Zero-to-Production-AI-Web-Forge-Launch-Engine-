import mongoose from "mongoose";

const paymentOrderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Userdata",
      required: true,
      index: true,
    },
    plan: {
      type: String,
      enum: ["pro", "enterprise"],
      required: true,
    },
    amount: { type: Number, required: true },
    currency: { type: String, default: "INR" },
    credits: { type: Number, required: true },
    receipt: { type: String, required: true, unique: true },
    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String, default: null },
    razorpaySignature: { type: String, default: null },
    status: {
      type: String,
      enum: ["created", "paid", "failed", "cancelled"],
      default: "created",
      index: true,
    },
    credited: { type: Boolean, default: false },
    creditedAt: { type: Date, default: null },
    paidAt: { type: Date, default: null },
    failureReason: { type: String, default: null },
    paymentMethod: { type: String, default: null },
  },
  { timestamps: true },
);

paymentOrderSchema.index(
  { razorpayPaymentId: 1 },
  { unique: true, partialFilterExpression: { razorpayPaymentId: { $type: "string" } } },
);

const PaymentOrder = mongoose.model("PaymentOrder", paymentOrderSchema);
export default PaymentOrder;
