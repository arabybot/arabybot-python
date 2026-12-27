import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const status = v.union(
  v.literal("checking"),
  v.literal("ok"),
  v.literal("expired"),
  v.literal("on_hold"),
  v.literal("redemption"),
  v.literal("pending_delete"),
  v.literal("not_found"),
  v.literal("no_date"),
  v.literal("unreachable"),
);

/** What an app sees of a watched domain. */
export const domain = v.object({
  /** The name as it was given, like "shop.example.com". */
  name: v.string(),
  owner: v.string(),
  /** The registered domain inside that name, like "example.com". */
  domain: v.string(),
  status,
  /** "2027-03-14", or null when the registry gives no date. */
  expiresOn: v.union(v.null(), v.string()),
  registrar: v.union(v.null(), v.string()),
  /** When the registry last answered. */
  checkedAt: v.union(v.null(), v.number()),
});

/** What the app's ON_DUE mutation gets. */
export const notice = v.object({
  ...domain.fields,
  /** Whole days until the date, in UTC. Below zero when it has passed. */
  daysLeft: v.union(v.null(), v.number()),
});

export default defineSchema({
  domains: defineTable({
    ...domain.fields,
    nextCheck: v.number(),
    /** The last warning that was given, so that each one is given once. */
    warned: v.union(v.null(), v.string()),
  })
    .index("name", ["owner", "name"])
    .index("expiresOn", ["owner", "expiresOn"])
    .index("nextCheck", ["nextCheck"]),
});
