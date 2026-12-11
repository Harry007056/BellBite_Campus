import crypto from "crypto";
import mongoose from "mongoose";

import razorpay from "../config/razorpay.js";
import { seedPricingPlans } from "../config/pricingPlans.js";
import PricingPlan from "../models/PricingPlan.js";
import Subscription from "../models/Subscription.js";
import SubscriptionPayment from "../models/SubscriptionPayment.js";
import TrialEligibility from "../models/TrialEligibility.js";
import Canteen from "../models/Canteen.js";
import WebhookEvent from "../models/WebhookEvent.js";
import { resolveSubscriptionOwner, expireSubscriptions } from "../services/subscriptionService.js";

const verifySignature = (generatedSignature, receivedSignature) => {
  if (typeof receivedSignature !== "string" || !/^[a-f0-9]{64}$/i.test(receivedSignature)) return false;
  const generated = Buffer.from(generatedSignature, "hex");
  const received = Buffer.from(receivedSignature, "hex");
  return generated.length === received.length && crypto.timingSafeEqual(generated, received);
};

export async function ensurePricingPlans() {
  await seedPricingPlans(PricingPlan);
}

function receiptNumber() {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  const random = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `BB-SUB-${date}-${random}`;
}

async function ensureCanteenOwner(userId) {
  let canteen = await Canteen.findOne({ owner: userId });
  if (!canteen) {
    const User = (await import("../models/User.js")).default;
    const user = await User.findById(userId);
    canteen = await Canteen.create({
      name: `${user?.fullName || "Campus"} Canteen`,
      owner: userId,
    });
  }
  return canteen;
}

export async function getPlans(req, res) {
  try {
    await ensurePricingPlans();
    const plans = await PricingPlan.find({ isActive: true, audience: "canteen" }).sort({ priceInr: 1 });
    return res.status(200).json({ success: true, plans });
  } catch (error) {
    console.error("Get pricing plans error:", error);
    return res.status(500).json({ success: false, message: "Unable to load pricing plans." });
  }
}

export async function getSubscriptionStatus(req, res) {
  try {
    await expireSubscriptions();
    const owner = await resolveSubscriptionOwner(req.user.id);
    if (!owner) {
      return res.status(200).json({
        success: true,
        subscription: null,
        ownerType: null,
        trialUsed: false,
        message: "This account does not manage a subscription.",
      });
    }
    const subscription = await Subscription.findOne({
      ownerType: owner.ownerType,
      ownerId: owner.ownerId,
    }).populate("plan");
    const trial = await TrialEligibility.findOne({ identityKey: owner.identityKey });
    return res.status(200).json({
      success: true,
      ownerType: owner.ownerType,
      subscription,
      trialUsed: Boolean(trial?.trialUsed),
    });
  } catch (error) {
    console.error("Get subscription status error:", error);
    return res.status(500).json({ success: false, message: "Unable to load subscription status." });
  }
}

export async function startTrial(req, res) {
  try {
    let owner = await resolveSubscriptionOwner(req.user.id);
    if (!owner) {
      if (req.user.role === "admin") {
        const canteen = await ensureCanteenOwner(req.user.id);
        owner = {
          ownerType: "canteen",
          ownerId: canteen._id,
          audience: "canteen",
          identityKey: `canteen:${canteen._id.toString()}`,
        };
      } else {
        return res.status(403).json({ success: false, message: "This account cannot start a trial." });
      }
    }

    const existing = await Subscription.findOne({ ownerType: owner.ownerType, ownerId: owner.ownerId });
    if (existing && ["trialing", "active", "past_due"].includes(existing.status)) {
      return res.status(409).json({ success: false, message: "A subscription or trial is already active." });
    }

    const plan = await PricingPlan.findById(req.body.planId);
    if (!plan || !plan.isActive || plan.audience !== owner.audience || !plan.trialEligible) {
      return res.status(400).json({ success: false, message: "This plan does not offer a trial." });
    }

    const now = new Date();
    const trialEndsAt = new Date(now.getTime() + plan.trialDays * 24 * 60 * 60 * 1000);
    try {
      const trial = await TrialEligibility.findOneAndUpdate(
        { identityKey: owner.identityKey, trialUsed: { $ne: true } },
        {
          $set: { trialUsed: true, trialStartedAt: now, trialEndsAt },
          $setOnInsert: { ownerType: owner.ownerType, ownerId: owner.ownerId },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      if (!trial) {
        return res.status(409).json({ success: false, message: "Your free trial has already been used." });
      }
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ success: false, message: "Your free trial has already been used." });
      }
      throw error;
    }

    const subscription = await Subscription.findOneAndUpdate(
      { ownerType: owner.ownerType, ownerId: owner.ownerId },
      {
        $set: {
          plan: plan._id,
          status: "trialing",
          startAt: now,
          currentPeriodStart: now,
          currentPeriodEnd: trialEndsAt,
          trialStartedAt: now,
          trialEndsAt,
          cancelAtPeriodEnd: false,
          cancelledAt: null,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate("plan");

    return res.status(201).json({
      success: true,
      message: "Free trial started.",
      subscription,
    });
  } catch (error) {
    console.error("Start trial error:", error);
    return res.status(500).json({ success: false, message: "Unable to start the trial." });
  }
}

export async function createSubscriptionCheckout(req, res) {
  try {
    let owner = await resolveSubscriptionOwner(req.user.id);
    if (!owner) {
      if (req.user.role === "admin") {
        const canteen = await ensureCanteenOwner(req.user.id);
        owner = {
          ownerType: "canteen",
          ownerId: canteen._id,
          audience: "canteen",
          identityKey: `canteen:${canteen._id.toString()}`,
        };
      } else {
        return res.status(403).json({ success: false, message: "A subscription owner could not be resolved." });
      }
    }

    if (!mongoose.isValidObjectId(req.body.planId)) {
      return res.status(400).json({ success: false, message: "Invalid plan." });
    }
    const plan = await PricingPlan.findOne({ _id: req.body.planId, isActive: true });
    if (!plan || plan.audience !== owner.audience) {
      return res.status(400).json({ success: false, message: "This plan is not available for your account." });
    }
    if (plan.priceInr <= 0) {
      return res.status(400).json({ success: false, message: "Free plans must be activated with a trial or existing eligibility." });
    }

    const existing = await Subscription.findOne({ ownerType: owner.ownerType, ownerId: owner.ownerId });
    const amountInPaise = Math.round(Number(plan.priceInr) * 100);
    if (!Number.isSafeInteger(amountInPaise) || amountInPaise <= 0) {
      return res.status(400).json({ success: false, message: "Invalid plan price." });
    }

    if (plan.razorpayPlanId) {
      const providerSubscription = await razorpay.subscriptions.create({
        plan_id: plan.razorpayPlanId,
        total_count: 120,
        quantity: 1,
        customer_notify: 1,
        notes: {
          ownerType: owner.ownerType,
          ownerId: owner.ownerId.toString(),
          planId: plan._id.toString(),
          userId: req.user.id,
        },
      });

      const payment = await SubscriptionPayment.create({
        subscription: existing?._id || null,
        ownerType: owner.ownerType,
        ownerId: owner.ownerId,
        plan: plan._id,
        amountInPaise,
        currency: "INR",
        status: "created",
        providerSubscriptionId: providerSubscription.id,
        receiptNumber: `BB-SUB-${providerSubscription.id}`,
      });

      return res.status(201).json({
        success: true,
        key: process.env.RAZORPAY_KEY_ID,
        checkoutType: "subscription",
        razorpaySubscriptionId: providerSubscription.id,
        amount: amountInPaise,
        currency: "INR",
        plan: { id: plan._id, name: plan.name, priceInr: plan.priceInr },
        paymentId: payment._id,
      });
    }

    const razorpayOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: receiptNumber(),
      notes: {
        ownerType: owner.ownerType,
        ownerId: owner.ownerId.toString(),
        planId: plan._id.toString(),
        userId: req.user.id,
      },
    });

    const payment = await SubscriptionPayment.create({
      subscription: existing?._id || null,
      ownerType: owner.ownerType,
      ownerId: owner.ownerId,
      plan: plan._id,
      amountInPaise,
      currency: "INR",
      status: "created",
      razorpayOrderId: razorpayOrder.id,
      receiptNumber: `BB-SUB-${razorpayOrder.id}`,
    });

    return res.status(201).json({
      success: true,
      key: process.env.RAZORPAY_KEY_ID,
      razorpayOrderId: razorpayOrder.id,
      amount: amountInPaise,
      currency: "INR",
      plan: {
        id: plan._id,
        name: plan.name,
        priceInr: plan.priceInr,
      },
      paymentId: payment._id,
    });
  } catch (error) {
    console.error("Create subscription checkout error:", error);
    return res.status(500).json({ success: false, message: "Unable to create subscription checkout." });
  }
}

export async function verifySubscriptionPayment(req, res) {
  try {
    const {
      razorpay_order_id,
      razorpay_subscription_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;
    if (!razorpay_payment_id || !razorpay_signature || (!razorpay_order_id && !razorpay_subscription_id)) {
      return res.status(400).json({ success: false, message: "Payment verification details are required." });
    }

    const owner = await resolveSubscriptionOwner(req.user.id);
    if (!owner) {
      return res.status(403).json({ success: false, message: "A subscription owner could not be resolved." });
    }

    const payment = await SubscriptionPayment.findOne({
      ...(razorpay_order_id
        ? { razorpayOrderId: razorpay_order_id }
        : { providerSubscriptionId: razorpay_subscription_id }),
      ownerType: owner.ownerType,
      ownerId: owner.ownerId,
      status: { $in: ["created", "authorized"] },
    }).populate("plan");
    if (!payment) return res.status(404).json({ success: false, message: "Subscription payment order not found." });

    const signaturePayload = razorpay_order_id
      ? `${razorpay_order_id}|${razorpay_payment_id}`
      : `${razorpay_payment_id}|${razorpay_subscription_id}`;
    const generated = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(signaturePayload)
      .digest("hex");
    if (!verifySignature(generated, razorpay_signature)) {
      payment.status = "failed";
      payment.failureReason = "Invalid payment signature.";
      await payment.save();
      return res.status(400).json({ success: false, message: "Invalid payment signature." });
    }

    const providerPayment = await razorpay.payments.fetch(razorpay_payment_id);
    const paymentMatchesProvider =
      providerPayment.amount === payment.amountInPaise &&
      providerPayment.currency === "INR" &&
      ["authorized", "captured"].includes(providerPayment.status) &&
      (razorpay_order_id
        ? providerPayment.order_id === razorpay_order_id
        : providerPayment.subscription_id === razorpay_subscription_id);
    if (!paymentMatchesProvider) {
      payment.status = "failed";
      payment.failureReason = "Provider payment details did not match.";
      await payment.save();
      return res.status(400).json({ success: false, message: "Payment details do not match this subscription." });
    }

    const now = new Date();
    const periodEnd = new Date(now.getTime() + payment.plan.billingPeriodDays * 24 * 60 * 60 * 1000);
    const subscription = await Subscription.findOneAndUpdate(
      { ownerType: owner.ownerType, ownerId: owner.ownerId },
      {
        $set: {
          plan: payment.plan._id,
          status: providerPayment.status === "captured" ? "active" : "past_due",
          startAt: now,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          cancelAtPeriodEnd: false,
          cancelledAt: null,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate("plan");

    payment.subscription = subscription._id;
    payment.status = providerPayment.status === "captured" ? "captured" : "authorized";
    payment.razorpayPaymentId = razorpay_payment_id;
    payment.razorpaySignature = razorpay_signature;
    if (razorpay_subscription_id) payment.providerSubscriptionId = razorpay_subscription_id;
    await payment.save();

    return res.status(200).json({
      success: true,
      message: "Subscription payment verified.",
      subscription,
      payment,
    });
  } catch (error) {
    console.error("Verify subscription payment error:", error);
    return res.status(500).json({ success: false, message: "Unable to verify subscription payment." });
  }
}

export async function cancelSubscription(req, res) {
  try {
    const owner = await resolveSubscriptionOwner(req.user.id);
    if (!owner) return res.status(403).json({ success: false, message: "Subscription owner not found." });
    const subscription = await Subscription.findOne({ ownerType: owner.ownerType, ownerId: owner.ownerId });
    if (!subscription) return res.status(404).json({ success: false, message: "No subscription found." });

    subscription.cancelAtPeriodEnd = true;
    subscription.cancelledAt = new Date();
    await subscription.save();
    return res.status(200).json({
      success: true,
      message: "Subscription will remain active until the end of the billing period.",
      subscription,
    });
  } catch (error) {
    console.error("Cancel subscription error:", error);
    return res.status(500).json({ success: false, message: "Unable to cancel subscription." });
  }
}

export async function reactivateSubscription(req, res) {
  try {
    const owner = await resolveSubscriptionOwner(req.user.id);
    if (!owner) return res.status(403).json({ success: false, message: "Subscription owner not found." });
    const subscription = await Subscription.findOne({ ownerType: owner.ownerType, ownerId: owner.ownerId });
    if (!subscription) return res.status(404).json({ success: false, message: "No subscription found." });
    subscription.cancelAtPeriodEnd = false;
    subscription.cancelledAt = null;
    await subscription.save();
    return res.status(200).json({ success: true, message: "Subscription cancellation reversed.", subscription });
  } catch (error) {
    console.error("Reactivate subscription error:", error);
    return res.status(500).json({ success: false, message: "Unable to reactivate subscription." });
  }
}

export async function getBillingHistory(req, res) {
  try {
    const owner = await resolveSubscriptionOwner(req.user.id);
    if (!owner) return res.status(200).json({ success: true, payments: [] });
    const payments = await SubscriptionPayment.find({
      ownerType: owner.ownerType,
      ownerId: owner.ownerId,
    }).populate("plan").sort({ createdAt: -1 });
    return res.status(200).json({ success: true, payments });
  } catch (error) {
    console.error("Get billing history error:", error);
    return res.status(500).json({ success: false, message: "Unable to load billing history." });
  }
}

export async function getReceipt(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.paymentId)) {
      return res.status(400).json({ success: false, message: "Invalid receipt." });
    }
    const owner = await resolveSubscriptionOwner(req.user.id);
    if (!owner) return res.status(404).json({ success: false, message: "Receipt not found." });
    const payment = await SubscriptionPayment.findOne({
      _id: req.params.paymentId,
      ownerType: owner.ownerType,
      ownerId: owner.ownerId,
    }).populate("plan");
    if (!payment) return res.status(404).json({ success: false, message: "Receipt not found." });
    return res.status(200).json({ success: true, payment });
  } catch (error) {
    console.error("Get receipt error:", error);
    return res.status(500).json({ success: false, message: "Unable to load receipt." });
  }
}

export async function subscriptionWebhook(req, res) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return res.status(500).json({ success: false, message: "Webhook configuration error." });
    }

    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : req.rawBody;
    if (!Buffer.isBuffer(rawBody)) {
      return res.status(400).json({ success: false, message: "Raw webhook body is unavailable." });
    }

    const receivedSignature = req.headers["x-razorpay-signature"];
    const generatedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");
    if (!verifySignature(generatedSignature, receivedSignature)) {
      return res.status(400).json({ success: false, message: "Invalid webhook signature." });
    }

    const event = JSON.parse(rawBody.toString("utf8"));
    const eventType = event.event;
    const eventId = event.id || `${eventType}:${event.payload?.payment?.entity?.id || event.payload?.subscription?.entity?.id || Date.now()}`;

    try {
      await WebhookEvent.create({ eventId, eventType });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(200).json({ success: true, message: "Webhook event already processed." });
      }
      throw error;
    }

    const paymentEntity = event.payload?.payment?.entity;
    const subscriptionEntity = event.payload?.subscription?.entity;

    if (eventType === "subscription.charged" && subscriptionEntity?.id) {
      const sourcePayment = await SubscriptionPayment.findOne({
        providerSubscriptionId: subscriptionEntity.id,
      }).populate("plan");
      if (sourcePayment) {
        const ownerSubscription = await Subscription.findOne({
          ownerType: sourcePayment.ownerType,
          ownerId: sourcePayment.ownerId,
        });
        if (ownerSubscription) {
          const now = new Date();
          ownerSubscription.status = "active";
          ownerSubscription.currentPeriodStart = now;
          ownerSubscription.currentPeriodEnd = new Date(
            now.getTime() + sourcePayment.plan.billingPeriodDays * 24 * 60 * 60 * 1000
          );
          await ownerSubscription.save();
        }
        await SubscriptionPayment.create({
          subscription: ownerSubscription?._id || null,
          ownerType: sourcePayment.ownerType,
          ownerId: sourcePayment.ownerId,
          plan: sourcePayment.plan._id,
          amountInPaise: paymentEntity?.amount || sourcePayment.amountInPaise,
          currency: paymentEntity?.currency || "INR",
          status: "captured",
          razorpayPaymentId: paymentEntity?.id || null,
          providerSubscriptionId: subscriptionEntity.id,
          receiptNumber: `BB-SUB-${paymentEntity?.id || crypto.randomBytes(6).toString("hex").toUpperCase()}`,
        });
      }
      return res.status(200).json({ success: true, message: "Subscription renewal processed." });
    }

    if (eventType === "subscription.cancelled" && subscriptionEntity?.id) {
      await Subscription.updateOne(
        { providerSubscriptionId: subscriptionEntity.id },
        { $set: { status: "cancelled", cancelAtPeriodEnd: true, cancelledAt: new Date() } }
      );
      return res.status(200).json({ success: true, message: "Subscription cancellation processed." });
    }

    const orderId = paymentEntity?.order_id;
    if (!orderId) {
      return res.status(200).json({ success: true, message: "Webhook event ignored." });
    }

    const payment = await SubscriptionPayment.findOne({ razorpayOrderId: orderId }).populate("plan");
    if (!payment) {
      return res.status(200).json({ success: true, message: "Subscription payment not found." });
    }

    if (eventType === "payment.failed") {
      if (payment.status !== "captured") {
        payment.status = "failed";
        payment.razorpayPaymentId = paymentEntity.id || null;
        payment.failureReason = event.payload?.payment?.entity?.error_description || "Payment failed.";
        await payment.save();
      }
      return res.status(200).json({ success: true, message: "Payment failure recorded." });
    }

    if (["payment.captured", "order.paid"].includes(eventType)) {
      if (payment.status !== "captured") {
        const now = new Date();
        const periodEnd = new Date(now.getTime() + payment.plan.billingPeriodDays * 24 * 60 * 60 * 1000);
        await Subscription.findOneAndUpdate(
          { ownerType: payment.ownerType, ownerId: payment.ownerId },
          {
            $set: {
              plan: payment.plan._id,
              status: "active",
              startAt: now,
              currentPeriodStart: now,
              currentPeriodEnd: periodEnd,
              cancelAtPeriodEnd: false,
              cancelledAt: null,
            },
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        payment.status = "captured";
        payment.razorpayPaymentId = paymentEntity.id || payment.razorpayPaymentId;
        await payment.save();
      }
    }

    return res.status(200).json({ success: true, message: "Subscription webhook processed." });
  } catch (error) {
    console.error("Subscription webhook error:", error);
    return res.status(500).json({ success: false, message: "Webhook processing failed." });
  }
}
