import express from "express";
import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";
import {
  getDashboardOverview,
  getSalesAnalytics,
} from "../controllers/adminController.js";

const router = express.Router();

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