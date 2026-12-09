export type Category = {
  name: string;
  slug: string;
  emoji: string;
  accent: string;
  description: string;
};

export const categories: Category[] = [
  {
    name: 'Breakfast',
    slug: 'breakfast',
    emoji: '🥞',
    accent: 'bg-[#FDE7DE]',
    description: 'Warm and quick bites to power your campus day.'
  },
  {
    name: 'Lunch',
    slug: 'lunch',
    emoji: '🍛',
    accent: 'bg-[#EAF7EA]',
    description: 'Satisfying, wholesome meals for every hunger level.'
  },
  {
    name: 'Snacks',
    slug: 'snacks',
    emoji: '🍟',
    accent: 'bg-[#FFF2CF]',
    description: 'Crispy favourites for midday energy.'
  },
  {
    name: 'Beverages',
    slug: 'beverages',
    emoji: '🥤',
    accent: 'bg-[#E4F4FF]',
    description: 'Fresh drinks to keep you refreshed between classes.'
  },
  {
    name: 'Desserts',
    slug: 'desserts',
    emoji: '🍰',
    accent: 'bg-[#FDE9F2]',
    description: 'Sweet treats for a well-earned campus break.'
  }
];

export const testimonials = [
  {
    name: 'Aisha',
    course: 'B.Tech CSE',
    quote: 'Ordering ahead makes it easier to get food between classes without waiting in line.'
  },
  {
    name: 'Rohan',
    course: 'MBA Student',
    quote: 'The order status updates make it clear when my pickup is ready.'
  },
  {
    name: 'Neha',
    course: 'Design Student',
    quote: 'I can browse the canteen menu and order my snacks before my break.'
  }
];

export const benefits = [
  'Order ahead from the live canteen menu',
  'Follow order progress and pickup updates',
  'Browse the menu by category',
  'Choose cash at pickup or online payment'
];

export const howSteps = [
  'Explore the Menu',
  'Add Your Favourite Food',
  'Place Your Order',
  'Pick Up When Ready'
];
