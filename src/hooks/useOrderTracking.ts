import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { connectSocket } from '../services/socket';
import type { Order } from '../types/api';

type OrderStatusEvent = {
  orderId: string;
  orderStatus: Order['orderStatus'];
};

export function useOrderTracking(orderId: string | undefined, onStatusUpdate: (event: OrderStatusEvent) => void) {
  const token = useAuthStore((state) => state.accessToken);
  const [connectionError, setConnectionError] = useState('');

  useEffect(() => {
    if (!token || !orderId) return;
    const socket = connectSocket(token);
    const handleStatus = (event: OrderStatusEvent) => {
      if (event.orderId === orderId) onStatusUpdate(event);
    };

    socket.on('order_status_updated', handleStatus);
    socket.on('connect_error', (error: Error) => setConnectionError(error.message));
    socket.on('connect', () => setConnectionError(''));

    return () => {
      socket.off('order_status_updated', handleStatus);
      socket.disconnect();
    };
  }, [onStatusUpdate, orderId, token]);

  return { connectionError };
}
