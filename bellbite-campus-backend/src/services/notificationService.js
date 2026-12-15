import Notification from "../models/Notification.js";
import { getIO } from "../config/socket.js";

export const sendNotification = async ({
  userId,
  orderId = null,
  title,
  message,
  type = "general",
}) => {
  // 1. Save notification in MongoDB
  const notification = await Notification.create({
    user: userId,
    order: orderId,
    title,
    message,
    type,
  });

  // 2. Send live notification to this user only
  getIO()
    .to(`user:${userId}`)
    .emit("new_notification", notification);

  return notification;
};

export const emitOrderStatusUpdate = ({
  userId,
  orderId,
  orderNumber,
  orderStatus,
  estimatedPreparationTime,
  preparationEndsAt,
}) => {
  getIO()
    .to(`user:${userId}`)
    .emit("order_status_updated", {
      orderId: orderId.toString(),
      orderNumber,
      orderStatus,
      estimatedPreparationTime,
      preparationEndsAt,
      updatedAt: new Date(),
    });
};

export const emitDashboardUpdate = () => {
  getIO().to("role:admin").emit("dashboard_updated");
};