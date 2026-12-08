
import { z } from "zod";

export const registerSchema = z.object({
  fullName: z.string()
    .trim()
    .min(3)
    .max(60),

  email: z.string()
    .trim()
    .email()
    .transform(value => value.toLowerCase()),

  password: z.string()
    .min(8)
    .max(72),

  role: z.enum([
    "student",
    "faculty",
    "canteen_staff",
    "admin"
  ]).default("student"),
});

export const loginSchema = z.object({
  email: z.string()
    .trim()
    .email()
    .transform(value => value.toLowerCase()),

  password: z.string().min(1),
});

export const createStaffAdminSchema = z.object({
  fullName: z.string().trim().min(3).max(60),
  email: z.string().trim().email().transform(v => v.toLowerCase()),
  password: z.string().min(8).max(72),
  role: z.enum(["canteen_staff", "admin"]),
});


