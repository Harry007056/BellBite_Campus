
import "dotenv/config";

import express from "express";
import http from "http";
import cors from "cors";

import {
  securityHeaders,
  globalLimiter,
} from "./middleware/security.middleware.js";

import {
  notFound,
  errorHandler,
} from "./middleware/error.middleware.js";

import { initializeSocket } from "./config/socket.js";
import connectDB from "./config/database.js";

// Routes
import notificationRoutes from "./routes/notificationRoutes.js";
import menuRoutes from "./routes/menuRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import staffRoutes from "./routes/staffRoutes.js";
import studentRoutes from "./routes/studentRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import subscriptionRoutes from "./routes/subscriptionRoutes.js";

import {
  ensurePricingPlans,
} from "./controllers/subscriptionController.js";

import {
  expireSubscriptions,
} from "./services/subscriptionService.js";

// Payment webhook
import {
  razorpayWebhook,
} from "./controllers/paymentController.js";

const app = express();

// ==========================================
// HTTP SERVER
// ==========================================

const httpServer = http.createServer(app);

// ==========================================
// CORS CONFIGURATION
// ==========================================

const allowedOrigins = [
  ...new Set(
    [
      "https://bell-bite-campus.vercel.app",
      process.env.CLIENT_URL?.replace(/\/$/, ""),
    ].filter(Boolean)
  ),
];

console.log("Allowed CORS Origins:", allowedOrigins);

// Check whether the frontend origin is allowed
const isAllowedOrigin = (origin) => {
  // Allow requests without an Origin header
  if (!origin) {
    return true;
  }

  // Allow production frontend and CLIENT_URL
  if (allowedOrigins.includes(origin)) {
    return true;
  }

  // Allow preview deployments of this Vercel project
  const vercelPreviewPattern =
    /^https:\/\/bell-bite-campus-[a-z0-9]+-harry007056s-projects\.vercel\.app$/;

  return vercelPreviewPattern.test(origin);
};

// ==========================================
// CORS MIDDLEWARE
// ==========================================

app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }

      console.error("Blocked CORS origin:", origin);

      return callback(
        new Error("Not allowed by CORS")
      );
    },

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
    ],

    credentials: true,
  })
);

// ==========================================
// RAZORPAY WEBHOOK
// Must be before express.json()
// ==========================================

app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  razorpayWebhook
);

// ==========================================
// SUBSCRIPTION WEBHOOK
// Must be before express.json()
// ==========================================

app.post(
  "/api/subscriptions/webhook",
  express.raw({ type: "application/json" }),
  (req, res, next) =>
    import("./controllers/subscriptionController.js")
      .then(({ subscriptionWebhook }) =>
        subscriptionWebhook(req, res, next)
      )
      .catch(next)
);

// ==========================================
// JSON BODY PARSER
// ==========================================

app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = Buffer.from(buf);
    },
  })
);

// ==========================================
// REQUEST DEBUGGING
// ==========================================

app.use((req, res, next) => {
  if (req.path.includes("/register")) {
    console.log("Content-Type:", req.headers["content-type"]);
    console.log("Body keys:", Object.keys(req.body || {}));
    console.log("FullName:", req.body?.fullName);
  }

  next();
});

// ==========================================
// ROOT HEALTH CHECK
// ==========================================

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to BellBite Campus API",
    status: "Server is running",
  });
});

// ==========================================
// API ROUTES
// ==========================================

app.use("/api/auth", authRoutes);

app.use("/api/admin", adminRoutes);

app.use("/api/staff", staffRoutes);

app.use("/api/student", studentRoutes);

app.use("/api/menu", menuRoutes);

app.use("/api/reviews", reviewRoutes);

app.use("/api/cart", cartRoutes);

app.use("/api/orders", orderRoutes);

app.use("/api/payments", paymentRoutes);

app.use("/api/subscriptions", subscriptionRoutes);

app.use("/api/notifications", notificationRoutes);

// ==========================================
// SECURITY MIDDLEWARE
// ==========================================

app.use(securityHeaders);

app.use(globalLimiter);

// ==========================================
// HEALTH ROUTE
// ==========================================

app.use("/api/health", healthRoutes);

// ==========================================
// ERROR HANDLING
// ==========================================

app.use(notFound);

app.use(errorHandler);

// ==========================================
// START SERVER
// ==========================================

const startServer = async () => {
  try {
    // Connect MongoDB
    await connectDB();

    // Initialize subscription pricing plans
    await ensurePricingPlans();

    // Expire old subscriptions
    await expireSubscriptions();

    // Run subscription expiry check every hour
    setInterval(() => {
      void expireSubscriptions().catch((error) => {
        console.error(
          "Subscription expiry update failed:",
          error
        );
      });
    }, 60 * 60 * 1000);

    // Initialize Socket.IO
    initializeSocket(httpServer);

    const PORT = process.env.PORT || 5000;

    httpServer.listen(PORT, () => {
      console.log(
        `Server running on port ${PORT}`
      );

      console.log(
        "Socket.IO initialized successfully"
      );

      console.log(
        "CORS configuration initialized successfully"
      );
    });

  } catch (error) {
    console.error(
      "Server startup failed:",
      error.message
    );

    process.exit(1);
  }
};

startServer();
