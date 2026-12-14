import { io } from "socket.io-client";

const SOCKET_URL = "http://localhost:5000";
let sharedSocket;
let subscriberCount = 0;

export const connectSocket = (token) => {
  if (!sharedSocket) {
    sharedSocket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      autoConnect: false,
    });

    const nativeDisconnect = sharedSocket.disconnect.bind(sharedSocket);
    sharedSocket.disconnect = () => {
      subscriberCount = Math.max(0, subscriberCount - 1);
      if (subscriberCount === 0) {
        nativeDisconnect();
      }
      return sharedSocket;
    };
  } else {
    sharedSocket.auth = { token };
  }

  subscriberCount += 1;

  if (!sharedSocket.connected) {
    sharedSocket.connect();
  }

  return sharedSocket;
};