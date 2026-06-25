# PJRM Visualizer - Project Context & Handoff for AI Agents

## 1. Project Overview
**PJRM Visualizer** (Peta Jualan Rahmah Madani) is an interactive web-based map application built for KPDN (Kementerian Perdagangan Dalam Negeri dan Kos Sara Hidup) Malaysia. It visualizes the locations of government-subsidized sales programs.
- **Tech Stack**: Vanilla HTML, CSS, JavaScript (No frameworks like React/Vue).
- **Architecture**: 100% Client-Side. No backend database. Data is stored statically.
- **Mapping Engine**: Leaflet.js with CARTO dark-mode map tiles.
- **Data Source**: Fetched directly from `pjrm.kpdn.gov.my` using a local PowerShell script (`update_data.ps1`) to bypass browser CORS limitations. The script saves the payload into `data.js` as `window.pjrmData`.

## 2. Directory Structure & Key Files
- `index.html`: Main responsive interface (Desktop 3-column, Mobile tabbed bottom-nav). Contains UI for filtering (search, state, status, date) and geolocation.
- `styles.css`: Dark-mode modern styling, fully responsive.
- `app.js`: Core logic handling Leaflet map initialization, data filtering, calculating Haversine distance, rendering location cards, mobile tab switching, and PWA service worker registration.
- `data.js`: Large static payload (~5MB) containing over 1000+ sales locations.
- `update_data.ps1`: Backend script to scrape live data and overwrite `data.js`.
- `manifest.json`: Web App Manifest for PWA installation.
- `service-worker.js`: Basic caching service worker for offline viewing of the PWA.

## 3. Recently Implemented Features (Context for New Agent)
In the previous session, we implemented the following major features:
1.  **PWA (Progressive Web App) Support**: Added `manifest.json` and `service-worker.js` so users can "Add to Home Screen" on mobile devices.
2.  **Date Filtering Logic**:
    -   Modified `index.html` to add date mode buttons (Today, Pick Date, All).
    -   Modified `app.js` to default the `dateMode` to `'today'`. The map now only shows programs happening on the *current day* by default.
    -   Added `parseKpdnDate` helper in `app.js` to parse KPDN's `DD/MM/YYYY HH:mm` date format.
3.  **Tomorrow's Event Notifications**:
    -   Added `checkTomorrowEvents()` in `app.js` that runs after data loads.
    -   It counts how many programs are happening *tomorrow*.
    -   If there are any, it shows a custom in-app Toast Notification AND requests permission to fire a system-level Web Notification API.

## 4. Current State & User Goal
The user currently wants to host this project publicly so they can access it on their smartphone. 
- The user has **zero basic technical knowledge** regarding GitHub, Git, or Command Line interfaces.
- The next step they plan to do is upload these files to **GitHub** and enable **GitHub Pages**.
- **Important constraint**: They must use the GitHub web UI (Drag & Drop) to upload files. Do NOT provide them with `git init`, `git commit` terminal commands. Keep instructions strictly to GUI-based web operations.

## 5. Instructions for the Next AI Agent
1. Read this document to understand the system.
2. Acknowledge the user's lack of coding/CLI experience.
3. If they ask about deploying to GitHub, guide them step-by-step using the GitHub.com graphical interface. Keep instructions short, simple, and in Malay if preferred by the user.
