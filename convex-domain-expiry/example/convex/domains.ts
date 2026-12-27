import { DomainExpiry, domainValidator, onDueArgs } from "convex-domain-expiry";
import { v } from "convex/values";
import { components } from "./_generated/api.js";
import { internalMutation, mutation, query } from "./_generated/server.js";

const domains = new DomainExpiry(components.domainExpiry);

// In your app, take the team from the signed-in user instead of an argument.
export const add = mutation({
  args: { team: v.string(), name: v.string() },
  returns: v.null(),
  handler: async (ctx, { team, name }) => {
    await domains.watch(ctx, name, { owner: team });
    return null;
  },
});

export const remove = mutation({
  args: { team: v.string(), name: v.string() },
  returns: v.boolean(),
  handler: (ctx, { team, name }) => domains.unwatch(ctx, name, { owner: team }),
});

export const list = query({
  args: { team: v.string() },
  returns: v.array(domainValidator),
  handler: (ctx, { team }) => domains.list(ctx, { owner: team }),
});

/** Called by the component 30, 7 and 1 days before a date, and when a domain stops working. */
export const onDue = internalMutation({
  args: onDueArgs,
  returns: v.null(),
  handler: async (ctx, { notice }) => {
    const text = notice.status === "ok" ? `${notice.domain} expires in ${notice.daysLeft} days, on ${notice.expiresOn}.` : `${notice.domain}: ${notice.status}`;
    await ctx.db.insert("warnings", { team: notice.owner, text });
    return null;
  },
});

export const warnings = query({
  args: { team: v.string() },
  returns: v.array(v.string()),
  handler: async (ctx, { team }) => {
    const all = await ctx.db.query("warnings").order("desc").take(100);
    return all.filter((one) => one.team === team).map((one) => one.text);
  },
});
