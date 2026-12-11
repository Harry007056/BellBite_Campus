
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

  role: z.enum(["student", "faculty"]).default("student"),

  collegeId: z.string()
    .trim()
    .max(64)
    .transform(value => value.toUpperCase())
    .optional(),
}).superRefine((value, ctx) => {
  if (value.role === "student" && !value.collegeId) {
    ctx.addIssue({
      code: "custom",
      message: "College ID is required for student registration.",
      path: ["collegeId"],
    });
  }
});

export const registerAdminSchema = z.object({
  fullName: z.string().trim().min(3).max(60),
  email: z.string().trim().email().transform(value => value.toLowerCase()),
  password: z.string().min(8).max(72),
  confirmPassword: z.string().min(8).max(72),
  role: z.literal("admin").optional(),
}).strict().refine(
  value => value.password === value.confirmPassword,
  {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  }
);

export const loginSchema = z.object({
  email: z.string()
    .trim()
    .email()
    .transform(value => value.toLowerCase()),

  password: z.string().min(1),

  role: z.enum(["student", "faculty", "canteen_staff", "admin"]).optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string()
    .trim()
    .email()
    .transform(value => value.toLowerCase()),
});

export const resetPasswordSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/i),
  password: z.string().min(8).max(72),
});

export const createStaffAdminSchema = z.object({
  fullName: z.string().trim().min(3).max(60),
  email: z.string().trim().email().transform(v => v.toLowerCase()),
  password: z.string().min(8).max(72),
  role: z.enum(["canteen_staff", "admin"]),
});


