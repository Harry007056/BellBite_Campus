const defaultPricingPlans = [
  {
    slug: "canteen-starter",
    name: "Canteen Starter",
    audience: "canteen",
    priceInr: 499,
    billingPeriodDays: 30,
    trialEligible: true,
    trialDays: 30,
    features: [
      { key: "menu_management", label: "Menu management" },
      { key: "order_management", label: "Order management" },
      { key: "basic_analytics", label: "Basic sales analytics" },
      { key: "staff_accounts", label: "Canteen staff access" },
    ],
    limits: { monthlyOrders: 1000, analyticsDays: 7, menuItems: 50 },
  },
  {
    slug: "canteen-growth",
    name: "Canteen Growth",
    audience: "canteen",
    priceInr: 999,
    billingPeriodDays: 30,
    trialEligible: true,
    trialDays: 30,
    features: [
      { key: "menu_management", label: "Menu management" },
      { key: "order_management", label: "Order management" },
      { key: "advanced_analytics", label: "Advanced sales analytics" },
      { key: "staff_accounts", label: "Multiple staff accounts" },
      { key: "priority_support", label: "Priority support" },
    ],
    limits: { monthlyOrders: 5000, analyticsDays: 90, menuItems: 500 },
  },
  {
    slug: "canteen-enterprise",
    name: "Canteen Pro",
    audience: "canteen",
    priceInr: 1999,
    billingPeriodDays: 30,
    trialEligible: true,
    trialDays: 30,
    features: [
      { key: "menu_management", label: "Menu management" },
      { key: "order_management", label: "Order management" },
      { key: "advanced_analytics", label: "Advanced sales analytics" },
      { key: "staff_accounts", label: "Unlimited staff access" },
      { key: "priority_support", label: "Priority support" },
      { key: "custom_branding", label: "Custom canteen branding" },
    ],
    limits: { monthlyOrders: 20000, analyticsDays: 365, menuItems: 2000 },
  },
];

export async function seedPricingPlans(PricingPlan) {
  let plans = defaultPricingPlans;

  if (process.env.PRICING_PLANS_JSON) {
    try {
      const configured = JSON.parse(process.env.PRICING_PLANS_JSON);
      if (Array.isArray(configured) && configured.length) {
        const canteenPlans = configured.filter((plan) => plan.audience === "canteen");
        if (canteenPlans.length) plans = canteenPlans;
      }
    } catch (error) {
      console.error("Invalid PRICING_PLANS_JSON; using default plans.", error.message);
    }
  }

  await PricingPlan.updateMany(
    { audience: "student" },
    { $set: { isActive: false } }
  );
  await PricingPlan.updateMany(
    { audience: "canteen", slug: { $nin: plans.map((plan) => plan.slug) } },
    { $set: { isActive: false } }
  );

  for (const plan of plans) {
    await PricingPlan.updateOne(
      { slug: plan.slug },
      { $set: plan },
      { upsert: true }
    );
  }
}
