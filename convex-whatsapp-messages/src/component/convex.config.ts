import { defineComponent } from "convex/server";
import { v } from "convex/values";
import { message } from "./schema.js";

export default defineComponent("whatsapp", {
  env: {
    /** The send key of your ArabyBot account. It starts with abk_. */
    ARABYBOT_SEND_KEY: v.string(),
    /** A mutation of your app, called each time the status of a message changes. */
    ON_STATUS: v.optional(v.function({ fnType: "mutation", args: { message }, returns: v.null() })),
  },
});
