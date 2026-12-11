import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
  {
    ownerType: {
      type: String,
      required: true,
      enum: ["user", "canteen"],
    },
    ownerId: { type: mongoose.Schema.Types.ObjectId, required: true },
    plan: { type: mongoose.Schema.Types.ObjectId, ref: "PricingPlan", required: true },
    status: {
      type: String,
      required: true,
      enum: ["trialing", "active", "past_due", "cancelled", "expired"],
      default: "expired",
    },
    startAt: { type: Date, required: true },
    currentPeriodStart: { type: Date, required: true },
    currentPeriodEnd: { type: Date, required: true },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    cancelledAt: { type: Date, default: null },
    trialStartedAt: { type: Date, default: null },
    trialEndsAt: { type: Date, default: null },
    providerSubscriptionId: { type: String, trim: true, default: null },
    providerCustomerId: { type: String, trim: true, default: null },
  },
  { timestamps: true }
);

subscriptionSchema.index({ ownerType: 1, ownerId: 1 }, { unique: true });
subscriptionSchema.index({ status: 1, currentPeriodEnd: 1 });

const Subscription = mongoose.model("Subscription", subscriptionSchema);

export default Subscription;
