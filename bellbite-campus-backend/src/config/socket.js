import { Server } from "socket.io";
import jwt from "jsonwebtoken";

let io;

const allowedOrigins = [
  ...new Set(
    [
      "https://bell-bite-campus.vercel.app",
      process.env.CLIENT_URL?.replace(/\/$/, ""),
    ].filter(Boolean)
  ),
];

const isAllowedOrigin = (origin) => {
  if (!origin || allowedOrigins.includes(origin)) return true;
  return /^https:\/\/bell-bite-campus-[a-z0-9]+-harry007056s-projects\.vercel\.app$/.test(origin);
};

export const initializeSocket = (httpServer) => {
  if (io) {
    return io;
  }

  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isAllowedOrigin(origin)) return callback(null, true);
        return callback(new Error("Not allowed by CORS"));
      },
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  const activeConnections = new Map();

  // Authenticate every socket connection
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentication required"));
      }

      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET,
        {
          issuer: "bellbite-campus",
          audience: "bellbite-campus-users",
        }
      );

      socket.userId = decoded.id || decoded.userId;
      socket.userRole = decoded.role;

      if (!socket.userId) {
        return next(new Error("Invalid token payload"));
      }

      next();
    } catch (error) {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {
    const room = `user:${socket.userId}`;

    socket.join(room);
    if (socket.userRole === "admin") {
      socket.join("role:admin");
    }

    const currentCount = activeConnections.get(socket.userId) || 0;
    activeConnections.set(socket.userId, currentCount + 1);

    if (currentCount === 0) {
      console.log(`User connected: ${socket.userId}`);
    }

    socket.on("disconnect", () => {
      const remainingCount =
        (activeConnections.get(socket.userId) || 1) - 1;

      if (remainingCount > 0) {
        activeConnections.set(socket.userId, remainingCount);
      } else {
        activeConnections.delete(socket.userId);
        console.log(`User disconnected: ${socket.userId}`);
      }
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error("Socket.IO is not initialized");
  }

  return io;
};