import { useOrderTracking } from "../hooks/useOrderTracking";

function OrderTracking({ token, orderId, initialStatus }) {
  const { orderStatus, notification } =
    useOrderTracking(token, orderId);

  const currentStatus = orderStatus || initialStatus;

  return (
    <div>
      <h2>Live Order Tracking</h2>

      <h3>Status: {currentStatus}</h3>

      {notification && (
        <p>{notification.title}: {notification.message}</p>
      )}
    </div>
  );
}

export default OrderTracking;
