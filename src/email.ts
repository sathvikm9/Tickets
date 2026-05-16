import nodemailer from "nodemailer";
import { appConfig, INDIA_TIME_ZONE } from "./config.js";
import { formatInTimeZone } from "date-fns-tz";
import { DateShowSummary, DateSummaryResult, RunResult, ScrapeResult } from "./types.js";

const transporter = nodemailer.createTransport({
  host: appConfig.email.host,
  port: appConfig.email.port,
  secure: appConfig.email.secure,
  auth: {
    user: appConfig.email.username,
    pass: appConfig.email.password
  }
});

function formatCurrency(value: number | undefined): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value ?? 0);
}

function renderShowClassesText(show: DateShowSummary): string[] {
  if (show.classBreakdown?.length) {
    return show.classBreakdown.map((entry) => {
      const price = entry.price ? ` @ ${formatCurrency(entry.price)}` : "";
      const gross = entry.gross ? `, gross ${formatCurrency(entry.gross)}` : "";
      return `  ${entry.label}: ${entry.sold} booked, ${entry.available} available${price}${gross}`;
    });
  }

  return [
    `  Gold tickets booked: ${show.breakdown.goldClass.sold}`,
    `  Silver tickets booked: ${show.breakdown.silverClass.sold}`
  ];
}

function renderShowClassesHtml(show: DateShowSummary): string {
  if (show.classBreakdown?.length) {
    return show.classBreakdown
      .map((entry) => {
        const price = entry.price ? ` @ ${formatCurrency(entry.price)}` : "";
        const gross = entry.gross ? `, gross ${formatCurrency(entry.gross)}` : "";
        return `<p><strong>${entry.label}:</strong> ${entry.sold} booked, ${entry.available} available${price}${gross}</p>`;
      })
      .join("");
  }

  return `
    <p><strong>Gold tickets booked:</strong> ${show.breakdown.goldClass.sold}</p>
    <p><strong>Silver tickets booked:</strong> ${show.breakdown.silverClass.sold}</p>
  `;
}

export function buildEmailContent(result: ScrapeResult): { subject: string; text: string; html: string } {
  const scrapedAt = formatInTimeZone(new Date(result.scrapedAtIso), INDIA_TIME_ZONE, "yyyy-MM-dd HH:mm:ss zzz");

  if (result.ok) {
    const subject =
      `Total Tickets booked: ${result.theatreName}, ${result.movieName}, ${result.showDate}, ${result.showTime}, ${result.soldCount}`;
    const text = [
      `Theatre name: ${result.theatreName}`,
      `Movie name: ${result.movieName}`,
      `Date and showtime: ${result.showDate}, ${result.showTime}`,
      `Scraped at: ${scrapedAt}`,
      `Gold class tickets booked: ${result.breakdown.goldClass.sold}`,
      `Silver class tickets booked: ${result.breakdown.silverClass.sold}`,
      `Total tickets booked: ${result.soldCount}`,
      `Available seats: ${result.breakdown.total.available}`,
      `Source link: ${result.sourceUrl}`
    ].join("\n");

    const html = `
      <h2>BookMyShow Show Snapshot</h2>
      <p><strong>Theatre name:</strong> ${result.theatreName}</p>
      <p><strong>Movie name:</strong> ${result.movieName}</p>
      <p><strong>Date and showtime:</strong> ${result.showDate}, ${result.showTime}</p>
      <p><strong>Scraped at:</strong> ${scrapedAt}</p>
      <p><strong>Gold class tickets booked:</strong> ${result.breakdown.goldClass.sold}</p>
      <p><strong>Silver class tickets booked:</strong> ${result.breakdown.silverClass.sold}</p>
      <p><strong>Total tickets booked:</strong> ${result.soldCount}</p>
      <p><strong>Available seats:</strong> ${result.breakdown.total.available}</p>
      <p><strong>Source link:</strong> <a href="${result.sourceUrl}">${result.sourceUrl}</a></p>
    `;

    return { subject, text, html };
  }

  const subject =
    `Total Tickets booked: ${result.theatreName}, ${result.movieName}, ${result.showDate}, ${result.showTime}, FAILED`;
  const text = [
    `Theatre name: ${result.theatreName}`,
    `Movie name: ${result.movieName}`,
    `Date and showtime: ${result.showDate}, ${result.showTime}`,
    `Scraped at: ${scrapedAt}`,
    `Source link: ${result.sourceUrl}`,
    `Error: ${result.error}`
  ].join("\n");
  const html = `
    <h2>BookMyShow Show Snapshot Failed</h2>
    <p><strong>Theatre name:</strong> ${result.theatreName}</p>
    <p><strong>Movie name:</strong> ${result.movieName}</p>
    <p><strong>Date and showtime:</strong> ${result.showDate}, ${result.showTime}</p>
    <p><strong>Scraped at:</strong> ${scrapedAt}</p>
    <p><strong>Source link:</strong> <a href="${result.sourceUrl}">${result.sourceUrl}</a></p>
    <p><strong>Error:</strong> ${result.error}</p>
  `;

  return { subject, text, html };
}

export function buildDateSummaryEmailContent(result: DateSummaryResult): { subject: string; text: string; html: string } {
  const scrapedAt = formatInTimeZone(new Date(result.scrapedAtIso), INDIA_TIME_ZONE, "yyyy-MM-dd HH:mm:ss zzz");

  if (result.ok) {
    const subject = `${result.showDate}, total tickets booked in ${result.theatreName}: ${result.totalTicketsBooked}`;
    const summaries = result.theatreSummaries ?? [
      {
        theatreName: result.theatreName,
        platform: "bookmyshow" as const,
        sourceUrl: result.sourceUrl,
        ok: true,
        totalTicketsBooked: result.totalTicketsBooked,
        totalAvailableSeats: result.totalAvailableSeats,
        gross: result.gross,
        showCount: result.showCount,
        shows: result.shows
      }
    ];
    const text = [
      `Theatre name: ${result.theatreName}`,
      `Date: ${result.showDate}`,
      `Scraped at: ${scrapedAt}`,
      `Shows running: ${result.showCount}`,
      `Total tickets booked: ${result.totalTicketsBooked}`,
      `Gross: ${formatCurrency(result.gross)}`,
      "",
      ...summaries.flatMap((summary) => [
        `${summary.theatreName} (${summary.platform})`,
        `  Shows: ${summary.showCount}`,
        `  Total tickets booked: ${summary.totalTicketsBooked}`,
        `  Gross: ${formatCurrency(summary.gross)}`,
        ...(summary.ok
          ? summary.shows.flatMap((show) => [
              `  ${show.movieName} - ${show.showTime}`,
              ...renderShowClassesText(show),
              `  Total tickets booked: ${show.soldCount}`,
              `  Available seats: ${show.availableSeats}`,
              `  Gross: ${formatCurrency(show.gross)}`,
              ""
            ])
          : [`  Status: Unavailable`, `  Error: ${summary.error ?? "Unknown error"}`, ""])
      ]),
      `Source link: ${result.sourceUrl}`
    ].join("\n");

    const html = `
      <h2>BookMyShow Date Summary</h2>
      <p><strong>Theatre name:</strong> ${result.theatreName}</p>
      <p><strong>Date:</strong> ${result.showDate}</p>
      <p><strong>Scraped at:</strong> ${scrapedAt}</p>
      <p><strong>Shows running:</strong> ${result.showCount}</p>
      <p><strong>Total tickets booked in theatre/all theatres:</strong> ${result.totalTicketsBooked}</p>
      <p><strong>Gross:</strong> ${formatCurrency(result.gross)}</p>
      ${summaries
        .map(
          (summary) => `
            <hr />
            ${
              summary.ok
                ? `
                  <h3>${summary.theatreName} (${summary.platform})</h3>
                  <p><strong>Shows:</strong> ${summary.showCount}</p>
                  <p><strong>Total tickets booked:</strong> ${summary.totalTicketsBooked}</p>
                  <p><strong>Gross:</strong> ${formatCurrency(summary.gross)}</p>
                  ${summary.shows
                    .map(
                      (show) => `
                        <p><strong>Movie:</strong> ${show.movieName}</p>
                        <p><strong>Show time:</strong> ${show.showTime}</p>
                        ${renderShowClassesHtml(show)}
                        <p><strong>Total tickets booked:</strong> ${show.soldCount}</p>
                        <p><strong>Available seats:</strong> ${show.availableSeats}</p>
                        <p><strong>Gross:</strong> ${formatCurrency(show.gross)}</p>
                      `
                    )
                    .join("")}
                `
                : `
                  <h3>${summary.theatreName} (${summary.platform})</h3>
                  <p><strong>Status:</strong> Unavailable</p>
                  <p><strong>Error:</strong> ${summary.error ?? "Unknown error"}</p>
                `
            }
          `
        )
        .join("")}
      <p><strong>Source link:</strong> <a href="${result.sourceUrl}">${result.sourceUrl}</a></p>
    `;

    return { subject, text, html };
  }

  const subject = `${result.showDate}, total tickets booked in ${result.theatreName}: FAILED`;
  const text = [
    `Theatre name: ${result.theatreName}`,
    `Date: ${result.showDate}`,
    `Scraped at: ${scrapedAt}`,
    `Source link: ${result.sourceUrl}`,
    `Error: ${result.error}`
  ].join("\n");
  const html = `
    <h2>BookMyShow Date Summary Failed</h2>
    <p><strong>Theatre name:</strong> ${result.theatreName}</p>
    <p><strong>Date:</strong> ${result.showDate}</p>
    <p><strong>Scraped at:</strong> ${scrapedAt}</p>
    <p><strong>Source link:</strong> <a href="${result.sourceUrl}">${result.sourceUrl}</a></p>
    <p><strong>Error:</strong> ${result.error}</p>
  `;

  return { subject, text, html };
}

export async function sendResultEmail(result: ScrapeResult): Promise<void> {
  const content = buildEmailContent(result);
  await transporter.sendMail({
    from: appConfig.email.from,
    to: appConfig.email.to,
    subject: content.subject,
    text: content.text,
    html: content.html
  });
}

export async function sendDateSummaryEmail(result: DateSummaryResult): Promise<void> {
  const content = buildDateSummaryEmailContent(result);
  await transporter.sendMail({
    from: appConfig.email.from,
    to: appConfig.email.to,
    subject: content.subject,
    text: content.text,
    html: content.html
  });
}

export function isDateSummaryResult(result: RunResult): result is DateSummaryResult {
  return "kind" in result && result.kind === "date-summary";
}
