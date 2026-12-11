import Menu from "../models/Menu.js";
import Order from "../models/Order.js";

export const getStaffDashboard = async (_req, res) => {
  try {
    const [openOrders, awaitingConfirmation, readyOrders, activeMenuItems] =
      await Promise.all([
        Order.countDocuments({
          orderStatus: { $in: ["placed", "confirmed", "preparing"] },
        }),
        Order.countDocuments({ orderStatus: "placed" }),
        Order.countDocuments({ orderStatus: "ready" }),
        Menu.countDocuments({ isActive: true }),
      ]);

    return res.status(200).json({
      success: true,
      dashboard: {
        openOrders,
        awaitingConfirmation,
        readyOrders,
        activeMenuItems,
      },
    });
  } catch (error) {
    console.error("Staff dashboard error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load staff dashboard.",
    });
  }
};
