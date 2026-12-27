import { cronJobs } from "convex/server";
import { internal } from "./_generated/api.js";

const crons = cronJobs();

crons.interval("read the domains whose turn has come", { minutes: 30 }, internal.checks.start);

export default crons;
