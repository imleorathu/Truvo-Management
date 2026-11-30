import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required."),
  organizationName: z.string().trim().min(2, "Organization name is required."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export const passwordResetSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});
