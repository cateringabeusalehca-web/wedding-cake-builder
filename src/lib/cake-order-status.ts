import { z } from "zod";

// Keep external integrations aligned with the Admin dashboard's choices.
export const cakeOrderStatusSchema = z.enum(["pending", "reviewed", "confirmed", "completed", "cancelled"]);