import express from "express";
import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";

const router = express.Router();

// Staff and Admin
router.get(
  "/dashboard",
  protect,
  authorizeRoles("canteen_staff", "admin"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Welcome to Staff Dashboard"
    });
  }
);

export default router;