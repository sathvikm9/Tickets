import { chromium, type Browser, type Page } from "playwright";
import {
  getIndiaDateCode,
  getIndiaDateLabel,
  getNextIndiaDateCode,
  formatIndiaDateCodeLabel,
  buildShowUrl
} from "./date.js";
import { DateSummaryFailure, DateSummaryResult, DateSummarySuccess, MonitorConfig, ScrapeFailure, ScrapeResult, ScrapeSuccess } from "./types.js";

type KonvaShape = { className?: string; attrs?: Record<string, unknown> };
type SeatRow = { y: number; sold: number; available: number; total: number };

const BLOCK_PATTERNS = [
  "attention required",
  "sorry, you have been blocked",
  "unable to access"
];

function createFailure(
  monitor: MonitorConfig,
  sourceUrl: string,
  movieName: string,
  error: string,
  scrapedAt: Date
): ScrapeFailure {
  return {
    ok: false,
    monitorId: monitor.id,
    theatreName: monitor.displayName,
    movieName,
    showTime: monitor.targetShowTime,
    showDate: getIndiaDateLabel(scrapedAt),
    sourceUrl,
    scrapedAtIso: scrapedAt.toISOString(),
    error
  };
}

async function ensurePageHealthy(page: Page): Promise<void> {
  const title = (await page.title()).toLowerCase();
  const body = (await page.locator("body").innerText()).toLowerCase();

  for (const pattern of BLOCK_PATTERNS) {
    if (title.includes(pattern) || body.includes(pattern)) {
      throw new Error(`BookMyShow blocked the request: matched "${pattern}"`);
    }
  }
}

async function applyStealthProfile(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.setExtraHTTPHeaders({
    "accept-language": "en-IN,en;q=0.9"
  });

  await page.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", {
      get: () => undefined
    });

    Object.defineProperty(navigator, "languages", {
      get: () => ["en-IN", "en"]
    });

    Object.defineProperty(navigator, "platform", {
      get: () => "MacIntel"
    });
  });
}

function getSeatRows(shapes: KonvaShape[]): SeatRow[] {
  const seatRects = shapes
    .filter((shape) => shape.className === "Rect")
    .map((shape) => shape.attrs ?? {})
    .filter((attrs) => attrs.width === 22 && attrs.height === 22)
    .map((attrs) => ({
      y: Number(attrs.y),
      fill: attrs.fill,
      stroke: attrs.stroke
    }));

  return [...new Set(seatRects.map((rect) => rect.y))]
    .sort((left, right) => left - right)
    .map((y) => {
      const row = seatRects.filter((rect) => rect.y === y);
      return {
        y,
        sold: row.filter((rect) => rect.fill === "#E5E5E5" && rect.stroke === "#E5E5E5").length,
        available: row.filter((rect) => rect.fill === "#FFFFFF" && rect.stroke === "#1FAD3E").length,
        total: row.length
      };
    });
}

export function countSeatsFromKonvaShapes(shapes: KonvaShape[]): {
  total: { sold: number; available: number };
  goldClass: { sold: number; available: number };
  silverClass: { sold: number; available: number };
} {
  const rows = getSeatRows(shapes);
  const goldRows = rows.filter((row) => row.y < 555);
  const silverRows = rows.filter((row) => row.y > 555);

  const goldClass = goldRows.reduce(
    (acc, row) => ({
      sold: acc.sold + row.sold,
      available: acc.available + row.available
    }),
    { sold: 0, available: 0 }
  );

  const silverClass = silverRows.reduce(
    (acc, row, index) => {
      if (index === 1) {
        return {
          sold: acc.sold + Math.max(0, row.sold - 1),
          available: acc.available + row.available
        };
      }

      if (index === 2) {
        return acc;
      }

      return {
        sold: acc.sold + row.sold,
        available: acc.available + row.available
      };
    },
    { sold: 0, available: 0 }
  );

  return {
    total: {
      sold: goldClass.sold + silverClass.sold,
      available: goldClass.available + silverClass.available
    },
    goldClass,
    silverClass
  };
}

async function openSeatLayout(page: Page, showTime: string): Promise<void> {
  const showTimeLocator = page.getByText(showTime, { exact: true }).first();
  await showTimeLocator.waitFor({ state: "visible", timeout: 45_000 });
  await showTimeLocator.click();

  await page.waitForLoadState("domcontentloaded");
  await page.waitForURL(/\/seat-layout\//, { timeout: 45_000 }).catch(() => undefined);

  const selectSeatsButton = page.getByRole("button", { name: "Select Seats" });
  const hasSeatPicker = await selectSeatsButton.isVisible({ timeout: 10_000 }).catch(() => false);
  if (hasSeatPicker) {
    await selectSeatsButton.click();
  }

  await page.waitForFunction(() => {
    const konva = (window as Window & { Konva?: { shapes?: Record<string, unknown> } }).Konva;
    return Boolean(konva?.shapes && Object.keys(konva.shapes).length > 0);
  }, { timeout: 45_000 });
}

async function scrapeShowForDate(
  browser: Browser,
  monitor: MonitorConfig,
  dateCode: string,
  movieName: string,
  showTime: string
): Promise<ScrapeResult> {
  const page = await browser.newPage();
  const now = new Date();
  const sourceUrl = buildShowUrl(monitor.baseUrl, dateCode);

  try {
    await applyStealthProfile(page);
    await page.goto(sourceUrl, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await ensurePageHealthy(page);

    const hasShow = await page.getByText(showTime, { exact: true }).count();
    if (hasShow === 0) {
      throw new Error(`Show time ${showTime} was not found on the page`);
    }

    await openSeatLayout(page, showTime);
    await ensurePageHealthy(page);

    const pageMovieName = ((await page.locator("h1").innerText()).split(" - ")[0] ?? movieName).trim();
    const shapeDump = await page.evaluate(() => {
      const konva = (window as Window & { Konva?: { shapes?: Record<string, unknown> } }).Konva;
      if (!konva?.shapes) {
        return [];
      }

      return Object.values(konva.shapes).map((shape) => {
        const node = shape as { className?: string; attrs?: Record<string, unknown> };
        return {
          className: node.className,
          attrs: node.attrs ?? {}
        };
      });
    });

    const counts = countSeatsFromKonvaShapes(shapeDump);
    if (counts.total.sold + counts.total.available === 0) {
      throw new Error("Seat layout loaded, but no countable seats were found");
    }

    return {
      ok: true,
      monitorId: monitor.id,
      theatreName: monitor.displayName,
      movieName: pageMovieName,
      showTime,
      showDate: formatIndiaDateCodeLabel(dateCode),
      sourceUrl,
      scrapedAtIso: now.toISOString(),
      soldCount: counts.total.sold,
      breakdown: counts
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return createFailure(monitor, sourceUrl, movieName, message, now);
  } finally {
    await page.close();
  }
}

async function extractShowListings(page: Page): Promise<Array<{ movieName: string; showTimes: string[] }>> {
  const movieNames = (await page.locator('a[href*="/movies/madanapalle/"]').allInnerTexts()).map((value) => value.trim());
  const bodyText = await page.locator("body").innerText();

  return movieNames
    .map((movieName) => {
      const startIndex = bodyText.indexOf(movieName);
      if (startIndex < 0) {
        return { movieName, showTimes: [] };
      }

      const snippet = bodyText.slice(startIndex, startIndex + 220);
      const showTimes = [...snippet.matchAll(/\b\d{2}:\d{2}\s(?:AM|PM)\b/g)].map((match) => match[0]);
      return {
        movieName,
        showTimes: [...new Set(showTimes)]
      };
    })
    .filter((entry) => entry.showTimes.length > 0);
}

async function navigateToWorkingShow(page: Page, monitor: MonitorConfig, now: Date): Promise<{ sourceUrl: string; showDate: string }> {
  const candidateDateCodes = [getIndiaDateCode(now), getNextIndiaDateCode(now)];

  for (const dateCode of candidateDateCodes) {
    const sourceUrl = buildShowUrl(monitor.baseUrl, dateCode);
    await page.goto(sourceUrl, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await ensurePageHealthy(page);

    const hasShow = await page.getByText(monitor.targetShowTime, { exact: true }).count();
    if (hasShow > 0) {
      return {
        sourceUrl,
        showDate: formatIndiaDateCodeLabel(dateCode)
      };
    }
  }

  throw new Error(`Show time ${monitor.targetShowTime} was not found on today or next India date`);
}

async function scrapeOnce(browser: Browser, monitor: MonitorConfig): Promise<ScrapeResult> {
  const page = await browser.newPage();
  const now = new Date();
  let sourceUrl = buildShowUrl(monitor.baseUrl, getIndiaDateCode(now));
  let showDate = getIndiaDateLabel(now);
  let movieName = "Unknown Movie";

  try {
    await applyStealthProfile(page);
    const resolved = await navigateToWorkingShow(page, monitor, now);
    sourceUrl = resolved.sourceUrl;
    showDate = resolved.showDate;

    await openSeatLayout(page, monitor.targetShowTime);
    await ensurePageHealthy(page);

    movieName = ((await page.locator("h1").innerText()).split(" - ")[0] ?? "Unknown Movie").trim();

    const shapeDump = await page.evaluate(() => {
      const konva = (window as Window & { Konva?: { shapes?: Record<string, unknown> } }).Konva;
      if (!konva?.shapes) {
        return [];
      }

      return Object.values(konva.shapes).map((shape) => {
        const node = shape as { className?: string; attrs?: Record<string, unknown> };
        return {
          className: node.className,
          attrs: node.attrs ?? {}
        };
      });
    });

    const counts = countSeatsFromKonvaShapes(shapeDump);
    if (counts.total.sold + counts.total.available === 0) {
      throw new Error("Seat layout loaded, but no countable seats were found");
    }

    const result: ScrapeSuccess = {
      ok: true,
      monitorId: monitor.id,
      theatreName: monitor.displayName,
      movieName,
      showTime: monitor.targetShowTime,
      showDate,
      sourceUrl,
      scrapedAtIso: now.toISOString(),
      soldCount: counts.total.sold,
      breakdown: counts
    };

    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return createFailure(monitor, sourceUrl, movieName, message, now);
  } finally {
    await page.close();
  }
}

export async function scrapeMonitor(monitor: MonitorConfig): Promise<ScrapeResult> {
  let browser: Browser | undefined;
  let lastError: string | undefined;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      browser = await chromium.launch({
        headless: false,
        args: ["--disable-blink-features=AutomationControlled"]
      });
      return await scrapeOnce(browser, monitor);
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    } finally {
      if (browser) {
        await browser.close();
        browser = undefined;
      }
    }
  }

  const now = new Date();
  const sourceUrl = buildShowUrl(monitor.baseUrl, getIndiaDateCode(now));
  return createFailure(monitor, sourceUrl, "Unknown Movie", lastError ?? "Unknown browser failure", now);
}

export async function scrapeDateSummary(monitor: MonitorConfig, dateCode: string): Promise<DateSummaryResult> {
  let browser: Browser | undefined;
  const sourceUrl = buildShowUrl(monitor.baseUrl, dateCode);
  const scrapedAt = new Date();

  try {
    browser = await chromium.launch({
      headless: false,
      args: ["--disable-blink-features=AutomationControlled"]
    });

    const page = await browser.newPage();
    await applyStealthProfile(page);
    await page.goto(sourceUrl, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await ensurePageHealthy(page);

    const listings = await extractShowListings(page);
    await page.close();

    if (listings.length === 0) {
      throw new Error("No show listings were found for the requested date");
    }

    const shows = [];
    for (const listing of listings) {
      for (const showTime of listing.showTimes) {
        const result = await scrapeShowForDate(browser, monitor, dateCode, listing.movieName, showTime);
        if (result.ok) {
          shows.push({
            movieName: result.movieName,
            showTime: result.showTime,
            ok: true,
            soldCount: result.soldCount,
            availableSeats: result.breakdown.total.available,
            breakdown: result.breakdown
          });
          continue;
        }

        shows.push({
          movieName: listing.movieName,
          showTime,
          ok: false,
          soldCount: 0,
          availableSeats: 0,
          breakdown: {
            total: { sold: 0, available: 0 },
            goldClass: { sold: 0, available: 0 },
            silverClass: { sold: 0, available: 0 }
          },
          error: result.error
        });
      }
    }

    const totalTicketsBooked = shows.reduce((sum, show) => sum + (show.ok ? show.soldCount : 0), 0);
    const totalAvailableSeats = shows.reduce((sum, show) => sum + (show.ok ? show.availableSeats : 0), 0);

    const summary: DateSummarySuccess = {
      kind: "date-summary",
      ok: true,
      theatreName: monitor.displayName,
      showDate: formatIndiaDateCodeLabel(dateCode),
      sourceUrl,
      scrapedAtIso: scrapedAt.toISOString(),
      totalTicketsBooked,
      totalAvailableSeats,
      showCount: shows.length,
      shows
    };

    return summary;
  } catch (error) {
    const failure: DateSummaryFailure = {
      kind: "date-summary",
      ok: false,
      theatreName: monitor.displayName,
      showDate: formatIndiaDateCodeLabel(dateCode),
      sourceUrl,
      scrapedAtIso: scrapedAt.toISOString(),
      error: error instanceof Error ? error.message : String(error)
    };

    return failure;
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}
