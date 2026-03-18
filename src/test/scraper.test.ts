import { describe, expect, it } from "vitest";
import { countSeatsFromKonvaShapes } from "../scraper.js";

describe("seat counting", () => {
  it("counts sold and available seats from Konva-style shape data", () => {
    const shapes = [
      { className: "Rect", attrs: { width: 22, height: 22, y: 100, fill: "#E5E5E5", stroke: "#E5E5E5" } },
      { className: "Rect", attrs: { width: 22, height: 22, y: 100, fill: "#FFFFFF", stroke: "#1FAD3E" } },
      { className: "Rect", attrs: { width: 22, height: 22, y: 585, fill: "#FFFFFF", stroke: "#1FAD3E" } },
      { className: "Rect", attrs: { width: 22, height: 22, y: 612, fill: "#E5E5E5", stroke: "#E5E5E5" } },
      { className: "Rect", attrs: { width: 22, height: 22, y: 639, fill: "#E5E5E5", stroke: "#E5E5E5" } },
      { className: "Text", attrs: { text: "17" } }
    ];

    expect(countSeatsFromKonvaShapes(shapes)).toEqual({
      total: {
        sold: 1,
        available: 2
      },
      goldClass: {
        sold: 1,
        available: 1
      },
      silverClass: {
        sold: 0,
        available: 1
      }
    });
  });
});
