
import express from "express";

import {
  createOrder,
  getMyOrders,
  getOrderById,
  getAllOrders,
  updateOrderStatus,
  updateOrderPreparationTime,
  cancelOrder
} from "../controllers/orderController.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";
import { validate } from "../middleware/validate.middleware.js";

import {
  createOrderSchema,
  updateOrderStatusSchema,
  updatePreparationTimeSchema,
  cancelOrderSchema
} from "../validators/orderValidator.js";
import { requireSubscription } from "../middleware/subscription.middleware.js";

const router = express.Router();

// All order routes require authentication
router.use(protect);

// Student and Faculty
router.post(
  "/",
  authorizeRoles("student", "faculty"),
  validate(createOrderSchema),
  createOrder
);

router.get(
  "/my",
  authorizeRoles("student", "faculty"),
  getMyOrders
);

router.patch(
  "/:id/cancel",
  authorizeRoles("student", "faculty"),
  validate(cancelOrderSchema),
  cancelOrder
);

// Staff and Admin
router.get(
  "/",
  authorizeRoles("canteen_staff", "admin"),
  getAllOrders
);

router.patch(
  "/:id/preparation-time",
  authorizeRoles("admin"),
  requireSubscription("order_management"),
  validate(updatePreparationTimeSchema),
  updateOrderPreparationTime
);

router.patch(
  "/:id/status",
  authorizeRoles("canteen_staff", "admin"),
  requireSubscription("order_management"),
  validate(updateOrderStatusSchema),
  updateOrderStatus
);

// Owner, Staff or Admin access is checked inside controller
router.get("/:id", getOrderById);

export default router;
