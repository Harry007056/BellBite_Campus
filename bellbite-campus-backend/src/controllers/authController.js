
import User from "../models/User.js";
import Canteen from "../models/Canteen.js";
import { createHash, randomBytes } from "crypto";

import {
  registerSchema,
  registerAdminSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  createStaffAdminSchema,
} from "../validators/authValidator.js";
import generateToken from "../utils/generateToken.js";
import cloudinary from "../config/cloudinary.js";
import { getEmailTransporter, sendPasswordResetEmail } from "../config/email.js";

// ==========================================
// 1. REGISTER USER
// ==========================================
export const registerUser = async (req, res) => {
  try {
    const validation = registerSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.flatten().fieldErrors,
      });
    }

    const { fullName, email, password, role, collegeId } = validation.data;

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    if (role === "student" && await User.exists({ collegeId, role: "student" })) {
      return res.status(409).json({
        success: false,
        message: "This College ID is already registered.",
      });
    }

    const user = await User.create({
      fullName,
      email,
      password,
      ...(role === "student" ? { collegeId } : {}),
      role,
    });

    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      message: "Registration successful",
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const registerAdmin = async (req, res) => {
  try {
    const validation = registerAdminSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid Admin account details.",
        errors: validation.error.flatten().fieldErrors,
      });
    }

    const { fullName, email, password } = validation.data;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered.",
      });
    }

    let user;
    try {
      user = await User.create({
        fullName,
        email,
        password,
        role: "admin",
      });
    } catch (creationError) {
      if (creationError.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "Email already registered.",
        });
      }
      throw creationError;
    }

    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      message: "Admin account created successfully.",
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Admin registration error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to register Admin account.",
    });
  }
};


// ==========================================
// CREATE STAFF / ADMIN ACCOUNT
// ==========================================
export const createStaffAdmin = async (req, res) => {
  try {
    // Only an Admin can access this controller.
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only Admin can create Staff or Admin accounts.",
      });
    }

    const validation = createStaffAdminSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.flatten().fieldErrors,
      });
    }

    const { fullName, email, password, role } = validation.data;

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    let canteenId = null;
    if (role === "canteen_staff") {
      let canteen = await Canteen.findOne({ owner: req.user.id });
      if (!canteen) {
        canteen = await Canteen.create({
          name: "BellBite Canteen",
          owner: req.user.id,
        });
      }
      canteenId = canteen._id;
    }

    const user = await User.create({
      fullName,
      email,
      password,
      role,
      ...(canteenId ? { canteenId } : {}),
    });

    return res.status(201).json({
      success: true,
      message: `${role} account created successfully`,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    console.error("Create Staff/Admin error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create account",
    });
  }
};


// ==========================================
// 2. LOGIN USER
// ==========================================
export const loginUser = async (req, res) => {
  try {
    const validation = loginSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.flatten().fieldErrors,
      });
    }

    const { email, password, role } = validation.data;

    const user = await User.findOne({ email }).select("+password");

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive",
      });
    }

    if (role && user.role !== role) {
      return res.status(403).json({
        success: false,
        message: "This account does not have the selected role.",
      });
    }

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const validation = forgotPasswordSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    const mailer = getEmailTransporter();
    const user = await User.findOne({ email: validation.data.email });

    if (user) {
      const token = randomBytes(32).toString("hex");
      user.passwordResetTokenHash = createHash("sha256").update(token).digest("hex");
      user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();

      try {
        await sendPasswordResetEmail(user.email, token, mailer);
      } catch (emailError) {
        console.error("Password reset email delivery failed:", emailError);
        user.passwordResetTokenHash = undefined;
        user.passwordResetExpiresAt = undefined;
        await user.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: "If an account exists for that email, password reset instructions will be sent.",
    });
  } catch (error) {
    console.error("Forgot password error:", error);

    return res.status(503).json({
      success: false,
      message: "Password reset is temporarily unavailable. Please try again later.",
    });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const validation = resetPasswordSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "The reset link is invalid or expired.",
      });
    }

    const tokenHash = createHash("sha256").update(validation.data.token).digest("hex");
    const user = await User.findOneAndUpdate({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    }, {
      $unset: {
        passwordResetTokenHash: 1,
        passwordResetExpiresAt: 1,
      },
    }, {
      new: true,
    }).select("+password");

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "The reset link is invalid or expired.",
      });
    }

    user.password = validation.data.password;
    user.passwordChangedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password reset successfully. You can now log in with your new password.",
    });
  } catch (error) {
    console.error("Reset password error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reset password. Please try again.",
    });
  }
};

// ==========================================
// 3. GET USER PROFILE
// ==========================================
export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully",
      user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// 4. UPDATE USER PROFILE
// ==========================================
export const updateProfile = async (req, res) => {
  try {
    const { fullName } = req.body;

    if (!fullName || typeof fullName !== "string" || fullName.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: "Full name must contain at least 3 characters",
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        $set: {
          fullName: fullName.trim(),
        },
      },
      {
        new: true,
        runValidators: true,
      }
    ).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// 5. CHANGE PASSWORD
// ==========================================
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required",
      });
    }

    if (newPassword.length < 8 || newPassword.length > 72) {
      return res.status(400).json({
        success: false,
        message: "New password must contain 8 to 72 characters",
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from current password",
      });
    }

    const user = await User.findById(req.user.id).select("+password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const isPasswordValid = await user.comparePassword(currentPassword);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    // User model pre-save hook automatically hashes this password.
    user.password = newPassword;
    user.passwordChangedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// 6. UPLOAD PROFILE IMAGE
// ==========================================
export const uploadProfileImage = async (req, res) => {
  let uploadedPublicId = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a profile picture",
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Upload image buffer to Cloudinary.
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "bellbite-campus/profiles",
          resource_type: "image",
        },
        (error, result) => {
          if (error) return reject(error);
          resolve(result);
        }
      );

      stream.end(req.file.buffer);
    });

    uploadedPublicId = result.public_id;

    const oldPublicId = user.profileImage?.publicId;

    user.profileImage = {
      url: result.secure_url,
      publicId: result.public_id,
    };

    await user.save();

    // Delete previous image only after successful database save.
    if (oldPublicId) {
      try {
        await cloudinary.uploader.destroy(oldPublicId);
      } catch (deleteError) {
        console.error("Old profile image deletion failed:", deleteError.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Profile picture uploaded successfully",
      profileImage: user.profileImage,
    });
  } catch (error) {
    // Clean up newly uploaded image if database save fails.
    if (uploadedPublicId) {
      try {
        await cloudinary.uploader.destroy(uploadedPublicId);
      } catch (deleteError) {
        console.error("Cloudinary cleanup failed:", deleteError.message);
      }
    }

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Backward-compatible export if another route still uses this name.
export const uploadProfilePicture = uploadProfileImage;
