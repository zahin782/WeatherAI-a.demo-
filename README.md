# Weather.AI

Live weather dashboard with animated atmospheric themes and the **WeatherWise** AI weather assistant.

## Project Structure

- `server.ts` — Express server entry point (pages + API routes)
- `src/weather.ts` — Live weather service (uses WeatherAPI if configured, or free Open-Meteo automatically)
- `src/recommendation_engine.ts` — Analyzes live weather into structured activity suitability, warnings, lunar/stargazing visibility, and yesterday comparisons
- `src/groq.ts` — WeatherAI streaming chat via `groq-sdk`
- `src/types.ts` — Shared TypeScript types
- `templates/` & `static/` — Dashboard, interactive Leaflet weather radar map (`static/js/weather-map.js`), and WeatherWise frontend files

## Map & Tile Provider Notes

The interactive weather radar map uses **Leaflet.js** (no map API key required) with the following public tile providers, each subject to fair-use policies rather than unlimited commercial traffic:

- **Map (OpenStreetMap):** Uses `tile.openstreetmap.org` (`© OpenStreetMap contributors`). Volunteer-run servers intended for low-to-moderate usage with normal browser caching; heavy production traffic requires a dedicated tile host or self-hosted tiles.
- **Satellite (Esri World Imagery):** Uses ArcGIS Online World Imagery (`Tiles © Esri`). Free for moderate non-commercial/personal display with attribution; commercial or high-volume production apps should review Esri's terms or use an ArcGIS Location Platform account.
- **Terrain (OpenTopoMap):** Uses `tile.opentopomap.org` (`© OpenStreetMap contributors, SRTM | OpenTopoMap CC-BY-SA`). Community-operated service with native zoom up to 17 and strict rate limits for heavy traffic.
- **Precipitation Radar (RainViewer):** Uses RainViewer's public `weather-maps.json` feed (cached 5 minutes server-side, past radar frames up to native zoom 10). Subject to RainViewer's public API rate limits and availability.

## Run Locally

**Requirements:** Node.js 22+ and npm.

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file from the example:
   ```bash
   cp .env.example .env
   ```

3. Add your API key to `.env`:
   - `GROQ_API_KEY` — API key from [Groq Console](https://console.groq.com/keys) for WeatherWise AI chat
   - *(Optional)* `WEATHERAPI_KEY` — if omitted, live weather data comes from Open-Meteo automatically

4. Start the app:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.
