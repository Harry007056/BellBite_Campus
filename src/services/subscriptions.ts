import { apiClient } from './api';

export type PricingPlan = {
  _id: string;
  slug: string;
  name: string;
  audience: 'student' | 'canteen';
  priceInr: number;
  billingPeriodDays: number;
  trialEligible: boolean;
  trialDays: number;
  features: Array<{ key: string; label: string }>;
  limits: { menuItems: number; monthlyOrders: number; analyticsDays: number };
};

export type Subscription = {
  _id: string;
  status: 'trialing' | 'active' | 'past_due' | 'cancelled' | 'expired';
  plan: PricingPlan;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  trialEndsAt?: string | null;
};

export type SubscriptionPayment = {
  _id: string;
  status: 'created' | 'authorized' | 'captured' | 'failed' | 'refunded';
  amountInPaise: number;
  currency: string;
  receiptNumber: string;
  razorpayPaymentId?: string | null;
  failureReason?: string | null;
  plan: PricingPlan;
  createdAt: string;
};

export async function getPricingPlans(audience?: 'student' | 'canteen') {
  const { data } = await apiClient.get<{ plans: PricingPlan[] }>('/subscriptions/plans', {
    params: audience ? { audience } : undefined
  });
  return data.plans;
}

export async function getSubscriptionStatus() {
  const { data } = await apiClient.get<{ subscription: Subscription | null; trialUsed: boolean }>('/subscriptions/me');
  return data;
}

export async function startSubscriptionTrial(planId: string) {
  const { data } = await apiClient.post<{ subscription: Subscription }>('/subscriptions/trial', { planId });
  return data.subscription;
}

export async function createSubscriptionCheckout(planId: string) {
  const { data } = await apiClient.post<{
    key: string;
    checkoutType?: 'subscription';
    razorpayOrderId?: string;
    razorpaySubscriptionId?: string;
    amount: number;
    currency: string;
    plan: { id: string; name: string; priceInr: number };
  }>('/subscriptions/checkout', { planId });
  return data;
}

export async function verifySubscriptionPayment(result: {
  razorpay_order_id?: string;
  razorpay_subscription_id?: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}) {
  const { data } = await apiClient.post<{ subscription: Subscription }>('/subscriptions/verify', result);
  return data.subscription;
}

export async function cancelSubscription() {
  await apiClient.patch('/subscriptions/cancel');
}

export async function reactivateSubscription() {
  await apiClient.patch('/subscriptions/reactivate');
}

export async function getBillingHistory() {
  const { data } = await apiClient.get<{ payments: SubscriptionPayment[] }>('/subscriptions/billing');
  return data.payments;
}
