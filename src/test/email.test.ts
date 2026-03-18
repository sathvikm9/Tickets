import { describe, expect, it } from "vitest";
import { buildDateSummaryEmailContent, buildEmailContent } from "../email.js";
import { DateSummarySuccess, ScrapeFailure, ScrapeSuccess } from "../types.js";

describe("email rendering", () => {
  it("renders a success email", () => {
    const result: ScrapeSuccess = {
      ok: true,
      monitorId: "m1",
      theatreName: "Theatre",
      movieName: "Movie",
      showTime: "04:30 AM",
      showDate: "Thursday, 19 March, 2026",
      sourceUrl: "https://example.com",
      scrapedAtIso: "2026-03-18T23:14:00.000Z",
      soldCount: 45,
      breakdown: {
        total: { sold: 45, available: 242 },
        goldClass: { sold: 29, available: 140 },
        silverClass: { sold: 16, available: 102 }
      }
    };

    const content = buildEmailContent(result);
    expect(content.subject).toContain("Total Tickets booked:");
    expect(content.subject).toContain("Movie");
    expect(content.text).toContain("Gold class tickets booked: 29");
    expect(content.text).toContain("Silver class tickets booked: 16");
    expect(content.html).toContain("Total tickets booked");
  });

  it("renders a failure email", () => {
    const result: ScrapeFailure = {
      ok: false,
      monitorId: "m1",
      theatreName: "Theatre",
      movieName: "Movie",
      showTime: "04:30 AM",
      showDate: "Thursday, 19 March, 2026",
      sourceUrl: "https://example.com",
      scrapedAtIso: "2026-03-18T23:14:00.000Z",
      error: "Blocked"
    };

    const content = buildEmailContent(result);
    expect(content.subject).toContain("FAILED");
    expect(content.text).toContain("Blocked");
    expect(content.html).toContain("Blocked");
  });

  it("renders a date-summary email", () => {
    const result: DateSummarySuccess = {
      kind: "date-summary",
      ok: true,
      theatreName: "Theatre",
      showDate: "Thursday, 19 March, 2026",
      sourceUrl: "https://example.com",
      scrapedAtIso: "2026-03-18T23:14:00.000Z",
      totalTicketsBooked: 84,
      totalAvailableSeats: 520,
      showCount: 6,
      shows: [
        {
          movieName: "Movie",
          showTime: "04:30 AM",
          ok: true,
          soldCount: 29,
          availableSeats: 242,
          breakdown: {
            total: { sold: 29, available: 242 },
            goldClass: { sold: 29, available: 209 },
            silverClass: { sold: 0, available: 33 }
          }
        }
      ]
    };

    const content = buildDateSummaryEmailContent(result);
    expect(content.subject).toContain("Thursday, 19 March, 2026");
    expect(content.text).toContain("Shows running: 6");
    expect(content.text).toContain("Gold tickets booked: 29");
    expect(content.html).toContain("Total tickets booked in theatre");
  });
});
