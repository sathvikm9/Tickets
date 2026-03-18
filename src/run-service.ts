import { randomUUID } from "node:crypto";
import { monitors } from "./config.js";
import { sendDateSummaryEmail, sendResultEmail } from "./email.js";
import { scrapeDateSummary, scrapeMonitor } from "./scraper.js";
import { writeRun, readRuns } from "./store.js";
import { DateSummaryResult, EmailAttempt, RunRecord } from "./types.js";

function getPrimaryMonitor() {
  const monitor = monitors.find((entry) => entry.enabled);
  if (!monitor) {
    throw new Error("No enabled monitor is configured");
  }

  return monitor;
}

export async function getRunHistory(): Promise<RunRecord[]> {
  return readRuns();
}

export async function executeRun(mode: RunRecord["mode"], sendEmail: boolean): Promise<RunRecord> {
  const monitor = getPrimaryMonitor();
  const result = await scrapeMonitor(monitor);

  let email: EmailAttempt = {
    attempted: sendEmail,
    success: false
  };

  if (sendEmail) {
    try {
      await sendResultEmail(result);
      email = {
        attempted: true,
        success: true
      };
    } catch (error) {
      email = {
        attempted: true,
        success: false,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  const record: RunRecord = {
    id: randomUUID(),
    mode,
    createdAtIso: new Date().toISOString(),
    result,
    email
  };

  await writeRun(record);
  return record;
}

export async function executeDateSummaryRun(dateCode: string): Promise<RunRecord> {
  return executeStoredDateSummaryRun("manual-date-email", dateCode, true);
}

export async function refreshDateSummary(dateCode: string): Promise<DateSummaryResult> {
  const record = await executeStoredDateSummaryRun("manual-date-refresh", dateCode, false);
  return record.result as DateSummaryResult;
}

export async function getCachedDateSummary(dateCode: string): Promise<DateSummaryResult | null> {
  const runs = await readRuns();
  const matchingRecord = runs.find((run) => "kind" in run.result && run.result.kind === "date-summary" && run.result.sourceUrl.endsWith(`/${dateCode}`));
  return (matchingRecord?.result as DateSummaryResult | undefined) ?? null;
}

export async function getDateSummary(dateCode: string): Promise<DateSummaryResult> {
  const cached = await getCachedDateSummary(dateCode);
  if (!cached) {
    throw new Error("No cached data exists for this date yet. Use Refresh From BookMyShow once.");
  }

  return cached;
}

async function executeStoredDateSummaryRun(
  mode: Extract<RunRecord["mode"], "manual-date-email" | "manual-date-refresh">,
  dateCode: string,
  sendEmail: boolean
): Promise<RunRecord> {
  const monitor = getPrimaryMonitor();
  const result = await scrapeDateSummary(monitor, dateCode);

  let email: EmailAttempt = {
    attempted: sendEmail,
    success: false
  };

  if (sendEmail) {
    try {
      await sendDateSummaryEmail(result);
      email = {
        attempted: true,
        success: true
      };
    } catch (error) {
      email = {
        attempted: true,
        success: false,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  const record: RunRecord = {
    id: randomUUID(),
    mode,
    createdAtIso: new Date().toISOString(),
    result,
    email
  };

  await writeRun(record);
  return record;
}
