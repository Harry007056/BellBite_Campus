
import express from "express";
import { protect } from "../middleware/auth.middleware.js";
import upload from "../middleware/upload.middleware.js";

import {
  registerUser,
  loginUser,
  getProfile,
  updateProfile,
  changePassword,
  uploadProfileImage,
} from "../controllers/authController.js";

const router = express.Router();

// Authentication
router.post("/register", registerUser);
router.post("/login", loginUser);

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

export default router;
