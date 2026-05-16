import { formatInTimeZone } from "date-fns-tz";
import { randomUUID } from "node:crypto";
import { INDIA_TIME_ZONE } from "./config.js";
import { formatIndiaDateCodeLabel } from "./date.js";
import { DistrictClassBreakdown, DistrictShowSummary, DistrictTrackingFailure, DistrictTrackingResult } from "./types.js";

const SAI_CHITRA_SOURCE_URL =
  "https://www.district.in/movies/sai-chitra-theatre-a-c-4k-laser-dolby-surround-7-madanapalle-in-madanapalle-CD4903";
const SAI_CHITRA_THEATRE_NAME = "Sai Chitra Theatre A/C 4K Laser Dolby Surround 7, Madanapalle";
const SAI_CHITRA_CINEMA_ID = "4903";
const DISTRICT_CINEMA_API_URL = "https://www.district.in/gw/consumer/movies/v3/cinema";
const DISTRICT_SELECT_SEAT_API_URL = "https://www.district.in/gw/consumer/movies/v1/select-seat";
const DISTRICT_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

type DistrictArea = {
  label?: string;
  price?: number;
  sTotal?: number;
  sAvail?: number;
};

type DistrictSession = {
  sid?: string;
  pid?: number;
  cid?: number;
  mid?: string;
  fid?: string;
  showTime?: string;
  total?: number;
  avail?: number;
  gross?: number;
  areas?: DistrictArea[];
  audi?: string;
  lang?: string;
  scrnFmt?: string;
};

type DistrictMovieMeta = {
  id?: string;
  name?: string;
  label?: string;
  contentId?: number | string;
  lang?: string;
};

type DistrictCinemaApiResponse = {
  meta?: {
    movies?: DistrictMovieMeta[];
  };
  pageData?: {
    sessions?: DistrictSession[];
  };
};

type DistrictSeat = {
  SeatStatus?: string;
};

type DistrictSeatRow = {
  objSeat?: DistrictSeat[];
};

type DistrictSeatArea = {
  AreaDesc?: string;
  objRow?: DistrictSeatRow[];
};

type DistrictSeatLayoutResponse = {
  seatLayout?: {
    colAreas?: {
      objArea?: DistrictSeatArea[];
    };
  };
};

type DistrictSessionGroup = {
  entityName?: string;
  data?: {
    label?: string;
    lang?: string;
  };
  sessions?: DistrictSession[];
};

function dateCodeToIsoDate(dateCode: string): string {
  return `${dateCode.slice(0, 4)}-${dateCode.slice(4, 6)}-${dateCode.slice(6, 8)}`;
}

function parseDistrictShowTime(value: string): Date | null {
  const normalized = value.includes("T") ? `${value.length === 16 ? `${value}:00` : value}Z` : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatShowTime(value: string): string {
  const date = parseDistrictShowTime(value);
  return date ? formatInTimeZone(date, INDIA_TIME_ZONE, "hh:mm a") : value;
}

function formatShowDate(value: string): string | null {
  const date = parseDistrictShowTime(value);
  return date ? formatInTimeZone(date, INDIA_TIME_ZONE, "yyyy-MM-dd") : null;
}

function showTimeMinutes(showTime: string): number {
  const match = showTime.match(/^(\d{2}):(\d{2})\s(AM|PM)$/);
  if (!match) {
    return Number.MAX_SAFE_INTEGER;
  }

  let hour = Number(match[1]);
  const minute = Number(match[2]);
  if (match[3] === "AM" && hour === 12) {
    hour = 0;
  }

  if (match[3] === "PM" && hour !== 12) {
    hour += 12;
  }

  return hour * 60 + minute;
}

function createFailure(dateCode: string, error: string): DistrictTrackingFailure {
  return {
    kind: "district-tracking",
    ok: false,
    theatreName: SAI_CHITRA_THEATRE_NAME,
    platform: "district",
    showDate: formatIndiaDateCodeLabel(dateCode),
    sourceUrl: SAI_CHITRA_SOURCE_URL,
    scrapedAtIso: new Date().toISOString(),
    error
  };
}

function getNextData(html: string): unknown {
  const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!match?.[1]) {
    throw new Error("District page did not include __NEXT_DATA__");
  }

  return JSON.parse(match[1]) as unknown;
}

function getNestedObject(value: unknown, path: Array<string | number>): unknown {
  return path.reduce<unknown>((current, key) => {
    if (current === null || typeof current !== "object") {
      return undefined;
    }

    return (current as Record<string, unknown>)[key];
  }, value);
}

function createDistrictHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
  return {
    accept: "application/json, text/plain, */*",
    "accept-language": "en-IN,en;q=0.9",
    "user-agent": DISTRICT_USER_AGENT,
    "x-app-type": "ed_web",
    "x-guest-token": `${Date.now()}_${Math.floor(Math.random() * 1_000_000_000_000_000_000)}_ticketwatcher`,
    "x-request-id": randomUUID(),
    api_source: "district",
    ...extraHeaders
  };
}

function getMovieMetaForSession(session: DistrictSession, movies: DistrictMovieMeta[]): DistrictMovieMeta | undefined {
  return movies.find((movie) => movie.id === session.mid) ?? movies[0];
}

function getSessionGroups(nextData: unknown): DistrictSessionGroup[] {
  const paths = [
    ["props", "pageProps", "data", "serverState", SAI_CHITRA_CINEMA_ID, "arrangedSessions"],
    ["props", "pageProps", "initialState", "movies", "cinemaSessions", SAI_CHITRA_CINEMA_ID, "arrangedSessions"]
  ];

  for (const path of paths) {
    const value = getNestedObject(nextData, path);
    if (Array.isArray(value)) {
      return value as DistrictSessionGroup[];
    }
  }

  return [];
}

function getFallbackSessions(nextData: unknown): DistrictSession[] {
  const paths = [
    ["props", "pageProps", "data", "serverState", SAI_CHITRA_CINEMA_ID, "pageData", "sessions"],
    ["props", "pageProps", "initialState", "movies", "cinemaSessions", SAI_CHITRA_CINEMA_ID, "pageData", "sessions"]
  ];

  for (const path of paths) {
    const value = getNestedObject(nextData, path);
    if (Array.isArray(value)) {
      return value as DistrictSession[];
    }
  }

  return [];
}

function normalizeClass(area: DistrictArea): DistrictClassBreakdown {
  const total = Number(area.sTotal ?? 0);
  const available = Number(area.sAvail ?? 0);

  return {
    label: String(area.label ?? "Unknown Class"),
    price: Number(area.price ?? 0),
    total,
    available,
    sold: Math.max(0, total - available)
  };
}

function normalizeSession(session: DistrictSession, movieName: string, dateIso: string): DistrictShowSummary | null {
  const rawShowTime = String(session.showTime ?? "");
  if (formatShowDate(rawShowTime) !== dateIso) {
    return null;
  }

  const totalSeats = Number(session.total ?? 0);
  const availableSeats = Number(session.avail ?? 0);

  return {
    movieName,
    language: String(session.lang ?? ""),
    format: String(session.scrnFmt ?? ""),
    showTime: formatShowTime(rawShowTime),
    audi: String(session.audi ?? ""),
    totalSeats,
    availableSeats,
    soldCount: Math.max(0, totalSeats - availableSeats),
    gross: typeof session.gross === "number" ? session.gross : undefined,
    classes: (session.areas ?? []).map(normalizeClass)
  };
}

function normalizeSessionFromCinemaApi(
  session: DistrictSession,
  movie: DistrictMovieMeta | undefined,
  dateIso: string
): DistrictShowSummary | null {
  return normalizeSession(session, String(movie?.name ?? movie?.label ?? "Unknown Movie"), dateIso);
}

function getSelectableSeats(area: DistrictSeatArea): DistrictSeat[] {
  return (area.objRow ?? []).flatMap((row) => row.objSeat ?? []).filter((seat) => String(seat.SeatStatus ?? "") !== "-1");
}

function normalizeSeatArea(area: DistrictSeatArea): DistrictClassBreakdown {
  const seats = getSelectableSeats(area);
  const available = seats.filter((seat) => String(seat.SeatStatus ?? "") === "0").length;
  const total = seats.length;

  return {
    label: String(area.AreaDesc ?? "Unknown Class"),
    price: 0,
    total,
    available,
    sold: Math.max(0, total - available)
  };
}

function mergeSeatLayoutIntoShow(show: DistrictShowSummary, seatLayout: DistrictSeatLayoutResponse): DistrictShowSummary {
  const classes = (seatLayout.seatLayout?.colAreas?.objArea ?? []).map(normalizeSeatArea);

  if (classes.length === 0) {
    return show;
  }

  const priceByClass = new Map(show.classes.map((entry) => [entry.label, entry.price]));
  const classesWithPrices = classes.map((entry) => ({
    ...entry,
    price: priceByClass.get(entry.label) ?? entry.price
  }));

  return {
    ...show,
    totalSeats: classesWithPrices.reduce((sum, entry) => sum + entry.total, 0),
    availableSeats: classesWithPrices.reduce((sum, entry) => sum + entry.available, 0),
    soldCount: classesWithPrices.reduce((sum, entry) => sum + entry.sold, 0),
    classes: classesWithPrices
  };
}

async function fetchDistrictCinemaData(dateCode: string): Promise<DistrictCinemaApiResponse> {
  const dateIso = dateCodeToIsoDate(dateCode);
  const url = new URL(DISTRICT_CINEMA_API_URL);
  url.search = new URLSearchParams({
    meta: "1",
    reqData: "1",
    version: "3",
    site_id: "1",
    channel: "ANDROIDAPPINSIDER",
    child_site_id: "1",
    platform: "district",
    cinemaId: SAI_CHITRA_CINEMA_ID,
    date: dateIso
  }).toString();

  const response = await fetch(url, {
    headers: createDistrictHeaders()
  });

  if (!response.ok) {
    throw new Error(`District cinema API returned HTTP ${response.status}`);
  }

  return (await response.json()) as DistrictCinemaApiResponse;
}

function createSeatLayoutReferer(session: DistrictSession, movie: DistrictMovieMeta | undefined): string {
  const movieCode = String(session.mid ?? movie?.id ?? "").toLowerCase();
  const formatId = String(session.fid ?? "").toLowerCase();
  const contentId = String(movie?.contentId ?? "undefined");
  const encSessionId = `${SAI_CHITRA_CINEMA_ID}-${session.sid ?? ""}-${movieCode}-${formatId}`;

  return `https://www.district.in/movies/seat-layout/sourwdi7yv?encsessionid=${encodeURIComponent(
    encSessionId
  )}&freeseating=false&fromsessions=true&type=CINEMAS&contentid=${encodeURIComponent(contentId)}`;
}

async function fetchSeatLayoutForSession(
  session: DistrictSession,
  movie: DistrictMovieMeta | undefined
): Promise<DistrictSeatLayoutResponse> {
  if (!session.sid) {
    throw new Error("District session did not include sid for seat layout");
  }

  const url = new URL(DISTRICT_SELECT_SEAT_API_URL);
  url.search = new URLSearchParams({
    version: "3",
    site_id: "1",
    channel: "web",
    child_site_id: "1",
    platform: "district"
  }).toString();

  const payload = {
    cinemaId: Number(session.cid ?? SAI_CHITRA_CINEMA_ID),
    sessionId: session.sid,
    providerId: Number(session.pid ?? 721),
    screenOnTop: true,
    freeSeating: "false",
    screenFormat: String(session.scrnFmt ?? "2D"),
    moviecode: String(session.mid ?? movie?.id ?? ""),
    config: { socialDistancing: 1 },
    retrieve: false,
    contentId: String(movie?.contentId ?? "undefined")
  };

  const response = await fetch(url, {
    method: "POST",
    headers: createDistrictHeaders({
      "content-type": "application/json; charset=utf-8",
      origin: "https://www.district.in",
      referer: createSeatLayoutReferer(session, movie),
      paytmcinemaid: SAI_CHITRA_CINEMA_ID
    }),
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error(`District seat API returned HTTP ${response.status}`);
  }

  return (await response.json()) as DistrictSeatLayoutResponse;
}

async function scrapeDistrictFromLiveSeatApi(dateCode: string): Promise<DistrictTrackingResult> {
  const dateIso = dateCodeToIsoDate(dateCode);
  const cinemaData = await fetchDistrictCinemaData(dateCode);
  const sessions = cinemaData.pageData?.sessions ?? [];
  const movies = cinemaData.meta?.movies ?? [];

  const shows = (
    await Promise.all(
      sessions.map(async (session) => {
        const movie = getMovieMetaForSession(session, movies);
        const show = normalizeSessionFromCinemaApi(session, movie, dateIso);

        if (!show) {
          return null;
        }

        const seatLayout = await fetchSeatLayoutForSession(session, movie);
        return mergeSeatLayoutIntoShow(show, seatLayout);
      })
    )
  ).filter((show): show is DistrictShowSummary => Boolean(show));

  const sortedShows = shows.sort((left, right) => showTimeMinutes(left.showTime) - showTimeMinutes(right.showTime));
  const totalTicketsBooked = sortedShows.reduce((sum, show) => sum + show.soldCount, 0);
  const totalAvailableSeats = sortedShows.reduce((sum, show) => sum + show.availableSeats, 0);

  return {
    kind: "district-tracking",
    ok: true,
    theatreName: SAI_CHITRA_THEATRE_NAME,
    platform: "district",
    showDate: formatIndiaDateCodeLabel(dateCode),
    sourceUrl: SAI_CHITRA_SOURCE_URL,
    scrapedAtIso: new Date().toISOString(),
    totalTicketsBooked,
    totalAvailableSeats,
    showCount: sortedShows.length,
    shows: sortedShows
  };
}

export function parseDistrictTrackingFromHtml(html: string, dateCode: string): DistrictTrackingResult {
  try {
    const nextData = getNextData(html);
    const dateIso = dateCodeToIsoDate(dateCode);
    const groups = getSessionGroups(nextData);

    const shows = groups.flatMap((group) => {
      const movieName = String(group.entityName ?? group.data?.label ?? "Unknown Movie");
      return (group.sessions ?? [])
        .map((session) => normalizeSession(session, movieName, dateIso))
        .filter((show): show is DistrictShowSummary => Boolean(show));
    });

    if (shows.length === 0) {
      const fallbackShows = getFallbackSessions(nextData)
        .map((session) => normalizeSession(session, "Unknown Movie", dateIso))
        .filter((show): show is DistrictShowSummary => Boolean(show));
      shows.push(...fallbackShows);
    }

    const sortedShows = shows.sort((left, right) => showTimeMinutes(left.showTime) - showTimeMinutes(right.showTime));
    const totalTicketsBooked = sortedShows.reduce((sum, show) => sum + show.soldCount, 0);
    const totalAvailableSeats = sortedShows.reduce((sum, show) => sum + show.availableSeats, 0);

    return {
      kind: "district-tracking",
      ok: true,
      theatreName: SAI_CHITRA_THEATRE_NAME,
      platform: "district",
      showDate: formatIndiaDateCodeLabel(dateCode),
      sourceUrl: SAI_CHITRA_SOURCE_URL,
      scrapedAtIso: new Date().toISOString(),
      totalTicketsBooked,
      totalAvailableSeats,
      showCount: sortedShows.length,
      shows: sortedShows
    };
  } catch (error) {
    return createFailure(dateCode, error instanceof Error ? error.message : String(error));
  }
}

export async function scrapeSaiChitraDistrict(dateCode: string): Promise<DistrictTrackingResult> {
  try {
    try {
      return await scrapeDistrictFromLiveSeatApi(dateCode);
    } catch (seatApiError) {
      const response = await fetch(SAI_CHITRA_SOURCE_URL, {
        headers: {
          "accept-language": "en-IN,en;q=0.9",
          "user-agent": DISTRICT_USER_AGENT
        }
      });

      if (!response.ok) {
        throw new Error(`District returned HTTP ${response.status}`);
      }

      const html = await response.text();
      const fallbackResult = parseDistrictTrackingFromHtml(html, dateCode);

      if (!fallbackResult.ok) {
        throw seatApiError;
      }

      return fallbackResult;
    }
  } catch (error) {
    return createFailure(dateCode, error instanceof Error ? error.message : String(error));
  }
}
