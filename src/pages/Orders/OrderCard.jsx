{order.paymentMethod === "online" &&
  order.paymentStatus !== "paid" &&
  order.orderStatus !== "cancelled" && (
    <button onClick={() => payForOrder(order._id, token)}>
      Pay Now
    </button>
  )}