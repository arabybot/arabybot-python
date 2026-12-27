import { v } from "convex/values";
import { internal } from "./_generated/api.js";
import type { Doc } from "./_generated/dataModel.js";
import { mutation, query } from "./_generated/server.js";
import { content, message } from "./schema.js";

const DAY = 86_400_000;

/**
 * Puts a message in the queue and gives its id. It goes when the transaction commits, so a mutation that fails
 * sends nothing. A reference that was used before gives the id of its first message.
 */
export const send = mutation({
  args: { to: v.string(), reference: v.optional(v.string()), ...content },
  returns: v.id("messages"),
  handler: async (ctx, { to, reference = null, ...said }) => {
    if (reference !== null) {
      if (!reference || reference.length > 100) throw new Error("A reference has 1 to 100 characters.");
      const first = await ctx.db
        .query("messages")
        .withIndex("reference", (q) => q.eq("reference", reference))
        .first();
      if (first) return first._id;
    }
    const id = await ctx.db.insert("messages", {
      to: numberIn(to),
      reference,
      content: checked(said),
      status: "queued",
      error: null,
      updatedAt: Date.now(),
      remote: null,
      attempts: 0,
      next: null,
    });
    const next = await ctx.scheduler.runAfter(0, internal.delivery.deliver, { id, attempt: 0 });
    await ctx.db.patch("messages", id, { next });
    return id;
  },
});

export const get = query({
  args: { id: v.string() },
  returns: v.union(v.null(), message),
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("messages", args.id);
    const found = id && (await ctx.db.get("messages", id));
    return found ? shown(found) : null;
  },
});

/** The newest messages, of everybody or of one number. */
export const list = query({
  args: { to: v.optional(v.string()), limit: v.number() },
  returns: v.array(message),
  handler: async (ctx, { to, limit }) => {
    const all = ctx.db.query("messages");
    const some = to === undefined ? all : all.withIndex("to", (q) => q.eq("to", numberIn(to)));
    const found = await some.order("desc").take(Math.min(Math.max(Math.floor(limit), 1), 500));
    return found.map(shown);
  },
});

/** Deletes messages older than some days, up to 500 at a time. Gives how many it deleted. */
export const clear = mutation({
  args: { olderThanDays: v.number() },
  returns: v.number(),
  handler: async (ctx, { olderThanDays }) => {
    if (!(olderThanDays >= 1)) throw new Error("olderThanDays is at least 1.");
    const old = await ctx.db
      .query("messages")
      .withIndex("by_creation_time", (q) => q.lt("_creationTime", Date.now() - olderThanDays * DAY))
      .take(500);
    for (const { _id } of old) await ctx.db.delete("messages", _id);
    return old.length;
  },
});

export function shown({ _id, _creationTime, to, reference, content, status, error, updatedAt }: Doc<"messages">) {
  return { id: _id as string, to, reference, template: content.template ?? null, status, error, createdAt: _creationTime, updatedAt };
}

/** "+20 100 123 4567", "0020…" or "٢٠١٠٠…" as WhatsApp wants it: digits only, the country code first. */
function numberIn(text: string): string {
  const digits = text.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) & 15)).replace(/[\s().\-\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
  const number = /^(?:\+|00)?([1-9]\d{7,14})$/.exec(digits)?.[1];
  if (!number) throw new Error("A phone number is written with its country code, like +201001234567.");
  return number;
}

type Content = Doc<"messages">["content"];

function checked({ text, from, template, variables, buttons, ...rest }: Content): Content {
  const sender = from === undefined ? {} : { from: numberIn(from) };
  if ((template === undefined) === (text === undefined)) throw new Error("A message has a template or a text.");
  if (text !== undefined) {
    if (!text.trim() || text.length > 4096) throw new Error("A text has 1 to 4,096 characters.");
    return { text, ...sender };
  }
  return { template, ...rest, ...(variables && { variables: filled(variables, "Variable") }), ...(buttons && { buttons: filled(buttons, "Button value") }), ...sender };
}

/** WhatsApp refuses a template with an empty value, and one with a line break or a tab in it. */
function filled(values: string[], name: string): string[] {
  return values.map((value, at) => {
    const text = value.replace(/\s+/g, " ").trim();
    if (!text) throw new Error(`${name} ${at + 1} of the template is empty.`);
    return text;
  });
}
