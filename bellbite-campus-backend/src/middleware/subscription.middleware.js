import { resolveSubscriptionOwner, getActiveEntitlement } from "../services/subscriptionService.js";

export function requireSubscription(featureKey) {
  return async (req, res, next) => {
    try {
      const owner = await resolveSubscriptionOwner(req.user.id);
      if (!owner) {
        return res.status(403).json({
          success: false,
          message: "A subscription owner could not be resolved for this account.",
        });
      }

      const entitlement = await getActiveEntitlement(owner.ownerType, owner.ownerId);
      if (!entitlement) {
        return res.status(402).json({
          success: false,
          message: "An active subscription or trial is required.",
        });
      }

      if (featureKey && !entitlement.plan.features?.some((feature) => feature.key === featureKey)) {
        return res.status(403).json({
          success: false,
          message: "This feature is not included in your current plan.",
        });
      }

      req.subscription = entitlement;
      req.subscriptionOwner = owner;
      next();
    } catch (error) {
      console.error("Subscription entitlement error:", error);
      return res.status(500).json({
        success: false,
        message: "Unable to verify subscription access.",
      });
    }
  };
}
