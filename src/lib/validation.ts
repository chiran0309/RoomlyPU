import { z } from "zod";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name must be at most 80 characters.")
    .regex(/^[^<>]*$/, "Name cannot contain < or >."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Email is too long.")
    .email("Please enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(72, "Password must be at most 72 characters.")
    .regex(/[A-Za-z]/, "Password must contain a letter.")
    .regex(/[0-9]/, "Password must contain a number."),
});

// Turns Zod's error list into { fieldName: "message" }
export function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254, "Email is too long.").email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required.").max(72, "Password is too long."),
});

export const createBookingSchema = z.object({
  roomId: z.string().min(1, "Please choose a room."),
  type: z.enum(["CLASS", "SEMINAR", "EXAM"], { message: "Please choose a booking type." }),
  classMode: z.enum(["THEORY", "LAB"], { message: "Class kind must be THEORY or LAB." }).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must look like 2026-12-01."),
  from: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Start time must look like 14:00."),
  to: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "End time must look like 16:00."),
  purpose: z
    .string()
    .trim()
    .min(3, "Purpose must be at least 3 characters.")
    .max(200, "Purpose must be at most 200 characters.")
    .regex(/^[^<>]*$/, "Purpose cannot contain < or >."),
});