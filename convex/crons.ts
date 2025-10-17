import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
    "cleanup expired supabase projects",
    { hours: 4 },
    internal.platformSupabase.cleanupExpiredProjects,
);

export default crons;
