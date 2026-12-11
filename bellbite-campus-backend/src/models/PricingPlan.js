import mongoose from "mongoose";

const featureSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const pricingPlanSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    audience: {
      type: String,
      required: true,
      enum: ["student", "canteen"],
    },
    priceInr: { type: Number, required: true, min: 0 },
    billingPeriodDays: { type: Number, required: true, default: 30, min: 1 },
    trialEligible: { type: Boolean, default: false },
    trialDays: { type: Number, default: 30, min: 0 },
    features: { type: [featureSchema], default: [] },
    limits: {
      menuItems: { type: Number, default: 0 },
      monthlyOrders: { type: Number, default: 0 },
      analyticsDays: { type: Number, default: 7 },
    },
    isActive: { type: Boolean, default: true },
    razorpayPlanId: { type: String, trim: true, default: null },
  },
  { timestamps: true }
);

const PricingPlan = mongoose.model("PricingPlan", pricingPlanSchema);

export default PricingPlan;
