
import { z } from "zod";

export const createOrderSchema = z.object({
  body: z.object({
    paymentMethod: z.enum(["cash", "online"])
  }).strict()
});

export const updateOrderStatusSchema = z.object({
  body: z.object({
    orderStatus: z.enum([
      "confirmed",
      "preparing",
      "ready",
      "completed"
    ])
  }).strict()
});

export const cancelOrderSchema = z.object({
  body: z.object({
    reason: z.string()
      .trim()
      .max(200)
      .optional()
      .default("")
  }).strict()
});
