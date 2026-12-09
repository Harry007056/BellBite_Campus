import express from "express";

import { protect } from "../middleware/auth.middleware.js";

import {
  getMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
} from "../controllers/notificationController.js";

const router = express.Router();

// All notification routes require authentication
router.use(protect);

router.get("/", getMyNotifications);
router.get("/unread-count", getUnreadCount);

router.patch("/read-all", markAllAsRead);
router.patch("/:id/read", markAsRead);

router.delete("/:id", deleteNotification);

export default router;