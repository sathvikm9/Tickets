import express from "express";
import { join } from "node:path";
import { appConfig } from "./config.js";
import { normalizeDateInputToDateCode } from "./date.js";
import { scrapeSaiChitraDistrict } from "./district-scraper.js";
import { executeDateSummaryRun, executeRun, getDateSummary, getRunHistory, refreshDateSummary } from "./run-service.js";
import { renderHomePage } from "./ui.js";

export function createServer() {
  const app = express();

  app.use((_request, response, next) => {
    response.header("Access-Control-Allow-Origin", "*");
    response.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    response.header("Access-Control-Allow-Headers", "Content-Type");
    if (_request.method === "OPTIONS") {
      response.sendStatus(204);
      return;
    }
    next();
  });

  app.use(express.urlencoded({ extended: false }));
  app.use(express.json());

  app.get("/", async (_request, response, next) => {
    try {
      const runs = await getRunHistory();
      response.type("html").send(renderHomePage(runs));
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/runs", async (_request, response, next) => {
    try {
      response.json(await getRunHistory());
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/health", (_request, response) => {
    response.json({
      ok: true,
      service: "ticket-watcher",
      timestampIso: new Date().toISOString()
    });
  });

  app.get("/api/date-summary", async (request, response, next) => {
    try {
      const rawDate = String(request.query.date ?? "").trim();
      const dateCode = normalizeDateInputToDateCode(rawDate);
      response.json(await getDateSummary(dateCode));
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/date-summary/refresh", async (request, response, next) => {
    try {
      const rawDate = String(request.body.date ?? request.query.date ?? "").trim();
      const dateCode = normalizeDateInputToDateCode(rawDate);
      response.json(await refreshDateSummary(dateCode));
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/district/sai-chitra", async (request, response, next) => {
    try {
      const rawDate = String(request.query.date ?? "").trim();
      const dateCode = normalizeDateInputToDateCode(rawDate);
      response.json(await scrapeSaiChitraDistrict(dateCode));
    } catch (error) {
      next(error);
    }
  });

  app.get("/district.html", (_request, response) => {
    response.sendFile(join(process.cwd(), "docs", "district.html"));
  });

  app.post("/runs/scrape", async (_request, response, next) => {
    try {
      await executeRun("manual-scrape", false);
      response.redirect("/");
    } catch (error) {
      next(error);
    }
  });

  app.post("/runs/email", async (_request, response, next) => {
    try {
      await executeRun("manual-email", true);
      response.redirect("/");
    } catch (error) {
      next(error);
    }
  });

  app.post("/runs/date-email", async (request, response, next) => {
    try {
      const rawDate = String(request.body.date ?? request.body.dateCode ?? "").trim();
      const dateCode = normalizeDateInputToDateCode(rawDate);
      await executeDateSummaryRun(dateCode);
      response.redirect("/");
    } catch (error) {
      next(error);
    }
  });

  app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
    const message = error instanceof Error ? error.message : "Unknown server error";
    response.status(500).json({ error: message });
  });

  return app;
}

export function startServer() {
  const app = createServer();
  return app.listen(appConfig.port, () => {
    console.log(`BookMyShow monitor listening on http://localhost:${appConfig.port}`);
  });
}
