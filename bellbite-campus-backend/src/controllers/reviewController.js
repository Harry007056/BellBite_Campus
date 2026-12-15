import mongoose from "mongoose";
import Menu from "../models/Menu.js";
import Order from "../models/Order.js";
import Review from "../models/Review.js";

const isValidId = (id) => mongoose.isValidObjectId(id);

const findCompletedOrder = (userId, menuItemId) => Order.findOne({
  user: userId,
  orderStatus: "completed",
  items: { $elemMatch: { menuItem: menuItemId } },
}).sort({ updatedAt: -1 }).select("_id");

export const getMenuReviews = async (req, res) => {
  try {
    const { menuItemId } = req.params;
    if (!isValidId(menuItemId)) {
      return res.status(400).json({ success: false, message: "Invalid menu item ID." });
    }

    const menuItem = await Menu.findOne({ _id: menuItemId, isActive: true }).select("_id");
    if (!menuItem) {
      return res.status(404).json({ success: false, message: "Food item not found." });
    }

    const [stats, reviews] = await Promise.all([
      Review.aggregate([
        { $match: { menuItem: menuItem._id } },
        {
          $group: {
            _id: null,
            averageRating: { $avg: "$rating" },
            totalReviews: { $sum: 1 },
          },
        },
      ]),
      Review.find({ menuItem: menuItem._id })
        .populate("user", "fullName")
        .sort({ createdAt: -1 })
        .limit(50),
    ]);

    return res.status(200).json({
      success: true,
      averageRating: Number((stats[0]?.averageRating ?? 0).toFixed(1)),
      totalReviews: stats[0]?.totalReviews ?? 0,
      reviews,
    });
  } catch (error) {
    console.error("Get product reviews error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch product reviews." });
  }
};

export const getRecentProductReviews = async (_req, res) => {
  try {
    const reviews = await Review.find()
      .populate("user", "fullName")
      .populate("menuItem", "name")
      .sort({ createdAt: -1 })
      .limit(3);

    return res.status(200).json({ success: true, reviews });
  } catch (error) {
    console.error("Get recent product reviews error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch recent product reviews.",
    });
  }
};

export const getMyMenuReview = async (req, res) => {
  try {
    const { menuItemId } = req.params;
    if (!isValidId(menuItemId)) {
      return res.status(400).json({ success: false, message: "Invalid menu item ID." });
    }

    const [review, completedOrder] = await Promise.all([
      Review.findOne({ menuItem: menuItemId, user: req.user.id }),
      findCompletedOrder(req.user.id, menuItemId),
    ]);

    return res.status(200).json({
      success: true,
      eligibleToReview: Boolean(review || completedOrder),
      review,
    });
  } catch (error) {
    console.error("Get own product review error:", error);
    return res.status(500).json({ success: false, message: "Failed to check review eligibility." });
  }
};

export const createMenuReview = async (req, res) => {
  try {
    const { menuItemId } = req.params;
    if (!isValidId(menuItemId)) {
      return res.status(400).json({ success: false, message: "Invalid menu item ID." });
    }

    const [menuItem, completedOrder, existingReview] = await Promise.all([
      Menu.findOne({ _id: menuItemId, isActive: true }).select("_id"),
      findCompletedOrder(req.user.id, menuItemId),
      Review.findOne({ menuItem: menuItemId, user: req.user.id }).select("_id"),
    ]);

    if (!menuItem) {
      return res.status(404).json({ success: false, message: "Food item not found." });
    }
    if (!completedOrder) {
      return res.status(403).json({
        success: false,
        message: "You can review this item after an order containing it is completed.",
      });
    }
    if (existingReview) {
      return res.status(409).json({
        success: false,
        message: "You already reviewed this item. Edit your existing review instead.",
      });
    }

    const review = await Review.create({
      menuItem: menuItem._id,
      user: req.user.id,
      verifiedOrder: completedOrder._id,
      ...req.body,
    });

    return res.status(201).json({ success: true, review });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "You already reviewed this item. Edit your existing review instead.",
      });
    }
    console.error("Create product review error:", error);
    return res.status(500).json({ success: false, message: "Failed to submit your review." });
  }
};

export const updateMenuReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    if (!isValidId(reviewId)) {
      return res.status(400).json({ success: false, message: "Invalid review ID." });
    }

    const review = await Review.findById(reviewId);
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found." });
    }
    if (review.user.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: "You can only edit your own review." });
    }

    Object.assign(review, req.body);
    await review.save();

    return res.status(200).json({ success: true, review });
  } catch (error) {
    console.error("Update product review error:", error);
    return res.status(500).json({ success: false, message: "Failed to update your review." });
  }
};

export const deleteMenuReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    if (!isValidId(reviewId)) {
      return res.status(400).json({ success: false, message: "Invalid review ID." });
    }

    const review = await Review.findById(reviewId);
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found." });
    }
    if (req.user.role !== "admin" && review.user.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: "You can only delete your own review." });
    }

    await review.deleteOne();
    return res.status(200).json({ success: true, message: "Review deleted." });
  } catch (error) {
    console.error("Delete product review error:", error);
    return res.status(500).json({ success: false, message: "Failed to delete review." });
  }
};

export const getReviewsForModeration = async (req, res) => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid review pagination values.",
      });
    }

    const [reviews, totalReviews] = await Promise.all([
      Review.find()
        .populate("user", "fullName email")
        .populate("menuItem", "name")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Review.countDocuments(),
    ]);

    return res.status(200).json({
      success: true,
      page,
      pages: Math.ceil(totalReviews / limit),
      totalReviews,
      reviews,
    });
  } catch (error) {
    console.error("Load review moderation queue error:", error);
    return res.status(500).json({ success: false, message: "Failed to load reviews for moderation." });
  }
};
