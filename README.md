# BookMyShow 4:44 AM Email Monitor

Local Node.js app that opens the configured BookMyShow theatre page, checks the `04:30 AM` show at `04:44 AM` in `Asia/Kolkata`, counts sold seats from the rendered seat map, and emails a summary through SMTP.

## Setup

1. Install dependencies:
   - `npm install`
   - `npx playwright install chromium`
2. Copy `.env.example` to `.env` and fill in SMTP settings.
3. Start the app:
   - `npm run dev`
4. Open `http://localhost:3000`.

## GitHub Pages Frontend

For a free split setup:

1. Keep this Node backend running on your Mac.
2. Publish the `docs/` folder using GitHub Pages.
3. Expose your Mac backend with a tunnel URL when you want external access.
4. In the GitHub Pages site, enter the backend/tunnel URL and click `Get Data`.

Backend API for the frontend:

- `GET /api/date-summary?date=YYYY-MM-DD`

## Commands

- `npm run dev` starts the local app with file watching.
- `npm run build` compiles TypeScript into `dist/`.
- `npm start` runs the compiled app.
- `npm test` runs the test suite.

## Behavior

- Scheduled run: every day at `04:44 AM Asia/Kolkata`
- Manual actions:
  - `POST /runs/scrape`
  - `POST /runs/email`
  - `GET /api/date-summary?date=YYYY-MM-DD`
- Run history is persisted in `data/runs.json`.
