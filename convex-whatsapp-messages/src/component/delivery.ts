import { v } from "convex/values";
import { ask } from "./arabybot.js";
import { internal } from "./_generated/api.js";
import type { Doc } from "./_generated/dataModel.js";
import { env, internalAction, internalMutation, type MutationCtx } from "./_generated/server.js";
import { shown } from "./messages.js";
import { content, message, status } from "./schema.js";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

/** The wait after each attempt that got no answer, or an answer that may be another one later. */
const WAITS = [10 * SECOND, MINUTE, 5 * MINUTE, 20 * MINUTE, HOUR, 3 * HOUR];
/** An attempt that did not report back in this time was lost, and the next one starts. */
const LOST = 2 * MINUTE;
/** When the status is read after ArabyBot took the message. */
const LOOKS = [10 * SECOND, MINUTE, 5 * MINUTE, 30 * MINUTE, 2 * HOUR, 8 * HOUR, 24 * HOUR];

// The same reference never goes twice at ArabyBot, which is what makes a second attempt safe.
const referenceOf = (id: string, reference: string | null) => reference ?? `convex-${id}`;

export const deliver = internalAction({
  args: { id: v.id("messages"), attempt: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const job = await ctx.runMutation(internal.delivery.begin, args);
    if (!job) return null;
    const { to, reference, content } = job;
    const outcome = await ask(env.ARABYBOT_SEND_KEY, "POST", content.template ? "messages/template" : "messages/text", { to, reference, ...content });
    await ctx.runMutation(internal.delivery.done, { ...args, outcome });
    return null;
  },
});

export const begin = internalMutation({
  args: { id: v.id("messages"), attempt: v.number() },
  returns: v.union(v.null(), v.object({ to: v.string(), reference: v.string(), content: v.object(content) })),
  handler: async (ctx, { id, attempt }) => {
    const found = await ctx.db.get("messages", id);
    if (!found || found.status !== "queued" || found.attempts !== attempt) return null;
    if (attempt > WAITS.length) {
      await change(ctx, found, "failed", { next: null });
      return null;
    }
    const next = await ctx.scheduler.runAfter(LOST, internal.delivery.deliver, { id, attempt: attempt + 1 });
    await ctx.db.patch("messages", id, { attempts: attempt + 1, next });
    return { to: found.to, reference: referenceOf(id, found.reference), content: found.content };
  },
});

const outcome = v.object({
  status: v.union(status, v.literal("again")),
  remote: v.union(v.null(), v.string()),
  error: message.fields.error,
  wait: v.union(v.null(), v.number()),
});

export const done = internalMutation({
  args: { id: v.id("messages"), attempt: v.number(), outcome },
  returns: v.null(),
  handler: async (ctx, { id, attempt, outcome }) => {
    const found = await ctx.db.get("messages", id);
    if (!found || found.status !== "queued") return null;
    if (found.next) await ctx.scheduler.cancel(found.next);

    if (outcome.status === "again" && attempt < WAITS.length) {
      const next = await ctx.scheduler.runAfter(Math.max(WAITS[attempt], outcome.wait ?? 0), internal.delivery.deliver, { id, attempt: attempt + 1 });
      await ctx.db.patch("messages", id, { attempts: attempt + 1, next, error: outcome.error, updatedAt: Date.now() });
      return null;
    }
    const now = outcome.status === "again" ? "failed" : outcome.status;
    await change(ctx, found, now, { remote: outcome.remote, error: outcome.error, next: null });
    if (now !== "failed") await ctx.scheduler.runAfter(LOOKS[0], internal.delivery.look, { id, turn: 0 });
    return null;
  },
});

/** Reads the status of a message that ArabyBot has. */
export const look = internalAction({
  args: { id: v.id("messages"), turn: v.number() },
  returns: v.null(),
  handler: async (ctx, { id, turn }) => {
    const remote = await ctx.runMutation(internal.delivery.remote, { id, turn });
    if (!remote) return null;
    const outcome = await ask(env.ARABYBOT_SEND_KEY, "GET", `messages/${encodeURIComponent(remote)}`);
    if (outcome.status !== "again" && outcome.remote) await ctx.runMutation(internal.delivery.seen, { id, status: outcome.status, error: outcome.error });
    return null;
  },
});

export const remote = internalMutation({
  args: { id: v.id("messages"), turn: v.number() },
  returns: v.union(v.null(), v.string()),
  handler: async (ctx, { id, turn }) => {
    const found = await ctx.db.get("messages", id);
    if (!found || found.status === "read" || found.status === "failed") return null;
    // The next look is set before this one, so that one that is lost does not end them.
    if (turn + 1 < LOOKS.length) await ctx.scheduler.runAfter(LOOKS[turn + 1] - LOOKS[turn], internal.delivery.look, { id, turn: turn + 1 });
    return found.remote;
  },
});

export const seen = internalMutation({
  args: { id: v.id("messages"), status, error: message.fields.error },
  returns: v.null(),
  handler: async (ctx, { id, status, error }) => {
    const found = await ctx.db.get("messages", id);
    if (found && found.status !== status) await change(ctx, found, status, { error });
    return null;
  },
});

async function change(ctx: MutationCtx, before: Doc<"messages">, status: Doc<"messages">["status"], more: Partial<Doc<"messages">>) {
  await ctx.db.patch("messages", before._id, { ...more, status, updatedAt: Date.now() });
  if (env.ON_STATUS) await ctx.scheduler.runAfter(0, env.ON_STATUS, { message: shown((await ctx.db.get("messages", before._id))!) });
}
