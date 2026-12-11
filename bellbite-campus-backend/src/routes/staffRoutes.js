import express from "express";
import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";
import { getStaffDashboard } from "../controllers/staffController.js";

const router = express.Router();

// Staff and Admin
router.get(
  "/dashboard",
  protect,
  authorizeRoles("canteen_staff", "admin"),
  getStaffDashboard
);

export default router;