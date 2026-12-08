
import jwt from "jsonwebtoken";

export const protect = (req, res, next) => {
  try {
    // 1. Get Authorization header
    const authHeader = req.headers.authorization;

    // 2. Check whether token exists
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Access denied. No token provided.",
      });
    }

    // 3. Extract token
    const token = authHeader.split(" ")[1];

    // 4. Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: "bellbite-campus",
      audience: "bellbite-campus-users",
    });

    // 5. Attach user information to request
    req.user = decoded;

    // 6. Allow request to continue
    next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      message:
        error.name === "TokenExpiredError"
          ? "Token expired. Please login again."
          : "Invalid token.",
    });
  }
};
