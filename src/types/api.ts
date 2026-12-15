export type MenuCategory = 'breakfast' | 'lunch' | 'snacks' | 'beverages' | 'desserts';

export type MenuItem = {
  _id: string;
  name: string;
  description: string;
  price: number;
  category: MenuCategory;
  image?: { url?: string | null };
  isAvailable: boolean;
  isActive: boolean;
  preparationTime: number;
  averageRating?: number;
  reviewCount?: number;
  isSpecial?: boolean;
  specialDate?: string | null;
};

export type CartItem = {
  _id: string;
  menuItem: MenuItem;
  quantity: number;
};

export type Cart = {
  _id?: string;
  items: CartItem[];
};

export type Order = {
  _id: string;
  orderNumber: string;
  user: string | { _id: string; fullName: string; email: string };
  items: Array<{
    menuItem: string;
    name: string;
    price: number;
    quantity: number;
    image: string;
  }>;
  subtotal: number;
  totalAmount: number;
  paymentMethod: 'cash' | 'online';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  paidAt?: string | null;
  orderStatus: 'placed' | 'confirmed' | 'preparing' | 'ready' | 'completed' | 'cancelled';
  cancellationReason?: string;
  estimatedPreparationTime: number;
  preparationEndsAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Notification = {
  _id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
  order?: { _id: string; orderNumber: string; orderStatus: Order['orderStatus'] } | null;
};
