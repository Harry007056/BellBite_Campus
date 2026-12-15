
import crypto from "crypto";
import mongoose from "mongoose";

import razorpay from "../config/razorpay.js";
import Order from "../models/Order.js";
import { emitDashboardUpdate } from "../services/notificationService.js";

const notifyDashboardUpdate = () => {
  try {
    emitDashboardUpdate();
  } catch (socketError) {
    console.error("Dashboard update event delivery failed:", socketError.message);
  }
};

// ==========================================
// HELPER: VERIFY SIGNATURE SAFELY
// ==========================================

const verifySignature = (generatedSignature, receivedSignature) => {
  if (
    typeof receivedSignature !== "string" ||
    !/^[a-f0-9]{64}$/i.test(receivedSignature)
  ) {
    return false;
  }

  const generatedBuffer = Buffer.from(generatedSignature, "hex");
  const receivedBuffer = Buffer.from(receivedSignature, "hex");

  return (
    generatedBuffer.length === receivedBuffer.length &&
    crypto.timingSafeEqual(generatedBuffer, receivedBuffer)
  );
};

// ==========================================
// 1. CREATE RAZORPAY PAYMENT ORDER
// ==========================================

export const createPayment = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      user: req.user.id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    if (order.paymentMethod !== "online") {
      return res.status(400).json({
        success: false,
        message: "This order is not an online payment order.",
      });
    }

    if (order.paymentStatus === "paid") {
      return res.status(400).json({
        success: false,
        message: "This order has already been paid.",
      });
    }

    if (order.orderStatus === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cancelled orders cannot be paid.",
      });
    }

    const amountInPaise = Math.round(order.totalAmount * 100);

    if (
      !Number.isSafeInteger(amountInPaise) ||
      amountInPaise <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid order amount.",
      });
    }

    // Reuse existing Razorpay order for payment retries
    if (order.razorpayOrderId) {
      return res.status(200).json({
        success: true,
        message: "Continue with the existing payment order.",
        key: process.env.RAZORPAY_KEY_ID,
        razorpayOrderId: order.razorpayOrderId,
        amount: amountInPaise,
        currency: "INR",
        bellbiteOrderId: order._id,
      });
    }

    // Create Razorpay order
    const razorpayOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: `BB${order._id.toString()}`,
      notes: {
        bellbiteOrderId: order._id.toString(),
        customerId: req.user.id,
      },
    });

    // Save Razorpay order ID in MongoDB
    order.razorpayOrderId = razorpayOrder.id;

    await order.save();

    return res.status(201).json({
      success: true,
      message: "Payment order created successfully.",
      key: process.env.RAZORPAY_KEY_ID,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      bellbiteOrderId: order._id,
    });

  } catch (error) {
    console.error("Create payment error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create payment.",
    });
  }
};

// ==========================================
// 2. VERIFY CHECKOUT PAYMENT
// ==========================================

export const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment verification details are required.",
      });
    }

    // Find the customer's own BellBite order
    const order = await Order.findOne({
      razorpayOrderId: razorpay_order_id,
      user: req.user.id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Payment order not found.",
      });
    }

    if (order.paymentStatus === "paid") {
      return res.status(200).json({
        success: true,
        message: "This payment has already been verified.",
        order,
      });
    }

    // Generate signature using the stored Razorpay order ID
    const generatedSignature = crypto
      .createHmac(
        "sha256",
        process.env.RAZORPAY_KEY_SECRET
      )
      .update(`${order.razorpayOrderId}|${razorpay_payment_id}`)
      .digest("hex");

    const isValid = verifySignature(
      generatedSignature,
      razorpay_signature
    );

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature.",
      });
    }

    // Confirm payment details directly with Razorpay
    const payment = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    if (
      payment.order_id !== order.razorpayOrderId ||
      payment.amount !== Math.round(order.totalAmount * 100) ||
      payment.currency !== "INR"
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment details do not match this order.",
      });
    }

    if (
      payment.status !== "captured" &&
      payment.status !== "authorized"
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment has not been successfully completed.",
      });
    }

    order.razorpayPaymentId = razorpay_payment_id;
    order.razorpaySignature = razorpay_signature;

    // Only captured payments are marked as paid
    if (payment.status === "captured") {
      order.paymentStatus = "paid";
      order.paidAt = order.paidAt || new Date();
    }

    await order.save();

    notifyDashboardUpdate();

    return res.status(
      payment.status === "captured" ? 200 : 202
    ).json({
      success: true,
      message:
        payment.status === "captured"
          ? "Payment verified successfully."
          : "Payment authorized. Waiting for capture confirmation.",
      paymentStatus: order.paymentStatus,
      order,
    });

  } catch (error) {
    console.error("Verify payment error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify payment.",
    });
  }
};

// ==========================================
// 3. RAZORPAY WEBHOOK
// ==========================================

export const razorpayWebhook = async (req, res) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.error("Razorpay webhook secret is missing.");

      return res.status(500).json({
        success: false,
        message: "Webhook configuration error.",
      });
    }

    const receivedSignature =
      req.headers["x-razorpay-signature"];

    // Verify using the original, unmodified request body
    if (!Buffer.isBuffer(req.rawBody)) {
      return res.status(400).json({
        success: false,
        message: "Raw webhook body is unavailable.",
      });
    }

    const generatedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(req.rawBody)
      .digest("hex");

    if (
      !verifySignature(
        generatedSignature,
        receivedSignature
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook signature.",
      });
    }

    // Parse only after signature verification
    const event = JSON.parse(req.rawBody.toString("utf8"));

    const eventType = event.event;

    if (
      ![
        "payment.captured",
        "payment.failed",
        "order.paid",
      ].includes(eventType)
    ) {
      return res.status(200).json({
        success: true,
        message: "Webhook event ignored.",
      });
    }

    const paymentEntity = event.payload?.payment?.entity;

    if (!paymentEntity?.order_id) {
      return res.status(200).json({
        success: true,
        message: "No associated payment order found.",
      });
    }

    const order = await Order.findOne({
      razorpayOrderId: paymentEntity.order_id,
    });

    if (!order) {
      return res.status(200).json({
        success: true,
        message: "BellBite order not found.",
      });
    }

    // Never allow a failure event to overwrite a paid order
    if (eventType === "payment.captured" || eventType === "order.paid") {
      if (
        paymentEntity.status === "captured" ||
        eventType === "order.paid"
      ) {
        order.paymentStatus = "paid";
        order.paidAt = order.paidAt || new Date();
        order.razorpayPaymentId = paymentEntity.id;
        await order.save();
        notifyDashboardUpdate();
      }
    }

    if (eventType === "payment.failed") {
      if (order.paymentStatus !== "paid") {
        order.paymentStatus = "failed";
        order.razorpayPaymentId = paymentEntity.id;
        await order.save();
        notifyDashboardUpdate();
      }
    }

    return res.status(200).json({
      success: true,
      message: "Webhook processed successfully.",
    });

  } catch (error) {
    console.error("Razorpay webhook error:", error);

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed.",
    });
  }
};

