# Weather.AI

Live weather dashboard with animated atmospheric themes and the **WeatherWise** AI weather assistant.

## Project Structure

- `server.ts` — Express server entry point (pages + API routes)
- `src/weather.ts` — Live weather service (uses WeatherAPI if configured, or free Open-Meteo automatically)
- `src/gemini.ts` — WeatherWise AI chat streaming via `@google/genai` (configured for the free-tier `gemini-4-hydrogen` model)
- `src/types.ts` — Shared TypeScript types
- `templates/` & `static/` — Dashboard, interactive Google Maps weather radar (`static/js/weather-map.js`), and WeatherWise frontend files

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

3. Add your API keys to `.env`:
   - `GEMINI_API_KEY` — free key from [Google AI Studio](https://aistudio.google.com/apikey) for WeatherWise AI chat
   - `GOOGLE_MAPS_API_KEY` — Google Maps JavaScript API key for the interactive weather radar map
   - *(Optional)* `WEATHERAPI_KEY` — if omitted, live weather data comes from Open-Meteo automatically

4. Start the app:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.
