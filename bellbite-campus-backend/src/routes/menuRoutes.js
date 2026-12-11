
import express from "express";
import upload from "../middleware/upload.middleware.js";

import {
  createMenu,
  getAllMenu,
  getMenuById,
  updateMenu,
  updateAvailability,
  deleteMenu,
  uploadMenuImage
} from "../controllers/menuController.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";
import { validate } from "../middleware/validate.middleware.js";

import {
  createMenuSchema,
  updateMenuSchema,
  availabilitySchema
} from "../validators/menuValidator.js";
import { requireSubscription } from "../middleware/subscription.middleware.js";

const router = express.Router();

// Public routes
router.get("/", getAllMenu);
router.get("/:id", getMenuById);

// Staff and Admin routes
router.post(
  "/",
  protect,
  authorizeRoles("canteen_staff", "admin"),
  requireSubscription("menu_management"),
  validate(createMenuSchema),
  createMenu
);

router.patch(
  "/:id",
  protect,
  authorizeRoles("canteen_staff", "admin"),
  requireSubscription("menu_management"),
  validate(updateMenuSchema),
  updateMenu
);

// Update food availability
router.patch(
  "/:id/availability",
  protect,
  authorizeRoles("canteen_staff", "admin"),
  requireSubscription("menu_management"),
  validate(availabilitySchema),
  updateAvailability
);

// Upload menu image
router.patch(
  "/:id/image",
  protect,
  authorizeRoles("canteen_staff", "admin"),
  requireSubscription("menu_management"),
  upload.single("image"),
  uploadMenuImage
);

// Admin only
router.delete(
  "/:id",
  protect,
  authorizeRoles("admin"),
  requireSubscription("menu_management"),
  deleteMenu
);

export default router;
