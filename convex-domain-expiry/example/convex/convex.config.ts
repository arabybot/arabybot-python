import domainExpiry from "convex-domain-expiry/convex.config.js";
import { defineApp } from "convex/server";
import { internal } from "./_generated/api.js";

const app = defineApp();
app.use(domainExpiry, { env: { ON_DUE: internal.domains.onDue, WARN_DAYS: "30,7,1" } });

export default app;
