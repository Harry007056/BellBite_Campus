import mongoose from "mongoose";

const subscriptionPaymentSchema = new mongoose.Schema(
  {
    subscription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subscription",
      default: null,
    },
    ownerType: {
      type: String,
      required: true,
      enum: ["user", "canteen"],
    },
    ownerId: { type: mongoose.Schema.Types.ObjectId, required: true },
    plan: { type: mongoose.Schema.Types.ObjectId, ref: "PricingPlan", required: true },
    amountInPaise: { type: Number, required: true, min: 1 },
    currency: { type: String, required: true, default: "INR" },
    status: {
      type: String,
      required: true,
      enum: ["created", "authorized", "captured", "failed", "refunded"],
      default: "created",
    },
    razorpayOrderId: { type: String, trim: true, default: null },
    razorpayPaymentId: { type: String, trim: true, default: null },
    razorpaySignature: { type: String, trim: true, default: null },
    providerSubscriptionId: { type: String, trim: true, default: null },
    receiptNumber: { type: String, required: true, unique: true },
    failureReason: { type: String, trim: true, default: null },
  },
  { timestamps: true }
);

subscriptionPaymentSchema.index({ ownerType: 1, ownerId: 1, createdAt: -1 });
subscriptionPaymentSchema.index({ razorpayOrderId: 1 }, { unique: true, sparse: true });

const SubscriptionPayment = mongoose.model("SubscriptionPayment", subscriptionPaymentSchema);

export default SubscriptionPayment;
