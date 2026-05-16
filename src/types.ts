export type MonitorConfig = {
  id: string;
  displayName: string;
  baseUrl: string;
  venueCode: string;
  targetShowTime: string;
  enabled: boolean;
};

export type TrackingPlatform = "bookmyshow" | "district";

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
  theatreName?: string;
  platform?: TrackingPlatform;
  movieName: string;
  showTime: string;
  ok: boolean;
  soldCount: number;
  availableSeats: number;
  breakdown: SoldCountBreakdown;
  gross?: number;
  sourceUrl?: string;
  classBreakdown?: Array<{
    label: string;
    sold: number;
    available: number;
    total: number;
    price?: number;
    gross?: number;
  }>;
  error?: string;
};

export type TheatreDateSummary = {
  theatreName: string;
  platform: TrackingPlatform;
  sourceUrl: string;
  ok: boolean;
  totalTicketsBooked: number;
  totalAvailableSeats: number;
  gross?: number;
  showCount: number;
  shows: DateShowSummary[];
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
  gross?: number;
  showCount: number;
  theatreSummaries?: TheatreDateSummary[];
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

export type DistrictClassBreakdown = {
  label: string;
  price: number;
  total: number;
  available: number;
  sold: number;
};

export type DistrictShowSummary = {
  movieName: string;
  language: string;
  format: string;
  showTime: string;
  audi: string;
  totalSeats: number;
  availableSeats: number;
  soldCount: number;
  gross?: number;
  classes: DistrictClassBreakdown[];
};

export type DistrictTrackingSuccess = {
  kind: "district-tracking";
  ok: true;
  theatreName: string;
  platform: "district";
  showDate: string;
  sourceUrl: string;
  scrapedAtIso: string;
  totalTicketsBooked: number;
  totalAvailableSeats: number;
  showCount: number;
  shows: DistrictShowSummary[];
};

export type DistrictTrackingFailure = {
  kind: "district-tracking";
  ok: false;
  theatreName: string;
  platform: "district";
  showDate: string;
  sourceUrl: string;
  scrapedAtIso: string;
  error: string;
};

export type DistrictTrackingResult = DistrictTrackingSuccess | DistrictTrackingFailure;
