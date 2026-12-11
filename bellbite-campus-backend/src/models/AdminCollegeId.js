import mongoose from "mongoose";

const adminCollegeIdSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
    },
    registeredAt: {
      type: Date,
      default: Date.now,
    },
  },
  { collection: "registered_admin_college_ids" }
);

const AdminCollegeId = mongoose.model("AdminCollegeId", adminCollegeIdSchema);

export default AdminCollegeId;
