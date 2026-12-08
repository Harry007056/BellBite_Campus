
import "dotenv/config";
import menuRoutes from "./routes/menuRoutes.js";
import express from "express";
import cors from "cors";

import adminRoutes from "./routes/adminRoutes.js";
import staffRoutes from "./routes/staffRoutes.js";
import studentRoutes from "./routes/studentRoutes.js";
import authRoutes from "./routes/authRoutes.js";

import connectDB from "./config/database.js";

const app = express();

// Middleware
app.use(express.json());

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);

// Health check
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to BellBite Campus API",
    status: "Server is running",
  });
});

// Register request debugging
app.use((req, res, next) => {
  if (req.path.includes("/register")) {
    console.log("Content-Type:", req.headers["content-type"]);
    console.log("Body keys:", Object.keys(req.body || {}));
    console.log("FullName:", req.body?.fullName);
  }
  next();
});

// API Routes
app.use("/api/admin", adminRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/auth", authRoutes);

// Menu Routes
app.use("/api/menu", menuRoutes);

// API Health
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "BellBite Campus API is running",
    environment: process.env.NODE_ENV,
  });
});

// Start server after database connection
const startServer = async () => {
  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
