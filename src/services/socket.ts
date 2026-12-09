import { io } from 'socket.io-client';

const socketUrl = import.meta.env.VITE_SOCKET_URL ?? 'http://localhost:5000';

export function connectSocket(token: string) {
  return io(socketUrl, {
    auth: { token },
    transports: ['websocket', 'polling']
  });
}
