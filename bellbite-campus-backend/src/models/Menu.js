
import mongoose from "mongoose";

const menuSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    price: {
      type: Number,
      required: true,
      min: 1,
    },

    category: {
      type: String,
      required: true,
      enum: [
        "breakfast",
        "lunch",
        "snacks",
        "beverages",
        "desserts",
      ],
    },

    image: {
      url: {
        type: String,
        default: null,
      },
      publicId: {
        type: String,
        default: null,
      },
    },

    isAvailable: {
      type: Boolean,
      default: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    isSpecial: {
      type: Boolean,
      default: false,
    },

    specialDate: {
      type: String,
      match: /^\d{4}-\d{2}-\d{2}$/,
      default: null,
    },

    preparationTime: {
      type: Number,
      default: 15,
      min: 1,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Text search index
menuSchema.index({
  name: "text",
  description: "text",
});

// Category and availability index
menuSchema.index({
  category: 1,
  isAvailable: 1,
});
menuSchema.index({
  isSpecial: 1,
  specialDate: 1,
  isActive: 1,
  isAvailable: 1,
});

const Menu = mongoose.model("Menu", menuSchema);

export default Menu;
