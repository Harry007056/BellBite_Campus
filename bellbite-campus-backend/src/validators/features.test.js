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

test("specials validate real dates and multipart availability values", () => {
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

test("menu model supports specials without changing regular menu defaults", async () => {
  const createdBy = new mongoose.Types.ObjectId();
  const regularItem = new Menu({
    name: "Regular meal",
    price: 100,
    category: "lunch",
    createdBy,
  });
  await regularItem.validate();
  assert.equal(regularItem.isSpecial, false);
  assert.equal(regularItem.specialDate, null);

  const special = new Menu({
    name: "Today's meal",
    price: 125,
    category: "lunch",
    isSpecial: true,
    specialDate: "2026-12-15",
    createdBy,
  });
  await special.validate();
});

test("order timer and payment timestamps have compatible defaults", async () => {
  const order = new Order({
    orderNumber: "BB-TEST-ORDER",
    user: new mongoose.Types.ObjectId(),
    items: [{
      menuItem: new mongoose.Types.ObjectId(),
      name: "Regular meal",
      price: 100,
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
