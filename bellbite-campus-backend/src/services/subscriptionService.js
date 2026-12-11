import User from "../models/User.js";
import Canteen from "../models/Canteen.js";
import Subscription from "../models/Subscription.js";

export async function resolveSubscriptionOwner(userId) {
  const user = await User.findById(userId).select("role collegeId canteenId");
  if (!user) return null;

  if (user.role === "canteen_staff") {
    if (!user.canteenId) return null;
    const canteen = await Canteen.findById(user.canteenId);
    if (!canteen || !canteen.isActive) return null;
    return {
      user,
      ownerType: "canteen",
      ownerId: canteen._id,
      audience: "canteen",
      identityKey: `canteen:${canteen._id.toString()}`,
    };
  }

  if (user.role === "admin") {
    let canteen = await Canteen.findOne({ owner: userId });
    if (!canteen) {
      canteen = await Canteen.create({
        name: `${user.fullName || "Campus"} Canteen`,
        owner: userId,
      });
    }
    if (canteen) {
      return {
        user,
        ownerType: "canteen",
        ownerId: canteen._id,
        audience: "canteen",
        identityKey: `canteen:${canteen._id.toString()}`,
      };
    }
  }

  return null;
}

export async function expireSubscriptions(now = new Date()) {
  await Subscription.updateMany(
    {
      status: { $in: ["trialing", "active", "past_due"] },
      currentPeriodEnd: { $lt: now },
      cancelAtPeriodEnd: false,
    },
    {
      $set: { status: "expired" },
    }
  );

  await Subscription.updateMany(
    {
      status: { $in: ["trialing", "active", "past_due"] },
      currentPeriodEnd: { $lt: now },
      cancelAtPeriodEnd: true,
    },
    {
      $set: { status: "cancelled", cancelledAt: now },
    }
  );
}

export async function getActiveEntitlement(ownerType, ownerId, now = new Date()) {
  await expireSubscriptions(now);
  const subscription = await Subscription.findOne({
    ownerType,
    ownerId,
  }).populate("plan");

  if (
    !subscription ||
    !["trialing", "active"].includes(subscription.status) ||
    subscription.currentPeriodEnd <= now
  ) {
    return null;
  }

  return subscription;
}
