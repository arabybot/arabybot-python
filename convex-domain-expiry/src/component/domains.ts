import { v } from "convex/values";
import { internal } from "./_generated/api.js";
import type { Doc } from "./_generated/dataModel.js";
import { mutation, query, type QueryCtx } from "./_generated/server.js";
import { hostIn } from "./names.js";
import { domain } from "./schema.js";

const MINUTE = 60_000;

/** Starts watching a name. Its registry is asked at once, and `get` and `list` show the answer when it comes. */
export const watch = mutation({
  args: { name: v.string(), owner: v.string() },
  returns: domain,
  handler: async (ctx, { name, owner }) => {
    const host = hostIn(name);
    if (!host) throw new Error(`Not a domain name: ${name.slice(0, 100)}`);
    const known = await find(ctx, owner, host);
    if (known) return shown(known);
    const id = await ctx.db.insert("domains", {
      name: host,
      owner,
      domain: host,
      status: "checking",
      expiresOn: null,
      registrar: null,
      checkedAt: null,
      nextCheck: Date.now() + 10 * MINUTE,
      warned: null,
    });
    await ctx.scheduler.runAfter(0, internal.checks.read, { ids: [id] });
    return shown((await ctx.db.get("domains", id))!);
  },
});

/** Stops watching a name. Gives false when it was not watched. */
export const unwatch = mutation({
  args: { name: v.string(), owner: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { name, owner }) => {
    const known = await find(ctx, owner, hostIn(name));
    if (known) await ctx.db.delete("domains", known._id);
    return known !== null;
  },
});

export const get = query({
  args: { name: v.string(), owner: v.string() },
  returns: v.union(v.null(), domain),
  handler: async (ctx, { name, owner }) => {
    const known = await find(ctx, owner, hostIn(name));
    return known && shown(known);
  },
});

/** The names of an owner, the nearest date first and those without a date last. */
export const list = query({
  args: { owner: v.string(), limit: v.number() },
  returns: v.array(domain),
  handler: async (ctx, { owner, limit }) => {
    const most = Math.min(Math.max(Math.floor(limit), 1), 1000);
    const dated = await ctx.db
      .query("domains")
      .withIndex("expiresOn", (q) => q.eq("owner", owner).gt("expiresOn", null))
      .take(most);
    if (dated.length === most) return dated.map(shown);
    const undated = await ctx.db
      .query("domains")
      .withIndex("expiresOn", (q) => q.eq("owner", owner).eq("expiresOn", null))
      .take(most - dated.length);
    return [...dated, ...undated].map(shown);
  },
});

/** Asks the registry now. Gives false when the name is not watched, or when it was asked in the last minute. */
export const check = mutation({
  args: { name: v.string(), owner: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { name, owner }) => {
    const known = await find(ctx, owner, hostIn(name));
    if (!known || known.status === "checking" || Date.now() - (known.checkedAt ?? 0) < MINUTE) return false;
    await ctx.db.patch("domains", known._id, { nextCheck: Date.now() + 10 * MINUTE });
    await ctx.scheduler.runAfter(0, internal.checks.read, { ids: [known._id] });
    return true;
  },
});

async function find(ctx: QueryCtx, owner: string, name: string | null) {
  if (!name) return null;
  return await ctx.db
    .query("domains")
    .withIndex("name", (q) => q.eq("owner", owner).eq("name", name))
    .unique();
}

export function shown({ name, owner, domain, status, expiresOn, registrar, checkedAt }: Doc<"domains">) {
  return { name, owner, domain, status, expiresOn, registrar, checkedAt };
}
