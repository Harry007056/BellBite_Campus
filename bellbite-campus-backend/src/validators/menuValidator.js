
import { z } from "zod";

const categories = [
  "breakfast",
  "lunch",
  "snacks",
  "beverages",
  "desserts"
];

export const createMenuSchema = z.object({
  body: z.object({
    name: z.string()
      .trim()
      .min(2)
      .max(100),

    description: z.string()
      .trim()
      .max(500)
      .optional(),

    price: z.coerce.number()
      .positive()
      .max(100000),

    category: z.enum(categories),

    preparationTime: z.coerce.number()
      .int()
      .min(1)
      .max(180)
      .optional()
  }).strict()
});

export const updateMenuSchema = z.object({
  body: z.object({
    name: z.string()
      .trim()
      .min(2)
      .max(100)
      .optional(),

    description: z.string()
      .trim()
      .max(500)
      .optional(),

    price: z.coerce.number()
      .positive()
      .max(100000)
      .optional(),

    category: z.enum(categories).optional(),

    preparationTime: z.coerce.number()
      .int()
      .min(1)
      .max(180)
      .optional()
  }).strict().refine(
    data => Object.keys(data).length > 0,
    "At least one field is required"
  )
});

export const availabilitySchema = z.object({
  body: z.object({
    isAvailable: z.boolean()
  }).strict()
});
