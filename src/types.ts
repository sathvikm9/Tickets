export type MonitorConfig = {
  id: string;
  displayName: string;
  baseUrl: string;
  venueCode: string;
  targetShowTime: string;
  enabled: boolean;
};

export type ClassBreakdown = {
  available: number;
  sold: number;
};

export type SoldCountBreakdown = {
  total: ClassBreakdown;
  goldClass: ClassBreakdown;
  silverClass: ClassBreakdown;
};

export type ScrapeSuccess = {
  ok: true;
  monitorId: string;
  theatreName: string;
  movieName: string;
  showTime: string;
  showDate: string;
  sourceUrl: string;
  scrapedAtIso: string;
  soldCount: number;
  breakdown: SoldCountBreakdown;
};

export type ScrapeFailure = {
  ok: false;
  monitorId: string;
  theatreName: string;
  movieName: string;
  showTime: string;
  showDate: string;
  sourceUrl: string;
  scrapedAtIso: string;
  error: string;
};

export type ScrapeResult = ScrapeSuccess | ScrapeFailure;

export type EmailAttempt = {
  attempted: boolean;
  success: boolean;
  error?: string;
};

export type RunRecord = {
  id: string;
  mode: "scheduled" | "manual-scrape" | "manual-email" | "manual-date-email" | "manual-date-refresh";
  createdAtIso: string;
  result: RunResult;
  email: EmailAttempt;
};

export type DateShowSummary = {
  movieName: string;
  showTime: string;
  ok: boolean;
  soldCount: number;
  availableSeats: number;
  breakdown: SoldCountBreakdown;
  error?: string;
};

export type DateSummarySuccess = {
  kind: "date-summary";
  ok: true;
  theatreName: string;
  showDate: string;
  sourceUrl: string;
  scrapedAtIso: string;
  totalTicketsBooked: number;
  totalAvailableSeats: number;
  showCount: number;
  shows: DateShowSummary[];
};

export type DateSummaryFailure = {
  kind: "date-summary";
  ok: false;
  theatreName: string;
  showDate: string;
  sourceUrl: string;
  scrapedAtIso: string;
  error: string;
};

export type DateSummaryResult = DateSummarySuccess | DateSummaryFailure;
export type RunResult = ScrapeResult | DateSummaryResult;
