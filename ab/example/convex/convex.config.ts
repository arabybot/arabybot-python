import whatsapp from "convex-whatsapp-messages/convex.config.js";
import { defineApp } from "convex/server";
import { v } from "convex/values";
import { internal } from "./_generated/api.js";

const app = defineApp({ env: { ARABYBOT_SEND_KEY: v.string() } });
app.use(whatsapp, { env: { ARABYBOT_SEND_KEY: app.env.ARABYBOT_SEND_KEY, ON_STATUS: internal.orders.onStatus } });

export default app;
