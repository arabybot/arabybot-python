import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  orders: defineTable({
    customer: v.string(),
    phone: v.string(),
    shipped: v.boolean(),
    /** The id of the message that said the order is on its way. */
    message: v.optional(v.string()),
    /** Set when WhatsApp could not deliver it, so that somebody calls. */
    call: v.optional(v.string()),
  }),
});
