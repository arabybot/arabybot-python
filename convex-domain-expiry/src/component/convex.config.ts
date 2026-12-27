import { defineComponent } from "convex/server";
import { v } from "convex/values";
import { notice } from "./schema.js";

export default defineComponent("domainExpiry", {
  env: {
    /** A mutation of your app, called once for every warning. */
    ON_DUE: v.optional(v.function({ fnType: "mutation", args: { notice }, returns: v.null() })),
    /** How many days before the date to call it, like "30,7,1". */
    WARN_DAYS: v.optional(v.string()),
  },
});
