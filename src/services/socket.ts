import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';

const socketUrl = import.meta.env.VITE_SOCKET_URL
  ?? (import.meta.env.DEV
    ? 'http://localhost:5000'
    : 'https://bellbite-campus.onrender.com');

let sharedSocket: Socket | null = null;
let subscriberCount = 0;

export function connectSocket(token: string): Socket {
  if (!sharedSocket) {
    sharedSocket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      autoConnect: false
    });

    const nativeDisconnect = sharedSocket.disconnect.bind(sharedSocket);
    sharedSocket.disconnect = () => {
      subscriberCount = Math.max(0, subscriberCount - 1);
      if (subscriberCount === 0) {
        nativeDisconnect();
      }
      return sharedSocket!;
    };
  } else {
    sharedSocket.auth = { token };
  }

  subscriberCount += 1;

  if (!sharedSocket.connected) {
    sharedSocket.connect();
  }

  return sharedSocket;
}
