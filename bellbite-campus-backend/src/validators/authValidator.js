
import { z } from "zod";

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(3, "Name must contain at least 3 characters")
    .max(60, "Name cannot exceed 60 characters"),

  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .transform((value) => value.toLowerCase()),

  password: z
    .string()
    .min(8, "Password must contain at least 8 characters")
    .max(72, "Password is too long"),

  role: z.enum(["student", "faculty"]).default("student"),
});


// Login validation
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .transform((value) => value.toLowerCase()),

  password: z
    .string()
    .min(1, "Password is required"),
});


export const updateProfileSchema = z.object({
  body: z.object({
    fullName: z.string()
      .trim()
      .min(3, "Name must contain at least 3 characters")
      .max(50)
      .optional(),

    phone: z.string()
      .regex(/^[0-9]{10}$/, "Enter a valid 10-digit phone number")
      .optional(),
  }).strict().refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  ),
});


export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string()
      .min(8, "Password must contain at least 8 characters")
      .max(72),
    confirmPassword: z.string()
  }).strict().refine(
    (data) => data.newPassword === data.confirmPassword,
    {
      message: "Passwords do not match",
      path: ["confirmPassword"]
    }
  )
});

