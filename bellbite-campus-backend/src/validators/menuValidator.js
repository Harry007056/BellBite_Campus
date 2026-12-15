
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

const specialDateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value;
  }, "Date is invalid.");

const formBooleanSchema = z.preprocess((value) => {
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
}, z.boolean());

const specialFields = {
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional().default(""),
  price: z.coerce.number().positive().max(100000),
  category: z.enum(categories),
  specialDate: specialDateSchema,
  isAvailable: formBooleanSchema,
};

export const createSpecialSchema = z.object({
  body: z.object(specialFields).strict()
});

export const updateSpecialSchema = z.object({
  body: z.object({
    name: specialFields.name.optional(),
    description: specialFields.description.optional(),
    price: specialFields.price.optional(),
    category: specialFields.category.optional(),
    specialDate: specialFields.specialDate.optional(),
    isAvailable: formBooleanSchema.optional(),
  }).strict().refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required."
  )
});
