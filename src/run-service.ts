import { randomUUID } from "node:crypto";
import { monitors } from "./config.js";
import { formatIndiaDateCodeLabel } from "./date.js";
import { scrapeSaiChitraDistrict } from "./district-scraper.js";
import { sendDateSummaryEmail, sendResultEmail } from "./email.js";
import { scrapeDateSummary, scrapeMonitor } from "./scraper.js";
import { writeRun, readRuns } from "./store.js";
import {
  DateShowSummary,
  DateSummaryResult,
  DateSummarySuccess,
  DistrictTrackingResult,
  EmailAttempt,
  RunRecord,
  TheatreDateSummary
} from "./types.js";

const BMS_GOLD_PRICE = 150;
const BMS_SILVER_PRICE = 100;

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

function getEnabledMonitors() {
  const enabledMonitors = monitors.filter((entry) => entry.enabled);
  if (enabledMonitors.length === 0) {
    throw new Error("No enabled monitors are configured");
  }

  return enabledMonitors;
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
  const matchingRecord = runs.find(
    (run) => "kind" in run.result && run.result.kind === "date-summary" && run.result.sourceUrl.endsWith(dateCode)
  );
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
  const result = await scrapeAllTheatresDateSummary(dateCode);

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

function getBmsShowGross(show: DateShowSummary): number {
  return show.breakdown.goldClass.sold * BMS_GOLD_PRICE + show.breakdown.silverClass.sold * BMS_SILVER_PRICE;
}

function normalizeBmsTheatreSummary(result: DateSummaryResult): TheatreDateSummary {
  if (!result.ok) {
    return {
      theatreName: result.theatreName,
      platform: "bookmyshow",
      sourceUrl: result.sourceUrl,
      ok: false,
      totalTicketsBooked: 0,
      totalAvailableSeats: 0,
      gross: 0,
      showCount: 0,
      shows: [],
      error: result.error
    };
  }

  const shows = result.shows.map((show) => {
    const gross = show.ok ? getBmsShowGross(show) : 0;
    return {
      ...show,
      theatreName: result.theatreName,
      platform: "bookmyshow" as const,
      sourceUrl: result.sourceUrl,
      gross,
      classBreakdown: [
        {
          label: "Gold",
          sold: show.breakdown.goldClass.sold,
          available: show.breakdown.goldClass.available,
          total: show.breakdown.goldClass.sold + show.breakdown.goldClass.available,
          price: BMS_GOLD_PRICE,
          gross: show.breakdown.goldClass.sold * BMS_GOLD_PRICE
        },
        {
          label: "Silver",
          sold: show.breakdown.silverClass.sold,
          available: show.breakdown.silverClass.available,
          total: show.breakdown.silverClass.sold + show.breakdown.silverClass.available,
          price: BMS_SILVER_PRICE,
          gross: show.breakdown.silverClass.sold * BMS_SILVER_PRICE
        }
      ]
    };
  });

  return {
    theatreName: result.theatreName,
    platform: "bookmyshow",
    sourceUrl: result.sourceUrl,
    ok: true,
    totalTicketsBooked: result.totalTicketsBooked,
    totalAvailableSeats: result.totalAvailableSeats,
    gross: shows.reduce((sum, show) => sum + (show.gross ?? 0), 0),
    showCount: result.showCount,
    shows
  };
}

function normalizeDistrictTheatreSummary(result: DistrictTrackingResult): TheatreDateSummary {
  if (!result.ok) {
    return {
      theatreName: result.theatreName,
      platform: "district",
      sourceUrl: result.sourceUrl,
      ok: false,
      totalTicketsBooked: 0,
      totalAvailableSeats: 0,
      gross: 0,
      showCount: 0,
      shows: [],
      error: result.error
    };
  }

  const shows = result.shows.map((show) => {
    const sortedClasses = [...show.classes].sort((left, right) => (right.price ?? 0) - (left.price ?? 0));
    const primaryClass = sortedClasses[0];
    const secondaryClass = sortedClasses[1];
    const gross = show.classes.reduce((sum, entry) => sum + entry.sold * entry.price, 0);

    return {
      theatreName: result.theatreName,
      platform: "district" as const,
      movieName: show.movieName,
      showTime: show.showTime,
      ok: true,
      soldCount: show.soldCount,
      availableSeats: show.availableSeats,
      gross,
      sourceUrl: result.sourceUrl,
      breakdown: {
        total: {
          sold: show.soldCount,
          available: show.availableSeats
        },
        goldClass: {
          sold: primaryClass?.sold ?? 0,
          available: primaryClass?.available ?? 0
        },
        silverClass: {
          sold: secondaryClass?.sold ?? 0,
          available: secondaryClass?.available ?? 0
        }
      },
      classBreakdown: show.classes.map((entry) => ({
        label: entry.label,
        sold: entry.sold,
        available: entry.available,
        total: entry.total,
        price: entry.price,
        gross: entry.sold * entry.price
      }))
    };
  });

  return {
    theatreName: result.theatreName,
    platform: "district",
    sourceUrl: result.sourceUrl,
    ok: true,
    totalTicketsBooked: result.totalTicketsBooked,
    totalAvailableSeats: result.totalAvailableSeats,
    gross: shows.reduce((sum, show) => sum + (show.gross ?? 0), 0),
    showCount: result.showCount,
    shows
  };
}

async function scrapeAllTheatresDateSummary(dateCode: string): Promise<DateSummarySuccess> {
  const bmsTheatreSummaries: TheatreDateSummary[] = [];

  for (const monitor of getEnabledMonitors()) {
    const result = await scrapeDateSummary(monitor, dateCode);
    bmsTheatreSummaries.push(normalizeBmsTheatreSummary(result));
  }

  const districtSummary = normalizeDistrictTheatreSummary(await scrapeSaiChitraDistrict(dateCode));
  const theatreSummaries = [...bmsTheatreSummaries, districtSummary];
  const allShows = theatreSummaries.flatMap((summary) => summary.shows);

  return {
    kind: "date-summary",
    ok: true,
    theatreName: "All theatres",
    showDate: formatIndiaDateCodeLabel(dateCode),
    sourceUrl: `all-theatres/${dateCode}`,
    scrapedAtIso: new Date().toISOString(),
    totalTicketsBooked: theatreSummaries.reduce((sum, summary) => sum + summary.totalTicketsBooked, 0),
    totalAvailableSeats: theatreSummaries.reduce((sum, summary) => sum + summary.totalAvailableSeats, 0),
    gross: theatreSummaries.reduce((sum, summary) => sum + (summary.gross ?? 0), 0),
    showCount: theatreSummaries.reduce((sum, summary) => sum + summary.showCount, 0),
    theatreSummaries,
    shows: allShows
  };
}
