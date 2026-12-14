
import Menu from "../models/Menu.js";
import mongoose from "mongoose";
import cloudinary from "../config/cloudinary.js";

// ==========================================
// 1. CREATE MENU ITEM
// ==========================================
export const createMenu = async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      category,
      preparationTime,
    } = req.body;

    if (
      !name?.trim() ||
      price === undefined ||
      !category ||
      preparationTime === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Required menu fields are missing.",
      });
    }

    if (
      !Number.isFinite(Number(price)) ||
      Number(price) <= 0 ||
      !Number.isInteger(Number(preparationTime)) ||
      Number(preparationTime) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid price or preparation time.",
      });
    }

    const menu = await Menu.create({
      name: name.trim(),
      description: description?.trim() || "",
      price: Number(price),
      category,
      preparationTime: Number(preparationTime),
      createdBy: req.user.id,
    });

    return res.status(201).json({
      success: true,
      message: "Food item created successfully.",
      menu,
    });
  } catch (error) {
    console.error("Create Menu Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create food item.",
    });
  }
};

// ==========================================
// 2. GET ALL MENU ITEMS
// ==========================================
export const getAllMenu = async (req, res) => {
  try {
    const {
      search,
      category,
      available,
      page = 1,
      limit = 10,
    } = req.query;

    const pageNumber = Number(page);
    const limitNumber = Number(limit);

    if (
      !Number.isInteger(pageNumber) ||
      !Number.isInteger(limitNumber) ||
      pageNumber < 1 ||
      limitNumber < 1 ||
      limitNumber > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination values.",
      });
    }

    const filter = {
      isActive: true,
    };

    if (search?.trim()) {
      filter.$text = {
        $search: search.trim(),
      };
    }

    if (category) {
      filter.category = category;
    }

    if (available !== undefined) {
      if (!["true", "false"].includes(available)) {
        return res.status(400).json({
          success: false,
          message: "Invalid availability filter.",
        });
      }

      filter.isAvailable = available === "true";
    }

    const skip = (pageNumber - 1) * limitNumber;

    const [menu, total] = await Promise.all([
      Menu.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNumber),

      Menu.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      total,
      page: pageNumber,
      pages: Math.ceil(total / limitNumber),
      menu,
    });
  } catch (error) {
    console.error("Get Menu Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch menu.",
    });
  }
};

// ==========================================
// 3. GET MENU ITEM BY ID
// ==========================================
export const getMenuById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid menu ID.",
      });
    }

    const menu = await Menu.findOne({
      _id: id,
      isActive: true,
    });

    if (!menu) {
      return res.status(404).json({
        success: false,
        message: "Food item not found.",
      });
    }

    return res.status(200).json({
      success: true,
      menu,
    });
  } catch (error) {
    console.error("Get Menu By ID Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch food item.",
    });
  }
};

// ==========================================
// 4. UPDATE MENU ITEM
// ==========================================
export const updateMenu = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid menu ID.",
      });
    }

    const allowedFields = [
      "name",
      "description",
      "price",
      "category",
      "preparationTime",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update.",
      });
    }

    if (updates.name !== undefined) {
      if (typeof updates.name !== "string" || !updates.name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Invalid menu name.",
        });
      }

      updates.name = updates.name.trim();
    }

    if (updates.description !== undefined) {
      if (typeof updates.description !== "string") {
        return res.status(400).json({
          success: false,
          message: "Invalid description.",
        });
      }

      updates.description = updates.description.trim();
    }

    if (updates.price !== undefined) {
      if (
        !Number.isFinite(Number(updates.price)) ||
        Number(updates.price) <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Price must be greater than zero.",
        });
      }

      updates.price = Number(updates.price);
    }

    if (updates.preparationTime !== undefined) {
      if (
        !Number.isInteger(Number(updates.preparationTime)) ||
        Number(updates.preparationTime) <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Preparation time must be a positive integer.",
        });
      }

      updates.preparationTime = Number(updates.preparationTime);
    }

    const menu = await Menu.findOneAndUpdate(
      {
        _id: id,
        isActive: true,
      },
      {
        $set: updates,
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!menu) {
      return res.status(404).json({
        success: false,
        message: "Food item not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Menu item updated successfully.",
      menu,
    });
  } catch (error) {
    console.error("Update Menu Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update menu item.",
    });
  }
};

// ==========================================
// 5. UPDATE AVAILABILITY
// ==========================================
export const updateAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    const { isAvailable } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid menu ID.",
      });
    }

    if (typeof isAvailable !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isAvailable must be true or false.",
      });
    }

    const menu = await Menu.findOneAndUpdate(
      {
        _id: id,
        isActive: true,
      },
      {
        $set: { isAvailable },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!menu) {
      return res.status(404).json({
        success: false,
        message: "Food item not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Availability updated successfully.",
      menu,
    });
  } catch (error) {
    console.error("Update Availability Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update availability.",
    });
  }
};

// ==========================================
// 6. UPLOAD MENU IMAGE
// ==========================================
export const uploadMenuImage = async (req, res) => {
  let uploadedPublicId = null;

  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid menu ID.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select an image.",
      });
    }

    const menu = await Menu.findOne({
      _id: id,
      isActive: true,
    });

    if (!menu) {
      return res.status(404).json({
        success: false,
        message: "Food item not found.",
      });
    }

    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "bellbite-campus/menu",
          resource_type: "image",
        },
        (error, result) => {
          if (error) {
            reject(error);
          } else {
            resolve(result);
          }
        }
      );

      stream.end(req.file.buffer);
    });

    uploadedPublicId = result.public_id;

    const oldPublicId = menu.image?.publicId;

    menu.image = {
      url: result.secure_url,
      publicId: result.public_id,
    };

    await menu.save();

    // Delete old image only after the new image is saved
    if (oldPublicId) {
      try {
        await cloudinary.uploader.destroy(oldPublicId);
      } catch (cleanupError) {
        console.error("Old image cleanup failed:", cleanupError);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Menu image uploaded successfully.",
      image: menu.image,
    });

  } catch (error) {

    // Detailed Cloudinary error logging
    console.error("========== CLOUDINARY UPLOAD ERROR ==========");

    console.error({
      name: error?.name,
      message: error?.message,
      http_code: error?.http_code,
      error: error?.error,
      response: error?.response?.data,
      responseStatus: error?.response?.status,
      stack: error?.stack,
    });

    console.error("==============================================");

    if (uploadedPublicId) {
      try {
        await cloudinary.uploader.destroy(uploadedPublicId);
      } catch (cleanupError) {
        console.error("New image cleanup failed:", cleanupError);
      }
    }

    return res.status(500).json({
      success: false,
      message: "Failed to upload menu image.",
    });
  }
};

// ==========================================
// 7. DELETE MENU ITEM (SOFT DELETE)
// ==========================================
export const deleteMenu = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid menu ID.",
      });
    }

    const menu = await Menu.findOneAndUpdate(
      {
        _id: id,
        isActive: true,
      },
      {
        $set: {
          isActive: false,
          isAvailable: false,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!menu) {
      return res.status(404).json({
        success: false,
        message: "Food item not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Food item removed from active menu.",
    });

  } catch (error) {
    console.error("Delete Menu Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete food item.",
    });
  }
};
