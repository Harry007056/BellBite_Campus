import express from "express";
import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";
import {
  getDashboardOverview,
  getSalesAnalytics,
} from "../controllers/adminController.js";

const router = express.Router();

// Admin only
router.get(
  "/dashboard",
  protect,
  authorizeRoles("admin"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Welcome to Admin Dashboard"
    });//
  }
);



router.get(
  "/dashboard",
  protect,
  authorizeRoles("admin"),
  getDashboardOverview
);

router.get(
  "/analytics/sales",
  protect,
  authorizeRoles("admin"),
  getSalesAnalytics
);

export default router;