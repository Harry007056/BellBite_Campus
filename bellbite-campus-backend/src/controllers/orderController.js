
import mongoose from "mongoose";
import { randomBytes } from "crypto";

import {
  sendNotification,
  emitOrderStatusUpdate,
  emitDashboardUpdate,
} from "../services/notificationService.js";
import Order from "../models/Order.js";
import Cart from "../models/Cart.js";

// ==========================================
// GENERATE UNIQUE ORDER NUMBER
// ==========================================

const generateOrderNumber = () => {
  const date = new Date()
    .toISOString()
    .slice(0, 10)
    .replaceAll("-", "");

  const randomCode = randomBytes(3)
    .toString("hex")
    .toUpperCase();

  return `BB-${date}-${randomCode}`;
};

// ==========================================
// 1. CREATE ORDER
// ==========================================

export const createOrder = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    let createdOrder;

    await session.withTransaction(async () => {
      const cart = await Cart.findOne({
        user: req.user.id,
      })
        .session(session)
        .populate({
          path: "items.menuItem",
          select:
            "name price image isActive isAvailable preparationTime category",
          populate: {
            path: "category",
            select: "name isActive",
          },
        });

      if (!cart || cart.items.length === 0) {
        const error = new Error("Your cart is empty.");
        error.statusCode = 400;
        throw error;
      }

      let subtotal = 0;
      let maxPreparationTime = 0;

      const orderItems = [];

      for (const cartItem of cart.items) {
        const menuItem = cartItem.menuItem;

        if (
          !menuItem ||
          !menuItem.isActive ||
          !menuItem.isAvailable
        ) {
          const error = new Error(
            "One or more cart items are unavailable. Update your cart."
          );
          error.statusCode = 400;
          throw error;
        }

        const lineTotal =
          menuItem.price * cartItem.quantity;

        subtotal += lineTotal;

        maxPreparationTime = Math.max(
          maxPreparationTime,
          menuItem.preparationTime || 0
        );

        orderItems.push({
          menuItem: menuItem._id,
          name: menuItem.name,
          price: menuItem.price,
          quantity: cartItem.quantity,
          image: menuItem.image?.url || "",
        });
      }

      const orders = await Order.create(
        [
          {
            orderNumber: generateOrderNumber(),
            user: req.user.id,
            items: orderItems,
            subtotal,
            totalAmount: subtotal,
            paymentMethod: req.body.paymentMethod,
            paymentStatus: "pending",
            orderStatus: "placed",
            estimatedPreparationTime: maxPreparationTime,
          },
        ],
        { session }
      );

      createdOrder = orders[0];

      // Clear cart only after order creation succeeds
      cart.items = [];
      await cart.save({ session });
    });

    try {
      emitDashboardUpdate();
    } catch (socketError) {
      console.error("Dashboard update event delivery failed:", socketError.message);
    }

    return res.status(201).json({
      success: true,
      message: "Order placed successfully.",
      order: createdOrder,
    });

  } catch (error) {
    console.error("Create order error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Failed to place order.",
    });

  } finally {
    await session.endSession();
  }
};

// ==========================================
// 2. GET MY ORDERS
// ==========================================

export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({
      user: req.user.id,
    })
      .sort({ createdAt: -1 })
      .select("-__v");

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });

  } catch (error) {
    console.error("Get my orders error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch your orders.",
    });
  }
};

// ==========================================
// 3. GET SINGLE ORDER
// ==========================================

export const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findById(id)
      .populate("user", "fullName email");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    const isOwner =
      order.user._id.toString() === req.user.id;

    const isStaff = [
      "canteen_staff",
      "admin",
    ].includes(req.user.role);

    if (!isOwner && !isStaff) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to view this order.",
      });
    }

    return res.status(200).json({
      success: true,
      order,
    });

  } catch (error) {
    console.error("Get order error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch order.",
    });
  }
};

// ==========================================
// 4. GET ALL ORDERS (STAFF / ADMIN)
// ==========================================

export const getAllOrders = async (req, res) => {
  try {
    const { status } = req.query;

    const filter = {};

    if (status) {
      const allowedStatuses = [
        "placed",
        "confirmed",
        "preparing",
        "ready",
        "completed",
        "cancelled",
      ];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid order status.",
        });
      }

      filter.orderStatus = status;
    }

    const orders = await Order.find(filter)
      .populate("user", "fullName email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });

  } catch (error) {
    console.error("Get all orders error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch orders.",
    });
  }
};

// ==========================================
// 5. UPDATE ORDER STATUS (STAFF / ADMIN)
// ==========================================

export const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { orderStatus } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findById(id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    // Online payment must be completed before processing
    if (
      order.paymentMethod === "online" &&
      order.paymentStatus !== "paid"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Online payment must be completed before processing this order.",
      });
    }

    const allowedTransitions = {
      placed: ["confirmed"],
      confirmed: ["preparing"],
      preparing: ["ready"],
      ready: ["completed"],
      completed: [],
      cancelled: [],
    };

    if (
      !allowedTransitions[order.orderStatus]?.includes(
        orderStatus
      )
    ) {
      return res.status(400).json({
        success: false,
        message: `Cannot change order from ${order.orderStatus} to ${orderStatus}.`,
      });
    }

    order.orderStatus = orderStatus;
    if (order.paymentMethod === "cash" && orderStatus === "completed") {
      order.paymentStatus = "paid";
      order.paidAt = order.paidAt || new Date();
    }
    if (orderStatus === "preparing") {
      order.preparationEndsAt = new Date(
        Date.now() + (order.estimatedPreparationTime || 15) * 60 * 1000
      );
    } else if (["ready", "completed", "cancelled"].includes(orderStatus)) {
      order.preparationEndsAt = null;
    }

    await order.save();

    const notificationMessages = {
      confirmed: {
        title: "Order Confirmed",
        message: `Your order ${order.orderNumber} has been confirmed.`,
        type: "order_confirmed",
      },
      preparing: {
        title: "Order Being Prepared",
        message: `Your order ${order.orderNumber} is being prepared.`,
        type: "order_preparing",
      },
      ready: {
        title: "Order Ready",
        message: `Your order ${order.orderNumber} is ready for pickup.`,
        type: "order_ready",
      },
      completed: {
        title: "Order Completed",
        message: `Your order ${order.orderNumber} has been completed.`,
        type: "order_completed",
      },
      cancelled: {
        title: "Order Cancelled",
        message: `Your order ${order.orderNumber} has been cancelled.`,
        type: "order_cancelled",
      },
    };

    const notification = notificationMessages[order.orderStatus];
    if (notification) {
      try {
        await sendNotification({
          userId: order.user,
          orderId: order._id,
          ...notification,
        });
      } catch (notificationError) {
        console.error("Notification delivery failed:", notificationError.message);
      }
    }

    try {
      emitOrderStatusUpdate({
        userId: order.user,
        orderId: order._id,
        orderNumber: order.orderNumber,
        orderStatus: order.orderStatus,
        estimatedPreparationTime: order.estimatedPreparationTime,
        preparationEndsAt: order.preparationEndsAt,
      });
    } catch (socketError) {
      console.error("Order status event delivery failed:", socketError.message);
    }

    try {
      emitDashboardUpdate();
    } catch (socketError) {
      console.error("Dashboard update event delivery failed:", socketError.message);
    }

    return res.status(200).json({
      success: true,
      message: "Order status updated.",
      order,
    });

  } catch (error) {
    console.error("Update order status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update order status.",
    });
  }
};

export const updateOrderPreparationTime = async (req, res) => {
  try {
    const { id } = req.params;
    const { estimatedPreparationTime } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    if (["completed", "cancelled", "ready"].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: "Preparation time cannot be changed for this order.",
      });
    }

    order.estimatedPreparationTime = estimatedPreparationTime;
    order.preparationEndsAt = order.orderStatus === "preparing"
      ? new Date(Date.now() + estimatedPreparationTime * 60 * 1000)
      : null;
    await order.save();

    try {
      emitOrderStatusUpdate({
        userId: order.user,
        orderId: order._id,
        orderNumber: order.orderNumber,
        orderStatus: order.orderStatus,
        estimatedPreparationTime: order.estimatedPreparationTime,
        preparationEndsAt: order.preparationEndsAt,
      });
    } catch (socketError) {
      console.error("Preparation timer event delivery failed:", socketError.message);
    }

    return res.status(200).json({
      success: true,
      message: "Preparation time updated.",
      order,
    });
  } catch (error) {
    console.error("Update preparation time error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update preparation time.",
    });
  }
};

// ==========================================
// 6. CANCEL ORDER (CUSTOMER)
// ==========================================

export const cancelOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findOne({
      _id: id,
      user: req.user.id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    if (
      order.orderStatus !== "placed" ||
      order.paymentStatus === "paid"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "This order can no longer be cancelled directly.",
      });
    }

    order.orderStatus = "cancelled";
    order.preparationEndsAt = null;
    order.cancellationReason =
      reason || "Cancelled by customer";

    await order.save();

    try {
      emitOrderStatusUpdate({
        userId: order.user,
        orderId: order._id,
        orderNumber: order.orderNumber,
        orderStatus: order.orderStatus,
        estimatedPreparationTime: order.estimatedPreparationTime,
        preparationEndsAt: order.preparationEndsAt,
      });
    } catch (socketError) {
      console.error("Order status event delivery failed:", socketError.message);
    }

    try {
      emitDashboardUpdate();
    } catch (socketError) {
      console.error("Dashboard update event delivery failed:", socketError.message);
    }

    return res.status(200).json({
      success: true,
      message: "Order cancelled successfully.",
      order,
    });

  } catch (error) {
    console.error("Cancel order error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to cancel order.",
    });
  }
};