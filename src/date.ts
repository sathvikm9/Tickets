import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { DAILY_CRON, INDIA_TIME_ZONE } from "./config.js";

export function getIndiaDateCode(now: Date = new Date()): string {
  return formatInTimeZone(now, INDIA_TIME_ZONE, "yyyyMMdd");
}

export function getIndiaDateLabel(now: Date = new Date()): string {
  return formatInTimeZone(now, INDIA_TIME_ZONE, "EEEE, dd MMMM, yyyy");
}

export function getIndiaTimestampLabel(now: Date = new Date()): string {
  return formatInTimeZone(now, INDIA_TIME_ZONE, "yyyy-MM-dd HH:mm:ss zzz");
}

export function getNextIndiaDateCode(now: Date = new Date()): string {
  const nextDay = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  return formatInTimeZone(nextDay, INDIA_TIME_ZONE, "yyyyMMdd");
}

export function formatIndiaDateCodeLabel(dateCode: string): string {
  const year = Number(dateCode.slice(0, 4));
  const month = Number(dateCode.slice(4, 6)) - 1;
  const day = Number(dateCode.slice(6, 8));
  return formatInTimeZone(new Date(Date.UTC(year, month, day, 12, 0, 0)), INDIA_TIME_ZONE, "EEEE, dd MMMM, yyyy");
}

export function normalizeDateInputToDateCode(value: string): string {
  if (/^\d{8}$/.test(value)) {
    return value;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value.replaceAll("-", "");
  }

  throw new Error(`Invalid date value: ${value}`);
}

export function buildShowUrl(baseUrl: string, dateCode: string): string {
  return `${baseUrl}/${dateCode}`;
}

export function getNextRunDate(now: Date = new Date()): Date {
  const indiaDate = formatInTimeZone(now, INDIA_TIME_ZONE, "yyyy-MM-dd");
  const [minuteField, hourField] = DAILY_CRON.split(" ");
  const candidate = fromZonedTime(
    `${indiaDate}T${hourField.padStart(2, "0")}:${minuteField.padStart(2, "0")}:00`,
    INDIA_TIME_ZONE
  );

  if (candidate.getTime() > now.getTime()) {
    return candidate;
  }

  const tomorrowIndia = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const nextIndiaDate = formatInTimeZone(tomorrowIndia, INDIA_TIME_ZONE, "yyyy-MM-dd");
  return fromZonedTime(
    `${nextIndiaDate}T${hourField.padStart(2, "0")}:${minuteField.padStart(2, "0")}:00`,
    INDIA_TIME_ZONE
  );
}
