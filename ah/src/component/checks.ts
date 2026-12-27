import { v } from "convex/values";
import { internal } from "./_generated/api.js";
import { env, internalAction, internalMutation, internalQuery } from "./_generated/server.js";
import { shown } from "./domains.js";
import { asciiOf } from "./names.js";
import { Registries } from "./registries.js";
import { status } from "./schema.js";
import { daysLeft, warningFor, warnDays } from "./warnings.js";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const TOGETHER = 50;
const AT_ONCE = 5;

/** Sends the domains whose turn has come to be read, in groups. */
export const start = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const due = await ctx.db
      .query("domains")
      .withIndex("nextCheck", (q) => q.lte("nextCheck", Date.now()))
      .take(500);
    for (let at = 0; at < due.length; at += TOGETHER) {
      const group = due.slice(at, at + TOGETHER);
      // Not again while this group is being read. A group that is lost comes back in an hour.
      for (const { _id } of group) await ctx.db.patch("domains", _id, { nextCheck: Date.now() + HOUR });
      await ctx.scheduler.runAfter(0, internal.checks.read, { ids: group.map(({ _id }) => _id) });
    }
    return null;
  },
});

export const names = internalQuery({
  args: { ids: v.array(v.id("domains")) },
  returns: v.array(v.object({ id: v.id("domains"), name: v.string() })),
  handler: async (ctx, { ids }) => {
    const found = await Promise.all(ids.map((id) => ctx.db.get("domains", id)));
    return found.filter((one) => one !== null).map(({ _id, name }) => ({ id: _id, name }));
  },
});

export const read = internalAction({
  args: { ids: v.array(v.id("domains")) },
  returns: v.null(),
  handler: async (ctx, { ids }) => {
    const queue = await ctx.runQuery(internal.checks.names, { ids });
    const registries = new Registries();
    const next = async () => {
      for (let one = queue.shift(); one; one = queue.shift()) {
        const answer = await registries.read(asciiOf(one.name));
        await ctx.runMutation(internal.checks.save, { id: one.id, ...answer });
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, next));
    return null;
  },
});

export const save = internalMutation({
  args: {
    id: v.id("domains"),
    parts: v.union(v.null(), v.number()),
    status,
    expiresOn: v.union(v.null(), v.string()),
    registrar: v.union(v.null(), v.string()),
  },
  returns: v.null(),
  handler: async (ctx, { id, parts, ...answer }) => {
    const before = await ctx.db.get("domains", id);
    if (!before) return null;
    const now = Date.now();

    if (answer.status === "unreachable") {
      // The last date is still the best one there is. A name that was never read says why it has none.
      await ctx.db.patch("domains", id, { nextCheck: now + 6 * HOUR, ...(before.checkedAt === null && { status: "unreachable" as const }) });
    } else {
      const left = daysLeft(answer.expiresOn, now);
      await ctx.db.patch("domains", id, {
        ...answer,
        status: answer.status === "ok" && left !== null && left < 0 ? "expired" : answer.status,
        domain: parts ? before.name.split(".").slice(-parts).join(".") : before.name,
        checkedAt: now,
        // Once a day near the date or when something is wrong, once a week far from it.
        nextCheck: now + (answer.status === "ok" && left !== null && left > 60 ? 7 * DAY : DAY),
      });
    }

    const after = (await ctx.db.get("domains", id))!;
    const left = daysLeft(after.expiresOn, now);
    const warning = warningFor(after, left, warnDays(env.WARN_DAYS));
    if (warning !== after.warned) {
      await ctx.db.patch("domains", id, { warned: warning });
      if (warning && env.ON_DUE) await ctx.scheduler.runAfter(0, env.ON_DUE, { notice: { ...shown(after), daysLeft: left } });
    }
    return null;
  },
});
