
import Order from "../models/Order.js";
import Menu from "../models/Menu.js";
import User from "../models/User.js";

// ==========================================
// IST DATE HELPER
// ==========================================

const getISTStartOfDay = (date = new Date(), offsetDays = 0) => {
  const dateParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const parts = Object.fromEntries(
    dateParts.map((part) => [part.type, part.value])
  );

  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);

  // India uses UTC+05:30.
  // Convert IST midnight to its corresponding UTC instant.
  return new Date(
    Date.UTC(year, month - 1, day + offsetDays) - 330 * 60 * 1000
  );
};

const revenueQualification = {
  orderStatus: { $ne: "cancelled" },
  $or: [
    { paymentStatus: "paid" },
    {
      paymentMethod: "cash",
      paymentStatus: "pending",
      orderStatus: "completed",
    },
  ],
};

const revenueDateRange = (startDate, endDate) => ({
  $or: [
    { paidAt: { $gte: startDate, $lt: endDate } },
    {
      paidAt: null,
      createdAt: { $gte: startDate, $lt: endDate },
    },
  ],
});

// ==========================================
// DASHBOARD OVERVIEW API
// ==========================================

export const getDashboardOverview = async (req, res) => {
  try {
    const todayStart = getISTStartOfDay();
    const tomorrow = getISTStartOfDay(new Date(), 1);

    const [
      totalOrders,
      todayOrders,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      totalRevenue,
      todayRevenue,
      activeMenuItems,
      categoryList,
      totalUsers,
      totalStaff,
    ] = await Promise.all([
      // Total orders
      Order.countDocuments(),

      // Today's orders
      Order.countDocuments({
        createdAt: {
          $gte: todayStart,
          $lt: tomorrow,
        },
      }),

      // Pending orders
      Order.countDocuments({
        orderStatus: {
          $in: ["placed", "confirmed", "preparing", "ready"],
        },
      }),

      // Completed orders
      Order.countDocuments({
        orderStatus: "completed",
      }),

      // Cancelled orders
      Order.countDocuments({
        orderStatus: "cancelled",
      }),

      // Include completed cash orders created before paidAt was introduced.
      Order.aggregate([
        {
          $match: {
            ...revenueQualification,
          },
        },
        {
          $group: {
            _id: null,
            revenue: {
              $sum: "$totalAmount",
            },
          },
        },
      ]),

      // New payments use paidAt; older records fall back to their order date.
      Order.aggregate([
        {
          $match: {
            ...revenueQualification,
            $and: [revenueDateRange(todayStart, tomorrow)],
          },
        },
        {
          $group: {
            _id: null,
            revenue: {
              $sum: "$totalAmount",
            },
          },
        },
      ]),

      // Active menu items
      Menu.countDocuments({
        isActive: true,
      }),

      // Distinct categories used by active menu items
      Menu.distinct("category", {
        isActive: true,
      }),

      // Total students and faculty
      User.countDocuments({
        role: {
          $in: ["student", "faculty"],
        },
      }),

      // Total canteen staff
      User.countDocuments({
        role: "canteen_staff",
      }),
    ]);

    return res.status(200).json({
      success: true,
      dashboard: {
        totalOrders,
        todayOrders,
        pendingOrders,
        completedOrders,
        cancelledOrders,

        totalRevenue: totalRevenue[0]?.revenue || 0,
        todayRevenue: todayRevenue[0]?.revenue || 0,

        activeMenuItems,
        activeCategories: categoryList.length,

        totalUsers,
        totalStaff,
      },
    });
  } catch (error) {
    console.error("Dashboard error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load dashboard.",
    });
  }
};

// ==========================================
// SALES ANALYTICS API
// ==========================================

export const getSalesAnalytics = async (req, res) => {
  try {
    const days = Number(req.query.days || 7);

    // Validate days
    if (
      !Number.isInteger(days) ||
      days < 1 ||
      days > 90
    ) {
      return res.status(400).json({
        success: false,
        message: "Days must be between 1 and 90.",
      });
    }

    const now = new Date();

    // Start from IST midnight for the selected date range
    const startDate = getISTStartOfDay(now, -(days - 1));

    const sales = await Order.aggregate([
      {
        $match: {
          ...revenueQualification,
          $and: [revenueDateRange(startDate, new Date(now.getTime() + 1))],
        },
      },

      // Group sales by IST calendar date
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: { $ifNull: ["$paidAt", "$createdAt"] },
              timezone: "Asia/Kolkata",
            },
          },

          revenue: {
            $sum: "$totalAmount",
          },

          orders: {
            $sum: 1,
          },
        },
      },

      // Sort dates in ascending order
      {
        $sort: {
          _id: 1,
        },
      },

      // Format response
      {
        $project: {
          _id: 0,
          date: "$_id",
          revenue: 1,
          orders: 1,
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      days,
      sales,
    });
  } catch (error) {
    console.error("Sales analytics error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load sales analytics.",
    });
  }
};
