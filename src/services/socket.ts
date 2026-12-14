import { io } from 'socket.io-client';

const socketUrl = import.meta.env.VITE_SOCKET_URL
  ?? (import.meta.env.DEV
    ? 'http://localhost:5000'
    : 'https://bellbite-campus.onrender.com');

export function connectSocket(token: string) {
  return io(socketUrl, {
    auth: { token },
    transports: ['websocket', 'polling']
  });
}
