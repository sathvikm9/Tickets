import dotenv from "dotenv";
import { MonitorConfig } from "./types.js";

dotenv.config();

function requireEnv(name: string, aliases: string[] = []): string {
  const value = [name, ...aliases]
    .map((key) => process.env[key])
    .find((entry) => typeof entry === "string" && entry.length > 0);

  if (!value) {
    if (process.env.NODE_ENV === "test") {
      return `test-${name.toLowerCase()}`;
    }

    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) {
    return fallback;
  }

  return value.toLowerCase() === "true";
}

function parsePort(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }

  const port = Number(value);
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`Invalid port value: ${value}`);
  }

  return port;
}

export const INDIA_TIME_ZONE = "Asia/Kolkata";
export const DAILY_CRON = "44 4 * * *";

export const appConfig = {
  port: parsePort(process.env.APP_PORT, 3000),
  email: {
    host: requireEnv("SMTP_HOST"),
    port: parsePort(process.env.SMTP_PORT, 587),
    secure: parseBoolean(process.env.SMTP_SECURE, false),
    username: requireEnv("SMTP_USERNAME", ["SMTP_USER"]),
    password: requireEnv("SMTP_PASSWORD", ["SMTP_PASS"]),
    from: requireEnv("EMAIL_FROM"),
    to: requireEnv("EMAIL_TO")
  }
};

export const monitors: MonitorConfig[] = [
  {
    id: "siddartha-screen-2",
    displayName: "Siddartha Cinemas:Screen 2 Dolby Laser,Madanapalle",
    baseUrl:
      "https://in.bookmyshow.com/cinemas/madanapalle/siddartha-cinemasscreen-2-dolby-lasermadanapalle/buytickets/MSDR",
    venueCode: "MSDR",
    targetShowTime: "04:30 AM",
    enabled: true
  },
  {
    id: "ravi",
    displayName: "Ravi A/C 4K Laser Dolby Surround 7.1: Madanapalle",
    baseUrl: "https://in.bookmyshow.com/cinemas/madanapalle/ravi-a-c-4k-laser-dolby-surround-71-madanapalle/buytickets/RTDM",
    venueCode: "RTDM",
    targetShowTime: "11:15 AM",
    enabled: true
  },
  {
    id: "asr",
    displayName: "ASR A/C 4K Laser Dolby Surround 7.1: Madanapalle",
    baseUrl: "https://in.bookmyshow.com/cinemas/madanapalle/asr-movieland-ac-2k-dolby-71-madanapalle/buytickets/ASRM",
    venueCode: "ASRM",
    targetShowTime: "11:00 AM",
    enabled: true
  },
  {
    id: "sri-krishna",
    displayName: "Sri Krishna A/C 4K Dolby Atmos: Madanapalle",
    baseUrl: "https://in.bookmyshow.com/cinemas/madanapalle/sri-krishna-ac-4k-dolby-atmos-madanapalle/buytickets/SKMD",
    venueCode: "SKMD",
    targetShowTime: "09:00 PM",
    enabled: true
  }
];
