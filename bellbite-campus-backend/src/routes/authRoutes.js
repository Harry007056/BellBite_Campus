
import express from "express";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";
import upload from "../middleware/upload.middleware.js";
import {
  adminRegistrationLimiter,
  passwordResetLimiter,
} from "../middleware/security.middleware.js";

import {
  registerUser,
  registerAdmin,
  getAdminRegistrationAvailability,
  loginUser,
  forgotPassword,
  resetPassword,
  getProfile,
  updateProfile,
  changePassword,
  uploadProfileImage,
  createStaffAdmin,
} from "../controllers/authController.js";

const router = express.Router();

// Authentication
router.post("/register", registerUser);
router.get("/admin-registration-availability", getAdminRegistrationAvailability);
router.post("/register-admin", adminRegistrationLimiter, registerAdmin);
router.post("/login", loginUser);
router.post("/forgot-password", passwordResetLimiter, forgotPassword);
router.post("/reset-password", passwordResetLimiter, resetPassword);

// User Profile Management
router.get("/profile", protect, getProfile);
router.put("/profile", protect, updateProfile);

// Password Management
router.put("/password", protect, changePassword);

// Profile Picture Upload
router.post(
  "/profile-picture",
  protect,
  upload.single("profilePicture"),
  uploadProfileImage
);

// Admin creates Staff or Admin accounts
router.post(
  "/create-staff-admin",
  protect,
  authorizeRoles("admin"),
  createStaffAdmin
);

export default router;
