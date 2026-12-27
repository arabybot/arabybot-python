import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // The warnings your app would send as an e-mail or a message.
  warnings: defineTable({ team: v.string(), text: v.string() }),
});
