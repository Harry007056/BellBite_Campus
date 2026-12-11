import express from "express";

import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";
import {
  getPlans,
  getSubscriptionStatus,
  startTrial,
  createSubscriptionCheckout,
  verifySubscriptionPayment,
  cancelSubscription,
  reactivateSubscription,
  getBillingHistory,
  subscriptionWebhook,
  getReceipt,
} from "../controllers/subscriptionController.js";

const router = express.Router();

router.get("/plans", getPlans);
router.post("/webhook", subscriptionWebhook);
router.get("/me", protect, getSubscriptionStatus);
router.post(
  "/trial",
  protect,
  authorizeRoles("admin"),
  startTrial
);
router.post(
  "/checkout",
  protect,
  authorizeRoles("admin"),
  createSubscriptionCheckout
);
router.post(
  "/verify",
  protect,
  authorizeRoles("admin"),
  verifySubscriptionPayment
);
router.patch(
  "/cancel",
  protect,
  authorizeRoles("admin"),
  cancelSubscription
);
router.patch(
  "/reactivate",
  protect,
  authorizeRoles("admin"),
  reactivateSubscription
);
router.get("/billing", protect, getBillingHistory);
router.get("/receipt/:paymentId", protect, getReceipt);

export default router;
