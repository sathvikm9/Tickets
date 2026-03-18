import { formatInTimeZone } from "date-fns-tz";
import { INDIA_TIME_ZONE, monitors } from "./config.js";
import { getNextRunDate } from "./date.js";
import { RunRecord } from "./types.js";
import { isDateSummaryResult } from "./email.js";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;");
}

function renderRow(run: RunRecord): string {
  const resultStatus = run.result.ok ? "Success" : "Failed";
  const emailStatus = !run.email.attempted
    ? "Not sent"
    : run.email.success
      ? "Sent"
      : `Failed: ${run.email.error ?? "unknown"}`;
  const metric = isDateSummaryResult(run.result)
    ? run.result.ok
      ? String(run.result.totalTicketsBooked)
      : "-"
    : run.result.ok
      ? String(run.result.soldCount)
      : "-";
  const showLabel = isDateSummaryResult(run.result)
    ? run.result.ok
      ? `${run.result.showCount} shows`
      : "Date summary"
    : run.result.showTime;

  return `
    <tr>
      <td>${escapeHtml(run.mode)}</td>
      <td>${escapeHtml(resultStatus)}</td>
      <td>${escapeHtml(showLabel)}</td>
      <td>${escapeHtml(metric)}</td>
      <td>${escapeHtml(emailStatus)}</td>
      <td>${escapeHtml(formatInTimeZone(new Date(run.createdAtIso), INDIA_TIME_ZONE, "yyyy-MM-dd HH:mm:ss zzz"))}</td>
    </tr>
  `;
}

export function renderHomePage(runs: RunRecord[]): string {
  const monitor = monitors[0];
  const latest = runs[0];
  const nextRun = formatInTimeZone(getNextRunDate(), INDIA_TIME_ZONE, "yyyy-MM-dd HH:mm:ss zzz");
  const latestStatus = latest
    ? latest.result.ok
      ? isDateSummaryResult(latest.result)
        ? `Success, total tickets booked: ${latest.result.totalTicketsBooked}`
        : `Success, sold seats: ${latest.result.soldCount}`
      : `Failed, ${latest.result.error}`
    : "No runs yet";

  return `
  <!doctype html>
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>BookMyShow Monitor</title>
      <style>
        :root {
          --bg: #f4efe4;
          --panel: #fffaf2;
          --text: #1d1a16;
          --accent: #ad2e24;
          --accent-soft: #f3c9b7;
          --border: #d7c8af;
        }
        body {
          margin: 0;
          font-family: Georgia, "Times New Roman", serif;
          background:
            radial-gradient(circle at top left, rgba(173, 46, 36, 0.12), transparent 24rem),
            linear-gradient(180deg, #f9f5ec, var(--bg));
          color: var(--text);
        }
        main {
          max-width: 960px;
          margin: 0 auto;
          padding: 2rem 1rem 4rem;
        }
        .hero, .panel {
          background: var(--panel);
          border: 1px solid var(--border);
          border-radius: 18px;
          box-shadow: 0 18px 50px rgba(42, 34, 22, 0.08);
        }
        .hero {
          padding: 1.5rem;
          margin-bottom: 1rem;
        }
        h1 {
          margin: 0 0 0.5rem;
          font-size: clamp(2rem, 4vw, 3.5rem);
          line-height: 0.95;
        }
        .grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1rem;
          margin: 1.25rem 0;
        }
        .card {
          padding: 1rem;
          background: rgba(243, 201, 183, 0.22);
          border-radius: 14px;
        }
        .label {
          font-size: 0.8rem;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: #6d5a49;
        }
        .value {
          font-size: 1.1rem;
          margin-top: 0.4rem;
        }
        .actions {
          display: flex;
          gap: 0.75rem;
          flex-wrap: wrap;
          margin-top: 1rem;
        }
        button {
          border: 0;
          border-radius: 999px;
          background: var(--accent);
          color: white;
          padding: 0.85rem 1.2rem;
          font: inherit;
          cursor: pointer;
        }
        button.secondary {
          background: #4b4339;
        }
        .panel {
          padding: 1rem;
        }
        table {
          width: 100%;
          border-collapse: collapse;
        }
        th, td {
          text-align: left;
          padding: 0.8rem 0.55rem;
          border-bottom: 1px solid var(--border);
          vertical-align: top;
        }
        th {
          font-size: 0.85rem;
          text-transform: uppercase;
          letter-spacing: 0.06em;
        }
        @media (max-width: 640px) {
          table, thead, tbody, th, td, tr {
            display: block;
          }
          thead {
            display: none;
          }
          td {
            padding-left: 0;
          }
        }
      </style>
    </head>
    <body>
      <main>
        <section class="hero">
          <p class="label">BookMyShow 4:44 AM Email Monitor</p>
          <h1>Sold-seat snapshot for the ${escapeHtml(monitor.targetShowTime)} show.</h1>
          <div class="grid">
            <div class="card">
              <div class="label">Theatre</div>
              <div class="value">${escapeHtml(monitor.displayName)}</div>
            </div>
            <div class="card">
              <div class="label">Next run</div>
              <div class="value">${escapeHtml(nextRun)}</div>
            </div>
            <div class="card">
              <div class="label">Latest result</div>
              <div class="value">${escapeHtml(latestStatus)}</div>
            </div>
          </div>
          <div class="actions">
            <form method="post" action="/runs/scrape"><button type="submit">Run scrape now</button></form>
            <form method="post" action="/runs/email"><button class="secondary" type="submit">Run scrape and send email</button></form>
          </div>
          <div class="actions">
            <form method="post" action="/runs/date-email">
              <input
                type="date"
                name="date"
                required
                style="padding:0.8rem 1rem;border-radius:999px;border:1px solid var(--border);font:inherit;background:white;"
              />
              <button class="secondary" type="submit">Send all shows for date</button>
            </form>
          </div>
        </section>
        <section class="panel">
          <h2>Recent runs</h2>
          <table>
            <thead>
              <tr>
                <th>Mode</th>
                <th>Scrape</th>
                <th>Show time</th>
                <th>Sold seats</th>
                <th>Email</th>
                <th>Recorded at</th>
              </tr>
            </thead>
            <tbody>
              ${runs.map(renderRow).join("") || '<tr><td colspan="6">No runs yet.</td></tr>'}
            </tbody>
          </table>
        </section>
      </main>
    </body>
  </html>
  `;
}
