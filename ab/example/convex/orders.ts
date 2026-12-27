import { messageValidator, onStatusArgs, WhatsApp } from "convex-whatsapp-messages";
import { v } from "convex/values";
import { components } from "./_generated/api.js";
import { internalMutation, mutation, query } from "./_generated/server.js";

const whatsapp = new WhatsApp(components.whatsapp);

// In your app, check here that the signed-in user may do this.
export const add = mutation({
  args: { customer: v.string(), phone: v.string() },
  returns: v.id("orders"),
  handler: (ctx, order) => ctx.db.insert("orders", { ...order, shipped: false }),
});

export const ship = mutation({
  args: { id: v.id("orders") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const order = await ctx.db.get("orders", id);
    if (!order) throw new Error("No such order");
    const message = await whatsapp.send(ctx, {
      to: order.phone,
      template: "order_shipped",
      language: "en",
      variables: [order.customer, id],
      reference: `shipped-${id}`,
    });
    await ctx.db.patch("orders", id, { shipped: true, message });
    return null;
  },
});

/** Subscribe to this one with `useQuery`: it changes by itself from "queued" to "delivered" and "read". */
export const message = query({
  args: { id: v.id("orders") },
  returns: v.union(v.null(), messageValidator),
  handler: async (ctx, { id }) => {
    const order = await ctx.db.get("orders", id);
    return order?.message ? await whatsapp.get(ctx, order.message) : null;
  },
});

/** Called by the component each time the status of a message changes. */
export const onStatus = internalMutation({
  args: onStatusArgs,
  returns: v.null(),
  handler: async (ctx, { message }) => {
    if (message.status !== "failed" || !message.reference?.startsWith("shipped-")) return null;
    const id = ctx.db.normalizeId("orders", message.reference.slice("shipped-".length));
    if (id) await ctx.db.patch("orders", id, { call: message.error?.text ?? "WhatsApp could not deliver the message." });
    return null;
  },
});

export const get = query({
  args: { id: v.id("orders") },
  returns: v.object({ shipped: v.boolean(), call: v.optional(v.string()) }),
  handler: async (ctx, { id }) => {
    const order = await ctx.db.get("orders", id);
    if (!order) throw new Error("No such order");
    return { shipped: order.shipped, call: order.call };
  },
});
