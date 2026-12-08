
import express from "express";

import {
  addToCart,
  getCart,
  updateCartItem,
  removeCartItem,
  clearCart
} from "../controllers/cartController.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";
import { validate } from "../middleware/validate.middleware.js";

import {
  addToCartSchema,
  updateCartSchema
} from "../validators/cartValidator.js";

const router = express.Router();

// All cart routes require authentication
router.use(protect);

// Student and Faculty access
router.use(authorizeRoles("student", "faculty"));

router.post(
  "/add",
  validate(addToCartSchema),
  addToCart
);

router.get("/", getCart);

router.patch(
  "/update/:itemId",
  validate(updateCartSchema),
  updateCartItem
);

router.delete(
  "/remove/:itemId",
  removeCartItem
);

router.delete(
  "/clear",
  clearCart
);

export default router;
