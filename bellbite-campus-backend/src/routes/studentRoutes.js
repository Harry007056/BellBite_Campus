import express from "express";
import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";

const router = express.Router();

// All authenticated roles
router.get(
  "/dashboard",
  protect,
  authorizeRoles("student", "staff", "admin"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Welcome to BellBite Campus"
    });
  }
);

export default router;