import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import Menu from "../models/Menu.js";
import Order from "../models/Order.js";
import { createSpecialSchema } from "./menuValidator.js";
import {
  updatePreparationTimeSchema,
} from "./orderValidator.js";
import {
  createReviewSchema,
  updateReviewSchema,
} from "./reviewValidator.js";

test("preparation time accepts the supported 1-180 minute range only", () => {
  for (const estimatedPreparationTime of [1, 15, 180]) {
    assert.equal(
      updatePreparationTimeSchema.safeParse({
        body: { estimatedPreparationTime },
      }).success,
      true
    );
  }

  for (const estimatedPreparationTime of [0, 181, 1.5, "invalid"]) {
    assert.equal(
      updatePreparationTimeSchema.safeParse({
        body: { estimatedPreparationTime },
      }).success,
      false
    );
  }
});

test("specials validate calendar dates and parse multipart availability", () => {
  const valid = createSpecialSchema.safeParse({
    body: {
      name: "Paneer wrap",
      description: "",
      price: "125",
      category: "lunch",
      specialDate: "2026-12-15",
      isAvailable: "false",
    },
  });
  assert.equal(valid.success, true);
  if (valid.success) assert.equal(valid.data.body.isAvailable, false);

  const invalidDate = createSpecialSchema.safeParse({
    body: {
      name: "Paneer wrap",
      price: "125",
      category: "lunch",
      specialDate: "2026-02-30",
      isAvailable: "true",
    },
  });
  assert.equal(invalidDate.success, false);
});

test("reviews require a valid star rating and a non-empty comment", () => {
  assert.equal(
    createReviewSchema.safeParse({
      body: { rating: "5", comment: "Fresh and tasty" },
    }).success,
    true
  );
  assert.equal(
    createReviewSchema.safeParse({
      body: { rating: "6", comment: "Fresh and tasty" },
    }).success,
    false
  );
  assert.equal(
    updateReviewSchema.safeParse({ body: {} }).success,
    false
  );
});

test("menu specials and order timestamps validate with backwards-compatible defaults", async () => {
  const createdBy = new mongoose.Types.ObjectId();
  const regularMenuItem = new Menu({
    name: "Regular meal",
    price: 100,
    category: "lunch",
    createdBy,
  });
  await regularMenuItem.validate();
  assert.equal(regularMenuItem.isSpecial, false);
  assert.equal(regularMenuItem.specialDate, null);

  const special = new Menu({
    name: "Today's meal",
    price: 125,
    category: "lunch",
    isSpecial: true,
    specialDate: "2026-12-15",
    createdBy,
  });
  await special.validate();

  const order = new Order({
    orderNumber: "BB-TEST-ORDER",
    user: new mongoose.Types.ObjectId(),
    items: [{
      menuItem: regularMenuItem._id,
      name: regularMenuItem.name,
      price: regularMenuItem.price,
      quantity: 1,
    }],
    subtotal: 100,
    totalAmount: 100,
    paymentMethod: "cash",
  });
  await order.validate();
  assert.equal(order.preparationEndsAt, null);
  assert.equal(order.paidAt, null);
});
