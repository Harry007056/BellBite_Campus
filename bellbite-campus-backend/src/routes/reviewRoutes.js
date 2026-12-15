import express from "express";
import {
  createMenuReview,
  deleteMenuReview,
  getMenuReviews,
  getMyMenuReview,
  getRecentProductReviews,
  getReviewsForModeration,
  updateMenuReview,
} from "../controllers/reviewController.js";
import { protect } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/role.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  createReviewSchema,
  updateReviewSchema,
} from "../validators/reviewValidator.js";

const router = express.Router();

router.get("/recent", getRecentProductReviews);
router.get("/menu/:menuItemId", getMenuReviews);
router.get(
  "/mine/:menuItemId",
  protect,
  authorizeRoles("student", "faculty"),
  getMyMenuReview
);
router.post(
  "/menu/:menuItemId",
  protect,
  authorizeRoles("student", "faculty"),
  validate(createReviewSchema),
  createMenuReview
);
router.get(
  "/admin",
  protect,
  authorizeRoles("admin"),
  getReviewsForModeration
);
router.patch(
  "/:reviewId",
  protect,
  authorizeRoles("student", "faculty"),
  validate(updateReviewSchema),
  updateMenuReview
);
router.delete(
  "/:reviewId",
  protect,
  authorizeRoles("student", "faculty", "admin"),
  deleteMenuReview
);

export default router;
