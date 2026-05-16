import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseDistrictTrackingFromHtml } from "../district-scraper.js";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

describe("District/TicketNew parser", () => {
  it("parses Sai Chitra sessions and class-level sold counts from __NEXT_DATA__", async () => {
    const html = await readFile(path.join(currentDir, "fixtures/sai-chitra-next-data.html"), "utf8");
    const result = parseDistrictTrackingFromHtml(html, "20260516");

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.error);
    }

    expect(result.showCount).toBe(4);
    expect(result.totalTicketsBooked).toBe(76);
    expect(result.totalAvailableSeats).toBe(1620);
    expect(result.shows.map((show) => show.showTime)).toEqual(["11:15 AM", "02:15 PM", "06:00 PM", "09:00 PM"]);

    const firstShow = result.shows[0];
    expect(firstShow.totalSeats).toBe(424);
    expect(firstShow.availableSeats).toBe(405);
    expect(firstShow.soldCount).toBe(19);
    expect(firstShow.classes).toEqual([
      {
        label: "FIRST CL",
        price: 84,
        total: 107,
        available: 107,
        sold: 0
      },
      {
        label: "RESERVED CL",
        price: 105,
        total: 317,
        available: 298,
        sold: 19
      }
    ]);
  });
});
