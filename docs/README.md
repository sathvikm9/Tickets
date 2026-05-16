# GitHub Pages Frontend

This folder contains the static frontend for GitHub Pages.

After publishing this repo with Pages enabled, open the site and:

1. Enter your Mac backend API URL or tunnel URL.
2. Pick a date.
3. Click `Get Data`.

The frontend calls the backend endpoint:

- `POST /api/date-summary/refresh`

The response now combines all configured live theatres:

- BookMyShow: Siddartha, Ravi, ASR, Sri Krishna
- District/TicketNew: Sai Chitra
