import { Server } from "socket.io";
import jwt from "jsonwebtoken";

let io;

export const initializeSocket = (httpServer) => {
  if (io) {
    return io;
  }

  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL,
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
        process.env.JWT_SECRET
      );

      socket.userId = decoded.id || decoded.userId;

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