
import express from "express";

import {
  createPayment,
  verifyPayment,
  razorpayWebhook,
} from "../controllers/paymentController.js";

import { protect } from "../middleware/auth.middleware.js";

const router = express.Router();

// Public webhook: signature verification protects this endpoint
router.post("/webhook", razorpayWebhook);

// Customer payment routes
router.post("/create/:orderId", protect, createPayment);
router.post("/verify", protect, verifyPayment);

export default router;
