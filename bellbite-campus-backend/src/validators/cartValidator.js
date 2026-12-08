
import { z } from "zod";

export const addToCartSchema = z.object({
  body: z.object({
    menuItemId: z.string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid menu item ID"),

    quantity: z.coerce.number()
      .int()
      .min(1)
      .max(20)
      .default(1)
  }).strict()
});

export const updateCartSchema = z.object({
  body: z.object({
    quantity: z.coerce.number()
      .int()
      .min(1)
      .max(20)
  }).strict()
});
