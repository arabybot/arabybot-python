import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const status = v.union(
  /** Waiting to be handed to ArabyBot, for the first time or again. */
  v.literal("queued"),
  /** ArabyBot has it. */
  v.literal("accepted"),
  /** WhatsApp has it. */
  v.literal("sent"),
  v.literal("delivered"),
  v.literal("read"),
  v.literal("failed"),
);

/** What a message says. */
export const content = {
  /** The name of an approved template. */
  template: v.optional(v.string()),
  /** The language of the template, such as "en" or "ar". */
  language: v.optional(v.string()),
  variables: v.optional(v.array(v.string())),
  /** The link of the template's picture, video or document, or the text of its header variable. */
  header: v.optional(v.string()),
  /** The values of the template's variable buttons. */
  buttons: v.optional(v.array(v.string())),
  /** A plain text, for the 24 hours after the customer's last message. */
  text: v.optional(v.string()),
  /** The WhatsApp number to send from, when the account has more than one. */
  from: v.optional(v.string()),
};

/** What an app sees of a message. */
export const message = v.object({
  id: v.string(),
  /** Digits only, with the country code. */
  to: v.string(),
  /** Your own name for the message, like "order-1042-shipped". Each reference is sent once. */
  reference: v.union(v.null(), v.string()),
  template: v.union(v.null(), v.string()),
  status,
  /** Why it failed, or why it is being tried again. */
  error: v.union(v.null(), v.object({ code: v.string(), text: v.string() })),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export default defineSchema({
  messages: defineTable({
    to: v.string(),
    reference: v.union(v.null(), v.string()),
    content: v.object(content),
    status,
    error: message.fields.error,
    updatedAt: v.number(),
    /** The message's number in ArabyBot. */
    remote: v.union(v.null(), v.string()),
    attempts: v.number(),
    /** The next attempt, which also runs when an attempt is lost half-way. */
    next: v.union(v.null(), v.id("_scheduled_functions")),
  })
    .index("reference", ["reference"])
    .index("to", ["to"]),
});
