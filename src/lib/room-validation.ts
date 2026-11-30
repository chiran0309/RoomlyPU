import { z } from "zod";
export { fieldErrors } from "./validation";

const wholeNumber = (label: string, min: number, max: number) =>
  z.preprocess(
    (val) => {
      if (val === "" || val === null || val === undefined) return undefined;
      if (typeof val === "string") return Number(val.trim());
      return val;
    },
    z
      .number({ message: `${label} must be a whole number.` })
      .int(`${label} must be a whole number.`)
      .min(min, `${label} must be at least ${min}.`)
      .max(max, `${label} must be at most ${max}.`)
  );

export const roomSchema = z.object({
  name: z
    .string({ message: "Room name is required." })
    .trim()
    .min(2, "Room name must be at least 2 characters.")
    .max(80, "Room name must be at most 80 characters.")
    .regex(/^[^<>]*$/, "Room name cannot contain < or >."),
  type: z.enum(["CLASSROOM", "LABORATORY", "SEMINAR_ROOM"], {
    message: "Please choose CLASSROOM, LABORATORY, or SEMINAR_ROOM.",
  }),
  capacity: wholeNumber("Capacity", 1, 1000),
  building: z
    .string({ message: "Building is required." })
    .trim()
    .min(2, "Building must be at least 2 characters.")
    .max(80, "Building must be at most 80 characters.")
    .regex(/^[^<>]*$/, "Building cannot contain < or >."),
  floor: wholeNumber("Floor", -5, 100),
  description: z
    .string()
    .trim()
    .max(500, "Description must be at most 500 characters.")
    .regex(/^[^<>]*$/, "Description cannot contain < or >.")
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  amenities: z
    .array(
      z
        .string()
        .trim()
        .min(1, "Amenity cannot be empty.")
        .max(60, "Amenity must be at most 60 characters.")
        .regex(/^[^<>]*$/, "Amenity cannot contain < or >.")
    )
    .max(20, "You can list at most 20 amenities.")
    .optional()
    .default([]),
});