import { useEffect, useState } from "react";
import { connectSocket } from "../services/socket";

export const useOrderTracking = (token, orderId) => {
  const [orderStatus, setOrderStatus] = useState(null);
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    if (!token) return;

    const socket = connectSocket(token);

    socket.on("order_status_updated", (data) => {
      if (data.orderId === orderId) {
        setOrderStatus(data.orderStatus);
      }
    });

    socket.on("new_notification", (data) => {
      setNotification(data);
    });

    socket.on("connect_error", (error) => {
      console.error("Socket connection failed:", error.message);
    });

    return () => {
      socket.disconnect();
    };
  }, [token, orderId]);

  return {
    orderStatus,
    notification,
  };
};