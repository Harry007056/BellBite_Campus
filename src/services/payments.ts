import { apiClient } from './api';
import type { Order } from '../types/api';

type PaymentOrderResponse = {
  key: string;
  razorpayOrderId: string;
  amount: number;
  currency: string;
  bellbiteOrderId: string;
};

type RazorpayResult = {
  razorpay_order_id?: string;
  razorpay_subscription_id?: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id?: string;
  subscription_id?: string;
  prefill: { name: string; email: string };
  handler: (result: RazorpayResult) => void;
  modal: { ondismiss: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => {
      open: () => void;
      on: (event: string, handler: (response: { error?: { description?: string } }) => void) => void;
    };
  }
}

export async function payForOrder(order: Order, fullName: string, email: string): Promise<void> {
  const { data: payment } = await apiClient.post<PaymentOrderResponse>(`/payments/create/${order._id}`);
  if (!window.Razorpay) {
    throw new Error('Razorpay checkout did not load. Reload the page and try payment again from your order.');
  }

  await new Promise<void>((resolve, reject) => {
    const checkout = new window.Razorpay!({
      key: payment.key,
      amount: payment.amount,
      currency: payment.currency,
      name: 'BellBite Campus',
      description: `Order ${order.orderNumber}`,
      order_id: payment.razorpayOrderId,
      prefill: { name: fullName, email },
      handler: async (result) => {
        try {
          const { data } = await apiClient.post<{ paymentStatus: Order['paymentStatus'] }>('/payments/verify', result);
          if (data.paymentStatus === 'paid') resolve();
          else reject(new Error('Payment authorized but not yet captured. Check the order status again shortly.'));
        } catch (error) {
          reject(error);
        }
      },
      modal: {
        ondismiss: () => reject(new Error('Payment was not completed. You can retry it from your order.'))
      }
    });

    checkout.on('payment.failed', (response) => {
      reject(new Error(response.error?.description || 'Payment failed. You can retry it from your order.'));
    });
    checkout.open();
  });
}
