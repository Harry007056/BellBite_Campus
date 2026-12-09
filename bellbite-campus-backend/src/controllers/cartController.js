
import Cart from "../models/Cart.js";
import Menu from "../models/Menu.js";
import mongoose from "mongoose";

// ==========================================
// 1. ADD ITEM TO CART
// ==========================================
export const addToCart = async (req, res) => {
  try {
    const { menuItemId: menuItem, quantity = 1 } = req.body;

    if (!mongoose.isValidObjectId(menuItem)) {
      return res.status(400).json({
        success: false,
        message: "Invalid menu item ID.",
      });
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be between 1 and 20.",
      });
    }

    const food = await Menu.findOne({
      _id: menuItem,
      isActive: true,
      isAvailable: true,
    });

    if (!food) {
      return res.status(404).json({
        success: false,
        message: "Food item not found or unavailable.",
      });
    }

    let cart = await Cart.findOne({ user: req.user.id });

    if (!cart) {
      cart = new Cart({
        user: req.user.id,
        items: [],
      });
    }

    const existingItem = cart.items.find(
      (item) => item.menuItem.toString() === menuItem
    );

    if (existingItem) {
      if (existingItem.quantity + quantity > 20) {
        return res.status(400).json({
          success: false,
          message: "Maximum quantity per item is 20.",
        });
      }

      existingItem.quantity += quantity;
    } else {
      cart.items.push({
        menuItem,
        quantity,
      });
    }

    await cart.save();

    await cart.populate("items.menuItem");

    return res.status(200).json({
      success: true,
      message: "Item added to cart successfully.",
      cart,
    });
  } catch (error) {
    console.error("Add To Cart Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to add item to cart.",
    });
  }
};

// ==========================================
// 2. GET USER CART
// ==========================================
export const getCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({
      user: req.user.id,
    }).populate("items.menuItem");

    if (!cart) {
      return res.status(200).json({
        success: true,
        message: "Your cart is empty.",
        cart: {
          items: [],
        },
      });
    }

    return res.status(200).json({
      success: true,
      cart,
    });
  } catch (error) {
    console.error("Get Cart Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch cart.",
    });
  }
};

// ==========================================
// 3. UPDATE CART ITEM QUANTITY
// ==========================================
export const updateCartItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const { quantity } = req.body;

    if (!mongoose.isValidObjectId(itemId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid cart item ID.",
      });
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be between 1 and 20.",
      });
    }

    const cart = await Cart.findOne({
      user: req.user.id,
    });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Cart not found.",
      });
    }

    const item = cart.items.id(itemId);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found.",
      });
    }

    const food = await Menu.findOne({
      _id: item.menuItem,
      isActive: true,
      isAvailable: true,
    });

    if (!food) {
      return res.status(400).json({
        success: false,
        message: "This food item is currently unavailable.",
      });
    }

    item.quantity = quantity;

    await cart.save();
    await cart.populate("items.menuItem");

    return res.status(200).json({
      success: true,
      message: "Cart quantity updated successfully.",
      cart,
    });
  } catch (error) {
    console.error("Update Cart Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update cart.",
    });
  }
};

// ==========================================
// 4. REMOVE ITEM FROM CART
// ==========================================
export const removeCartItem = async (req, res) => {
  try {
    const { itemId } = req.params;

    if (!mongoose.isValidObjectId(itemId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid cart item ID.",
      });
    }

    const cart = await Cart.findOne({
      user: req.user.id,
    });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Cart not found.",
      });
    }

    const item = cart.items.id(itemId);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found.",
      });
    }

    item.deleteOne();

    await cart.save();
    await cart.populate("items.menuItem");

    return res.status(200).json({
      success: true,
      message: "Item removed from cart.",
      cart,
    });
  } catch (error) {
    console.error("Remove Cart Item Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to remove cart item.",
    });
  }
};

// ==========================================
// 5. CLEAR CART
// ==========================================
export const clearCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({
      user: req.user.id,
    });

    if (!cart) {
      return res.status(200).json({
        success: true,
        message: "Cart is already empty.",
      });
    }

    cart.items = [];

    await cart.save();

    return res.status(200).json({
      success: true,
      message: "Cart cleared successfully.",
      cart,
    });
  } catch (error) {
    console.error("Clear Cart Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to clear cart.",
    });
  }
};
