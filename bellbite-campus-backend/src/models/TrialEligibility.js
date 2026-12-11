import mongoose from "mongoose";

const trialEligibilitySchema = new mongoose.Schema(
  {
    identityKey: { type: String, required: true, unique: true, trim: true },
    ownerType: { type: String, required: true, enum: ["user", "canteen"] },
    ownerId: { type: mongoose.Schema.Types.ObjectId, required: true },
    trialUsed: { type: Boolean, default: false },
    trialStartedAt: { type: Date, default: null },
    trialEndsAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const TrialEligibility = mongoose.model("TrialEligibility", trialEligibilitySchema);

export default TrialEligibility;
