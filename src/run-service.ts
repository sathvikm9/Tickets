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
  const monitor = getPrimaryMonitor();
  const result = await scrapeDateSummary(monitor, dateCode);

  let email: EmailAttempt = {
    attempted: true,
    success: false
  };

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

  const record: RunRecord = {
    id: randomUUID(),
    mode: "manual-date-email",
    createdAtIso: new Date().toISOString(),
    result,
    email
  };

  await writeRun(record);
  return record;
}

export async function getDateSummary(dateCode: string): Promise<DateSummaryResult> {
  const monitor = getPrimaryMonitor();
  return scrapeDateSummary(monitor, dateCode);
}
