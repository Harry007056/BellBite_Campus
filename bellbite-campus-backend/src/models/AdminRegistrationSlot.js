import mongoose from "mongoose";

const adminRegistrationSlotSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "primary-admin" },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reservedUntil: { type: Date, default: null },
  },
  { versionKey: false }
);

const AdminRegistrationSlot = mongoose.model(
  "AdminRegistrationSlot",
  adminRegistrationSlotSchema
);

export default AdminRegistrationSlot;
