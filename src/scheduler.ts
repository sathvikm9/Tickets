import cron from "node-cron";
import { DAILY_CRON, INDIA_TIME_ZONE } from "./config.js";
import { executeRun } from "./run-service.js";

export function startScheduler(): void {
  cron.schedule(
    DAILY_CRON,
    async () => {
      try {
        await executeRun("scheduled", true);
      } catch (error) {
        console.error("Scheduled run failed:", error);
      }
    },
    {
      timezone: INDIA_TIME_ZONE
    }
  );
}
