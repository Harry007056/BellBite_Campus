
import express from "express";
import upload from "../middleware/upload.middleware.js";

import {
  createMenu,
  getAllMenu,
  getMenuById,
  updateMenu,
  updateAvailability,
  deleteMenu,
  uploadMenuImage,
  getTodaySpecials,
  getSpecials,
  createSpecial,
  updateSpecial,
  deleteSpecial
} from "../controllers/menuController.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";
import { validate } from "../middleware/validate.middleware.js";

import {
  createMenuSchema,
  updateMenuSchema,
  availabilitySchema,
  createSpecialSchema,
  updateSpecialSchema
} from "../validators/menuValidator.js";
import { requireSubscription } from "../middleware/subscription.middleware.js";

const router = express.Router();

// Public routes
router.get("/", getAllMenu);
router.get("/specials/today", getTodaySpecials);
router.get(
  "/specials",
  protect,
  authorizeRoles("admin"),
  getSpecials
);
router.get("/:id", getMenuById);

router.post(
  "/specials",
  protect,
  authorizeRoles("admin"),
  requireSubscription("menu_management"),
  upload.single("image"),
  validate(createSpecialSchema),
  createSpecial
);

router.patch(
  "/specials/:id",
  protect,
  authorizeRoles("admin"),
  requireSubscription("menu_management"),
  upload.single("image"),
  validate(updateSpecialSchema),
  updateSpecial
);

router.delete(
  "/specials/:id",
  protect,
  authorizeRoles("admin"),
  requireSubscription("menu_management"),
  deleteSpecial
);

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
