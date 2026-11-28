import type { WeatherHour, WeatherPayload } from './types.ts';

export type SuitabilityRating = 'Great' | 'Good' | 'Fair' | 'Poor' | 'Not recommended';
export type WarningLevel = 'None' | 'Caution' | 'Moderate' | 'High' | 'Very High' | 'Extreme';

export interface ActivityRecommendation {
  rating: SuitabilityRating;
  score: number;
  reason: string;
}

export interface WarningAssessment {
  level: WarningLevel;
  active: boolean;
  summary: string;
}

export interface WeatherAnalysis {
  location: string;
  observed_at: string;
  best_time_outside: {
    window: string;
    temp_c: number;
    rain_chance_pct: number;
    reason: string;
  };
  umbrella_recommendation: {
    needed: 'Yes' | 'Optional' | 'No';
    peak_rain_chance_pct: number;
    reason: string;
  };
  clothing_recommendation: {
    summary: string;
    items: string[];
  };
  football_suitability: ActivityRecommendation;
  cycling_suitability: ActivityRecommendation;
  running_suitability: ActivityRecommendation;
  picnic_suitability: ActivityRecommendation;
  flying_kite_suitability: ActivityRecommendation;
  swimming_suitability: ActivityRecommendation;
  moon_visibility: {
    rating: SuitabilityRating;
    lunar_phase: string;
    illumination_pct: number;
    tonight_cloud_cover_pct: number;
    reason: string;
  };
  stargazing_suitability: ActivityRecommendation;
  heat_index_warning: WarningAssessment & { heat_index_c: number };
  high_uv_warning: WarningAssessment & { current_uv: number; peak_uv: number };
  fog_warning: WarningAssessment & { visibility_km: number };
  aqi_warning: WarningAssessment & { us_epa_index: number | null; pm2_5: number | null };
  plant_watering_recommendation: {
    should_water: 'Yes' | 'Light' | 'Skip';
    best_timing: string;
    reason: string;
  };
  laundry_recommendation: {
    outdoor_drying: 'Ideal' | 'Good' | 'Slow' | 'Dry indoors';
    reason: string;
  };
  outdoor_vs_indoor_recommendation: {
    verdict: 'Outdoor' | 'Outdoor with precautions' | 'Indoor';
    reason: string;
  };
  yesterday_comparison: {
    available: boolean;
    summary: string;
    high_diff_c?: number;
    low_diff_c?: number;
  };
}

// Condition code sets matching src/weather.ts and WeatherAPI conventions
const STORM_CODES = new Set([1087, 1273, 1276, 1279, 1282]);
const RAIN_CODES = new Set([1153, 1168, 1183, 1189, 1195, 1198, 1240, 1243, 1246]);
const HEAVY_RAIN_CODES = new Set([1195, 1198, 1243, 1246]);
const SNOW_CODES = new Set([1066, 1114, 1117, 1210, 1213, 1216, 1219, 1222, 1225, 1255, 1258]);
const FOG_CODES = new Set([1030, 1135, 1147]);

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function scoreToRating(score: number): SuitabilityRating {
  if (score >= 82) return 'Great';
  if (score >= 65) return 'Good';
  if (score >= 45) return 'Fair';
  if (score >= 25) return 'Poor';
  return 'Not recommended';
}

function formatHourLabel(timeStr: string): string {
  const rawHour = Number((timeStr.split(' ')[1] || '00:00').split(':')[0]);
  if (Number.isNaN(rawHour)) return timeStr;
  const period = rawHour >= 12 ? 'PM' : 'AM';
  const h12 = rawHour % 12 || 12;
  return `${h12}:00 ${period}`;
}

function estimateCloudCover(code: number, explicitCloud?: number): number {
  if (typeof explicitCloud === 'number' && !Number.isNaN(explicitCloud)) {
    return clamp(Math.round(explicitCloud), 0, 100);
  }
  if (code === 1000) return 10;
  if (code === 1003) return 45;
  if (code === 1006) return 75;
  if (code === 1009 || FOG_CODES.has(code)) return 95;
  if (RAIN_CODES.has(code) || STORM_CODES.has(code) || SNOW_CODES.has(code)) return 90;
  return 50;
}

/**
 * Computes approximate heat index in °C using the NOAA Rothfusz regression
 * when temperature >= 26.7°C and humidity >= 40%, otherwise returns feels-like / temp.
 */
function calculateHeatIndexC(tempC: number, humidity: number, feelsLikeC: number): number {
  if (tempC < 26.7 || humidity < 40) {
    return Math.round(Math.max(tempC, feelsLikeC) * 10) / 10;
  }

  const T = (tempC * 9) / 5 + 32;
  const R = clamp(humidity, 0, 100);
  const hiF =
    -42.379 +
    2.04901523 * T +
    10.14333127 * R -
    0.22475541 * T * R -
    0.00683783 * T * T -
    0.05481717 * R * R +
    0.00122874 * T * T * R +
    0.00085282 * T * R * R -
    0.00000199 * T * T * R * R;

  const hiC = ((hiF - 32) * 5) / 9;
  return Math.round(Math.max(hiC, feelsLikeC) * 10) / 10;
}

/**
 * Calculates lunar phase name and approximate illumination percentage for a local date.
 */
function calculateLunarPhase(dateStr: string): { phase: string; illuminationPct: number } {
  const parsed = new Date(dateStr.replace(' ', 'T') + (dateStr.includes('Z') ? '' : 'Z'));
  const timestampMs = Number.isNaN(parsed.getTime()) ? Date.now() : parsed.getTime();

  // Reference known New Moon: 2000-01-06T18:14:00Z
  const knownNewMoonMs = Date.UTC(2000, 0, 6, 18, 14, 0);
  const synodicMonthDays = 29.53058867;
  const elapsedDays = (timestampMs - knownNewMoonMs) / (1000 * 60 * 60 * 24);
  const cyclePos = (((elapsedDays % synodicMonthDays) + synodicMonthDays) % synodicMonthDays) / synodicMonthDays;

  const illuminationPct = Math.round(((1 - Math.cos(2 * Math.PI * cyclePos)) / 2) * 100);

  let phase = 'New Moon';
  if (cyclePos < 0.03 || cyclePos >= 0.97) phase = 'New Moon';
  else if (cyclePos < 0.22) phase = 'Waxing Crescent';
  else if (cyclePos < 0.28) phase = 'First Quarter';
  else if (cyclePos < 0.47) phase = 'Waxing Gibbous';
  else if (cyclePos < 0.53) phase = 'Full Moon';
  else if (cyclePos < 0.72) phase = 'Waning Gibbous';
  else if (cyclePos < 0.78) phase = 'Last Quarter';
  else phase = 'Waning Crescent';

  return { phase, illuminationPct };
}

function scoreHourComfort(hour: WeatherHour, fallbackWind: number, aqiIndex: number | null): number {
  let score = 100;
  const temp = hour.temp_c;
  const rain = hour.chance_of_rain ?? 0;
  const uv = hour.uv ?? 0;
  const wind = hour.wind_kph ?? fallbackWind;
  const code = hour.condition?.code ?? 1000;

  // Ideal ambient comfort around 20–26°C
  if (temp < 10) score -= (10 - temp) * 4;
  else if (temp < 18) score -= (18 - temp) * 2;
  else if (temp > 34) score -= (temp - 34) * 6 + 18;
  else if (temp > 27) score -= (temp - 27) * 2.5;

  score -= rain * 0.65;
  if (STORM_CODES.has(code)) score -= 50;
  else if (HEAVY_RAIN_CODES.has(code)) score -= 40;
  else if (RAIN_CODES.has(code) || SNOW_CODES.has(code)) score -= 25;
  else if (FOG_CODES.has(code)) score -= 18;

  if (uv >= 8) score -= 15;
  else if (uv >= 6) score -= 8;

  if (wind > 35) score -= 22;
  else if (wind > 24) score -= 10;

  if (aqiIndex && aqiIndex >= 4) score -= 20;

  return clamp(Math.round(score), 0, 100);
}

/**
 * Analyzes live weather data and returns structured recommendations, warnings,
 * activity suitability scores, and yesterday comparison before the LLM responds.
 */
export function analyzeWeather(weather: WeatherPayload): WeatherAnalysis {
  const cur = weather.current;
  const loc = weather.location;
  const days = Array.isArray(weather.forecast?.forecastday) ? weather.forecast.forecastday : [];
  const today = days[0];
  const tomorrow = days[1];
  const todayHours = today?.hour ?? [];

  const tempC = Number(cur.temp_c ?? 0);
  const feelsLikeC = Number(cur.feelslike_c ?? tempC);
  const humidity = Number(cur.humidity ?? 50);
  const windKph = Number(cur.wind_kph ?? 0);
  const visKm = Number(cur.vis_km ?? 10);
  const currentUv = Number(cur.uv ?? 0);
  const peakUv = Math.max(
    currentUv,
    Number(today?.day?.uv_max ?? 0),
    ...todayHours.map((h) => Number(h.uv ?? 0))
  );
  const condCode = cur.condition?.code ?? 1000;
  const condText = cur.condition?.text || 'Unknown';
  const isStorm = STORM_CODES.has(condCode);
  const isRainNow = RAIN_CODES.has(condCode);
  const isHeavyRainNow = HEAVY_RAIN_CODES.has(condCode);
  const isFogNow = FOG_CODES.has(condCode);
  const isSnowNow = SNOW_CODES.has(condCode);

  const aqiIndex = typeof cur.air_quality?.['us-epa-index'] === 'number'
    ? cur.air_quality['us-epa-index']
    : null;
  const pm25 = typeof cur.air_quality?.pm2_5 === 'number'
    ? Math.round(cur.air_quality.pm2_5 * 10) / 10
    : null;

  const todayHigh = Number(today?.day?.maxtemp_c ?? tempC);
  const todayLow = Number(today?.day?.mintemp_c ?? tempC);
  const todayRainChance = Number(today?.day?.daily_chance_of_rain ?? 0);
  const todayPrecipMm = Number(today?.day?.precip_mm ?? 0);
  const tomorrowRainChance = Number(tomorrow?.day?.daily_chance_of_rain ?? 0);

  const localHourNum = Number((loc.localtime?.split(' ')[1] || '12:00').split(':')[0]) || 12;

  // Upcoming hours today (from current hour onward, fallback to full day if late night)
  const upcomingToday = todayHours.filter((h) => {
    const hNum = Number((h.time.split(' ')[1] || '00:00').split(':')[0]);
    return !Number.isNaN(hNum) && hNum >= localHourNum;
  });
  const candidateHours = upcomingToday.length >= 2 ? upcomingToday : todayHours;

  // 1. Best time to go outside (prefer daylight / early evening 6 AM – 8 PM if available)
  const daytimeCandidates = candidateHours.filter((h) => {
    const hNum = Number((h.time.split(' ')[1] || '00:00').split(':')[0]);
    return hNum >= 6 && hNum <= 20;
  });
  const bestPool = daytimeCandidates.length > 0 ? daytimeCandidates : candidateHours;

  let bestHour: WeatherHour | null = null;
  let bestHourScore = -1;
  for (const h of bestPool) {
    const s = scoreHourComfort(h, windKph, aqiIndex);
    if (s > bestHourScore) {
      bestHourScore = s;
      bestHour = h;
    }
  }

  let bestTimeOutside: WeatherAnalysis['best_time_outside'];
  if (bestHour) {
    const startIdx = todayHours.indexOf(bestHour);
    const endHour = todayHours[Math.min(todayHours.length - 1, Math.max(0, startIdx + 2))];
    const windowStr =
      endHour && endHour !== bestHour
        ? `${formatHourLabel(bestHour.time)} – ${formatHourLabel(endHour.time)}`
        : formatHourLabel(bestHour.time);
    const bestTemp = Math.round(bestHour.temp_c);
    const bestRain = Math.round(bestHour.chance_of_rain ?? 0);
    const reason =
      bestHourScore >= 70
        ? `Most comfortable temperature (${bestTemp}°C) with ${bestRain}% rain chance and lower UV stress.`
        : `Best available window (${bestTemp}°C, ${bestRain}% rain chance), though conditions are less than ideal.`;
    bestTimeOutside = {
      window: windowStr,
      temp_c: bestTemp,
      rain_chance_pct: bestRain,
      reason,
    };
  } else {
    bestTimeOutside = {
      window: 'Late afternoon or early morning',
      temp_c: Math.round(tempC),
      rain_chance_pct: Math.round(todayRainChance),
      reason: `Based on current ${Math.round(tempC)}°C conditions (${condText.toLowerCase()}).`,
    };
  }

  // 2. Umbrella recommendation
  const peakHourlyRain = candidateHours.reduce(
    (max, h) => Math.max(max, Math.round(h.chance_of_rain ?? 0)),
    Math.round(todayRainChance)
  );
  const peakRainHour = candidateHours.find(
    (h) => Math.round(h.chance_of_rain ?? 0) === peakHourlyRain && peakHourlyRain >= 30
  );
  let umbrellaRec: WeatherAnalysis['umbrella_recommendation'];
  if (isRainNow || isStorm || peakHourlyRain >= 55) {
    umbrellaRec = {
      needed: 'Yes',
      peak_rain_chance_pct: peakHourlyRain,
      reason: isRainNow || isStorm
        ? `Active ${condText.toLowerCase()} right now with ${peakHourlyRain}% peak rain chance.`
        : `High rain probability (${peakHourlyRain}%${peakRainHour ? ` around ${formatHourLabel(peakRainHour.time)}` : ''}).`,
    };
  } else if (peakHourlyRain >= 30) {
    umbrellaRec = {
      needed: 'Optional',
      peak_rain_chance_pct: peakHourlyRain,
      reason: `Moderate ${peakHourlyRain}% rain chance${peakRainHour ? ` near ${formatHourLabel(peakRainHour.time)}` : ''}; a compact umbrella is handy just in case.`,
    };
  } else {
    umbrellaRec = {
      needed: 'No',
      peak_rain_chance_pct: peakHourlyRain,
      reason: `Low rain chance (${peakHourlyRain}%) and ${condText.toLowerCase()} conditions.`,
    };
  }

  // 3. Clothing recommendation
  const items: string[] = [];
  if (feelsLikeC >= 30) {
    items.push('lightweight breathable cotton or linen', 'loose-fitting shirt', 'breathable footwear');
  } else if (feelsLikeC >= 22) {
    items.push('light breathable shirt or t-shirt', 'comfortable pants or shorts');
  } else if (feelsLikeC >= 15) {
    items.push('light long-sleeve top or thin jacket', 'comfortable trousers');
  } else if (feelsLikeC >= 8) {
    items.push('warm sweater or medium jacket', 'long pants', 'closed shoes');
  } else {
    items.push('insulated winter coat', 'warm base layers', 'scarf or gloves');
  }

  if (todayHigh - todayLow >= 9) {
    items.push('a light extra layer for the cooler evening/morning drop');
  }
  if (peakUv >= 6 && cur.is_day === 1) {
    items.push('sunglasses and SPF 30+ sunscreen');
  }
  if (umbrellaRec.needed === 'Yes') {
    items.push('waterproof footwear or light rain shell');
  }
  if (aqiIndex && aqiIndex >= 4) {
    items.push('an N95/KN95 mask for extended outdoor time');
  }

  const clothingRec = {
    summary: `Dress for feels-like ${Math.round(feelsLikeC)}°C (today ${Math.round(todayLow)}°C–${Math.round(todayHigh)}°C).`,
    items,
  };

  // 4–9. Activity suitability calculations
  const heatIndexC = calculateHeatIndexC(tempC, humidity, feelsLikeC);

  // 4. Football suitability
  let footballScore = 92;
  const footballNotes: string[] = [];
  if (isStorm) {
    footballScore = 5;
    footballNotes.push('thunderstorm lightning risk makes open-field play unsafe');
  } else if (isHeavyRainNow || peakHourlyRain >= 70) {
    footballScore -= 55;
    footballNotes.push(`heavy rain risk (${peakHourlyRain}%) makes the pitch slippery`);
  } else if (isRainNow || peakHourlyRain >= 40) {
    footballScore -= 25;
    footballNotes.push(`possible rain (${peakHourlyRain}%)`);
  }
  if (heatIndexC >= 36) {
    footballScore -= 40;
    footballNotes.push(`high heat index (${Math.round(heatIndexC)}°C) raises heat exhaustion risk`);
  } else if (heatIndexC >= 31) {
    footballScore -= 18;
    footballNotes.push(`warm and humid (${Math.round(heatIndexC)}°C heat index)—hydrate well`);
  } else if (tempC < 6) {
    footballScore -= 30;
    footballNotes.push(`cold temperature (${Math.round(tempC)}°C)`);
  }
  if (windKph > 32) {
    footballScore -= 20;
    footballNotes.push(`strong wind (${Math.round(windKph)} km/h)`);
  }
  if (aqiIndex && aqiIndex >= 4) {
    footballScore -= 35;
    footballNotes.push(`unhealthy air quality (PM2.5 ${pm25 ?? 'elevated'} µg/m³)`);
  }
  footballScore = clamp(footballScore, 0, 100);
  const footballRec: ActivityRecommendation = {
    rating: scoreToRating(footballScore),
    score: footballScore,
    reason:
      footballNotes.length > 0
        ? footballNotes.join('; ') + '.'
        : `Comfortable ${Math.round(tempC)}°C, light wind (${Math.round(windKph)} km/h), and low rain chance (${peakHourlyRain}%).`,
  };

  // 5. Cycling suitability
  let cyclingScore = 92;
  const cyclingNotes: string[] = [];
  if (isStorm) {
    cyclingScore = 5;
    cyclingNotes.push('thunderstorm makes cycling hazardous');
  } else if (isRainNow || peakHourlyRain >= 65) {
    cyclingScore -= 45;
    cyclingNotes.push(`wet roads and ${peakHourlyRain}% rain chance reduce traction`);
  } else if (peakHourlyRain >= 35) {
    cyclingScore -= 18;
    cyclingNotes.push(`chance of showers (${peakHourlyRain}%)`);
  }
  if (windKph >= 35) {
    cyclingScore -= 40;
    cyclingNotes.push(`strong crosswinds (${Math.round(windKph)} km/h)`);
  } else if (windKph >= 22) {
    cyclingScore -= 18;
    cyclingNotes.push(`breezy headwinds (${Math.round(windKph)} km/h)`);
  }
  if (visKm < 2 || isFogNow) {
    cyclingScore -= 35;
    cyclingNotes.push(`reduced visibility (${Math.round(visKm)} km)`);
  }
  if (heatIndexC >= 35) {
    cyclingScore -= 28;
    cyclingNotes.push(`high heat (${Math.round(heatIndexC)}°C heat index)`);
  }
  if (aqiIndex && aqiIndex >= 4) {
    cyclingScore -= 35;
    cyclingNotes.push('poor air quality for heavy cardio');
  }
  cyclingScore = clamp(cyclingScore, 0, 100);
  const cyclingRec: ActivityRecommendation = {
    rating: scoreToRating(cyclingScore),
    score: cyclingScore,
    reason:
      cyclingNotes.length > 0
        ? cyclingNotes.join('; ') + '.'
        : `Clear visibility (${Math.round(visKm)} km), manageable wind (${Math.round(windKph)} km/h), and dry conditions.`,
  };

  // 6. Running suitability
  let runningScore = 92;
  const runningNotes: string[] = [];
  if (isStorm) {
    runningScore = 5;
    runningNotes.push('unsafe during thunderstorms');
  } else if (isHeavyRainNow || peakHourlyRain >= 70) {
    runningScore -= 40;
    runningNotes.push(`likely rain (${peakHourlyRain}%)`);
  }
  if (heatIndexC >= 35) {
    runningScore -= 45;
    runningNotes.push(`high heat stress (${Math.round(heatIndexC)}°C heat index)—run early or late`);
  } else if (heatIndexC >= 29) {
    runningScore -= 20;
    runningNotes.push(`warm (${Math.round(tempC)}°C, ${humidity}% humidity)—pace slower and hydrate`);
  } else if (tempC < 2) {
    runningScore -= 28;
    runningNotes.push(`freezing chill (${Math.round(tempC)}°C)`);
  }
  if (aqiIndex && aqiIndex >= 4) {
    runningScore -= 45;
    runningNotes.push(`unhealthy air (US EPA ${aqiIndex}${pm25 !== null ? `, PM2.5 ${pm25} µg/m³` : ''})—consider indoor treadmill`);
  } else if (aqiIndex === 3) {
    runningScore -= 18;
    runningNotes.push('air quality may affect sensitive runners');
  }
  runningScore = clamp(runningScore, 0, 100);
  const runningRec: ActivityRecommendation = {
    rating: scoreToRating(runningScore),
    score: runningScore,
    reason:
      runningNotes.length > 0
        ? runningNotes.join('; ') + '.'
        : `Pleasant ${Math.round(tempC)}°C with ${humidity}% humidity and breathable air.`,
  };

  // 7. Picnic suitability
  let picnicScore = 92;
  const picnicNotes: string[] = [];
  if (isStorm || isRainNow || peakHourlyRain >= 55) {
    picnicScore -= 60;
    picnicNotes.push(`rain risk (${peakHourlyRain}%) threatens outdoor dining`);
  } else if (peakHourlyRain >= 30) {
    picnicScore -= 22;
    picnicNotes.push(`moderate rain chance (${peakHourlyRain}%)—pick a spot with shade/shelter`);
  }
  if (windKph >= 28) {
    picnicScore -= 30;
    picnicNotes.push(`gusty wind (${Math.round(windKph)} km/h)`);
  }
  if (heatIndexC >= 34) {
    picnicScore -= 32;
    picnicNotes.push(`very hot (${Math.round(heatIndexC)}°C heat index)—stick to shaded late afternoon`);
  } else if (tempC < 14) {
    picnicScore -= 30;
    picnicNotes.push(`chilly (${Math.round(tempC)}°C)`);
  }
  if (aqiIndex && aqiIndex >= 4) {
    picnicScore -= 25;
    picnicNotes.push('poor air quality');
  }
  picnicScore = clamp(picnicScore, 0, 100);
  const picnicRec: ActivityRecommendation = {
    rating: scoreToRating(picnicScore),
    score: picnicScore,
    reason:
      picnicNotes.length > 0
        ? picnicNotes.join('; ') + '.'
        : `Dry weather (${peakHourlyRain}% rain chance), ${Math.round(tempC)}°C, and gentle ${Math.round(windKph)} km/h breeze.`,
  };

  // 8. Flying kite suitability (wind sweet spot: 12–28 km/h)
  let kiteScore = 90;
  let kiteReason = '';
  if (isStorm) {
    kiteScore = 0;
    kiteReason = 'Never fly a kite during thunderstorm or lightning risk.';
  } else if (isRainNow || peakHourlyRain >= 60) {
    kiteScore = 15;
    kiteReason = `Rain (${peakHourlyRain}% chance) makes kite flying poor and unsafe near storms.`;
  } else if (windKph < 6) {
    kiteScore = 25;
    kiteReason = `Wind is too calm (${Math.round(windKph)} km/h); kites need at least ~10–12 km/h to stay aloft easily.`;
  } else if (windKph < 11) {
    kiteScore = 55;
    kiteReason = `Light breeze (${Math.round(windKph)} km/h)—only very lightweight kites will fly well.`;
  } else if (windKph <= 28) {
    kiteScore = 90;
    kiteReason = `Steady ${Math.round(windKph)} km/h wind is right in the ideal kite-flying range (12–28 km/h).`;
  } else if (windKph <= 38) {
    kiteScore = 50;
    kiteReason = `Strong wind (${Math.round(windKph)} km/h)—manageable only for sturdy kites with experienced handling.`;
  } else {
    kiteScore = 15;
    kiteReason = `Wind (${Math.round(windKph)} km/h) is too strong and gusty for safe kite flying.`;
  }
  const kiteRec: ActivityRecommendation = {
    rating: scoreToRating(kiteScore),
    score: kiteScore,
    reason: kiteReason,
  };

  // 9. Swimming suitability
  let swimScore = 88;
  const swimNotes: string[] = [];
  if (isStorm) {
    swimScore = 0;
    swimNotes.push('thunderstorm risk makes outdoor swimming unsafe');
  } else if (isHeavyRainNow || peakHourlyRain >= 65) {
    swimScore -= 45;
    swimNotes.push(`likely rain (${peakHourlyRain}%)`);
  }
  if (tempC < 18) {
    swimScore -= 60;
    swimNotes.push(`cool air temperature (${Math.round(tempC)}°C)—better suited for a heated indoor pool`);
  } else if (tempC < 24) {
    swimScore -= 25;
    swimNotes.push(`mild air (${Math.round(tempC)}°C)—may feel cool getting out of the water`);
  }
  if (peakUv >= 8 && cur.is_day === 1) {
    swimScore -= 12;
    swimNotes.push(`high UV (${Math.round(peakUv)})—use waterproof SPF sunscreen`);
  }
  if (windKph > 30) {
    swimScore -= 20;
    swimNotes.push(`strong wind (${Math.round(windKph)} km/h)`);
  }
  swimScore = clamp(swimScore, 0, 100);
  const swimRec: ActivityRecommendation = {
    rating: scoreToRating(swimScore),
    score: swimScore,
    reason:
      swimNotes.length > 0
        ? swimNotes.join('; ') + '.'
        : `Warm ${Math.round(tempC)}°C weather with low rain risk (${peakHourlyRain}%)—great for swimming.`,
  };

  // 10 & 11. Moon visibility & Stargazing suitability (tonight 8 PM – 11 PM)
  const nightHours = todayHours.filter((h) => {
    const hNum = Number((h.time.split(' ')[1] || '00:00').split(':')[0]);
    return hNum >= 20 && hNum <= 23;
  });
  const tonightCloudPct =
    nightHours.length > 0
      ? Math.round(
          nightHours.reduce(
            (sum, h) => sum + estimateCloudCover(h.condition?.code ?? condCode, h.cloud),
            0
          ) / nightHours.length
        )
      : estimateCloudCover(condCode, cur.cloud);
  const tonightRainPct =
    nightHours.length > 0
      ? Math.max(...nightHours.map((h) => Math.round(h.chance_of_rain ?? 0)))
      : Math.round(todayRainChance);

  const lunar = calculateLunarPhase(loc.localtime || today?.date || new Date().toISOString());

  let moonScore = 100 - tonightCloudPct * 0.85;
  if (tonightRainPct >= 50) moonScore -= 30;
  if (isFogNow || visKm < 3) moonScore -= 30;
  if (lunar.illuminationPct < 5) moonScore = Math.min(moonScore, 20);
  moonScore = clamp(Math.round(moonScore), 0, 100);

  const moonReason =
    lunar.illuminationPct < 5
      ? `Near ${lunar.phase} (${lunar.illuminationPct}% illuminated), so the moon will be barely visible even with ${tonightCloudPct}% cloud cover.`
      : tonightCloudPct <= 25 && visKm >= 5
        ? `Clear night skies (~${tonightCloudPct}% cloud cover) with a ${lunar.phase} (${lunar.illuminationPct}% lit) and ${Math.round(visKm)} km visibility.`
        : tonightCloudPct <= 60
          ? `Partly cloudy tonight (~${tonightCloudPct}% cloud cover); the ${lunar.phase} (${lunar.illuminationPct}% lit) should appear between breaks in the clouds.`
          : `Heavy cloud cover (~${tonightCloudPct}%${tonightRainPct >= 40 ? `, ${tonightRainPct}% rain chance` : ''}) will mostly obscure the ${lunar.phase}.`;

  const moonVisibility = {
    rating: scoreToRating(moonScore),
    lunar_phase: lunar.phase,
    illumination_pct: lunar.illuminationPct,
    tonight_cloud_cover_pct: tonightCloudPct,
    reason: moonReason,
  };

  let starScore = 100 - tonightCloudPct * 0.9;
  if (tonightRainPct >= 40) starScore -= 30;
  if (visKm < 4 || isFogNow) starScore -= 30;
  if (aqiIndex && aqiIndex >= 4) starScore -= 15;
  // Bright moon washes out fainter stars
  if (lunar.illuminationPct >= 80) starScore -= 18;
  starScore = clamp(Math.round(starScore), 0, 100);

  const starNotes: string[] = [];
  if (tonightCloudPct > 60) starNotes.push(`mostly cloudy skies (~${tonightCloudPct}% clouds)`);
  else if (tonightCloudPct > 30) starNotes.push(`partly cloudy (~${tonightCloudPct}% clouds)`);
  else starNotes.push(`clear skies (~${tonightCloudPct}% clouds)`);
  if (visKm < 5) starNotes.push(`hazy visibility (${Math.round(visKm)} km)`);
  if (lunar.illuminationPct >= 80) {
    starNotes.push(`bright ${lunar.phase} (${lunar.illuminationPct}% lit) may reduce faint star contrast`);
  }
  const stargazingRec: ActivityRecommendation = {
    rating: scoreToRating(starScore),
    score: starScore,
    reason: starNotes.join('; ') + '.',
  };

  // 12. Heat index warning
  let heatLevel: WarningLevel = 'None';
  let heatSummary = `No heat warning (heat index ${Math.round(heatIndexC)}°C).`;
  if (heatIndexC >= 41) {
    heatLevel = 'Extreme';
    heatSummary = `Extreme heat danger (${Math.round(heatIndexC)}°C heat index)—avoid strenuous outdoor activity and stay hydrated in shade or AC.`;
  } else if (heatIndexC >= 36) {
    heatLevel = 'Very High';
    heatSummary = `High heat stress (${Math.round(heatIndexC)}°C heat index)—limit midday sun exposure and drink plenty of water.`;
  } else if (heatIndexC >= 32) {
    heatLevel = 'High';
    heatSummary = `Heat caution (${Math.round(heatIndexC)}°C heat index)—take shade breaks and hydrate regularly.`;
  } else if (heatIndexC >= 29 && humidity >= 65) {
    heatLevel = 'Caution';
    heatSummary = `Muggy heat (${Math.round(heatIndexC)}°C heat index, ${humidity}% humidity)—stay hydrated if active outdoors.`;
  }
  const heatIndexWarning = {
    level: heatLevel,
    active: heatLevel !== 'None',
    heat_index_c: Math.round(heatIndexC),
    summary: heatSummary,
  };

  // 13. High UV warning
  let uvLevel: WarningLevel = 'None';
  let uvSummary = `Low UV exposure (current ${Math.round(currentUv)}, peak ${Math.round(peakUv)}).`;
  if (peakUv >= 11 || currentUv >= 11) {
    uvLevel = 'Extreme';
    uvSummary = `Extreme UV (peak ${Math.round(peakUv)})—avoid midday sun and use SPF 50+, hat, and sunglasses.`;
  } else if (peakUv >= 8 || currentUv >= 8) {
    uvLevel = 'Very High';
    uvSummary = `Very high UV (peak ${Math.round(peakUv)})—wear SPF 30–50+ sunscreen and seek shade between 10 AM and 4 PM.`;
  } else if (peakUv >= 6 || currentUv >= 6) {
    uvLevel = 'High';
    uvSummary = `High UV (peak ${Math.round(peakUv)})—apply sunscreen and wear sunglasses outdoors.`;
  } else if (peakUv >= 3) {
    uvLevel = 'Moderate';
    uvSummary = `Moderate UV (peak ${Math.round(peakUv)})—basic sun protection recommended around midday.`;
  }
  const highUvWarning = {
    level: uvLevel,
    active: peakUv >= 6 || currentUv >= 6,
    current_uv: Math.round(currentUv * 10) / 10,
    peak_uv: Math.round(peakUv * 10) / 10,
    summary: uvSummary,
  };

  // 14. Fog warning
  let fogLevel: WarningLevel = 'None';
  let fogSummary = `Clear visibility (${Math.round(visKm)} km); no fog warning.`;
  if (visKm < 1 || (isFogNow && visKm < 2)) {
    fogLevel = 'High';
    fogSummary = `Dense fog / very low visibility (${visKm} km)—drive slowly with low-beam headlights.`;
  } else if (isFogNow || visKm < 4) {
    fogLevel = 'Moderate';
    fogSummary = `Patchy fog or haze (${Math.round(visKm)} km visibility)—use caution on roads.`;
  }
  const fogWarning = {
    level: fogLevel,
    active: fogLevel !== 'None',
    visibility_km: Math.round(visKm * 10) / 10,
    summary: fogSummary,
  };

  // 15. AQI warning
  let aqiLevel: WarningLevel = 'None';
  let aqiSummary = 'Air quality is good.';
  if (aqiIndex === 6) {
    aqiLevel = 'Extreme';
    aqiSummary = `Hazardous air quality (US EPA 6${pm25 !== null ? `, PM2.5 ${pm25} µg/m³` : ''})—stay indoors with windows closed.`;
  } else if (aqiIndex === 5) {
    aqiLevel = 'Very High';
    aqiSummary = `Very unhealthy air quality (US EPA 5${pm25 !== null ? `, PM2.5 ${pm25} µg/m³` : ''})—avoid outdoor exertion.`;
  } else if (aqiIndex === 4) {
    aqiLevel = 'High';
    aqiSummary = `Unhealthy air quality (US EPA 4${pm25 !== null ? `, PM2.5 ${pm25} µg/m³` : ''})—limit prolonged outdoor exercise and consider a mask.`;
  } else if (aqiIndex === 3) {
    aqiLevel = 'Moderate';
    aqiSummary = `Unhealthy for sensitive groups (US EPA 3${pm25 !== null ? `, PM2.5 ${pm25} µg/m³` : ''})—sensitive individuals should limit intense outdoor activity.`;
  } else if (aqiIndex === 2) {
    aqiLevel = 'Caution';
    aqiSummary = `Moderate air quality (US EPA 2${pm25 !== null ? `, PM2.5 ${pm25} µg/m³` : ''})—acceptable for most people.`;
  } else if (aqiIndex === 1) {
    aqiLevel = 'None';
    aqiSummary = `Good air quality (US EPA 1${pm25 !== null ? `, PM2.5 ${pm25} µg/m³` : ''}).`;
  }
  const aqiWarning = {
    level: aqiLevel,
    active: aqiIndex !== null && aqiIndex >= 3,
    us_epa_index: aqiIndex,
    pm2_5: pm25,
    summary: aqiSummary,
  };

  // 16. Plant watering recommendation
  let plantWatering: WeatherAnalysis['plant_watering_recommendation'];
  if (isRainNow || todayPrecipMm >= 5 || peakHourlyRain >= 65) {
    plantWatering = {
      should_water: 'Skip',
      best_timing: 'Check soil tomorrow',
      reason: `Expected rainfall (${peakHourlyRain}% chance${todayPrecipMm > 0 ? `, ~${todayPrecipMm.toFixed(1)} mm` : ''}) should water outdoor plants naturally.`,
    };
  } else if (tomorrowRainChance >= 65 && tempC < 30) {
    plantWatering = {
      should_water: 'Light',
      best_timing: 'Early morning',
      reason: `Rain is likely tomorrow (${tomorrowRainChance}%), so water only dry potted plants lightly today.`,
    };
  } else if (tempC >= 30 || humidity < 45) {
    plantWatering = {
      should_water: 'Yes',
      best_timing: 'Early morning (before 8 AM) or after sunset',
      reason: `Warm, dry conditions (${Math.round(tempC)}°C, ${humidity}% humidity, ${peakHourlyRain}% rain chance) increase soil evaporation.`,
    };
  } else {
    plantWatering = {
      should_water: 'Yes',
      best_timing: 'Morning or late afternoon',
      reason: `Low rain chance (${peakHourlyRain}%) and moderate ${Math.round(tempC)}°C weather.`,
    };
  }

  // 17. Laundry recommendation
  let laundryRec: WeatherAnalysis['laundry_recommendation'];
  if (isRainNow || isStorm || peakHourlyRain >= 50) {
    laundryRec = {
      outdoor_drying: 'Dry indoors',
      reason: `Rain probability is ${peakHourlyRain}%—clothes hung outside risk getting wet.`,
    };
  } else if (humidity >= 80) {
    laundryRec = {
      outdoor_drying: 'Slow',
      reason: `High humidity (${humidity}%) will make outdoor line-drying slow even without rain.`,
    };
  } else if (tempC >= 24 && humidity <= 65 && estimateCloudCover(condCode, cur.cloud) <= 50) {
    laundryRec = {
      outdoor_drying: 'Ideal',
      reason: `Warm (${Math.round(tempC)}°C), low rain chance (${peakHourlyRain}%), and comfortable ${humidity}% humidity will dry laundry quickly outdoors.`,
    };
  } else {
    laundryRec = {
      outdoor_drying: 'Good',
      reason: `Low rain risk (${peakHourlyRain}%) and ${Math.round(windKph)} km/h breeze allow outdoor drying.`,
    };
  }

  // 18. Outdoor vs indoor recommendation
  let outdoorVsIndoor: WeatherAnalysis['outdoor_vs_indoor_recommendation'];
  if (
    isStorm ||
    isHeavyRainNow ||
    isSnowNow ||
    heatIndexC >= 41 ||
    (aqiIndex !== null && aqiIndex >= 5) ||
    visKm < 1
  ) {
    const hazards: string[] = [];
    if (isStorm) hazards.push('thunderstorm');
    if (isHeavyRainNow) hazards.push('heavy rain');
    if (heatIndexC >= 41) hazards.push(`extreme heat (${Math.round(heatIndexC)}°C)`);
    if (aqiIndex !== null && aqiIndex >= 5) hazards.push(`very poor air quality (US EPA ${aqiIndex})`);
    if (visKm < 1) hazards.push('dense fog');
    outdoorVsIndoor = {
      verdict: 'Indoor',
      reason: `Stay indoors for now due to ${hazards.join(', ')}.`,
    };
  } else if (
    isRainNow ||
    peakHourlyRain >= 50 ||
    heatIndexWarning.active ||
    highUvWarning.active ||
    fogWarning.active ||
    aqiWarning.active
  ) {
    const precautions: string[] = [];
    if (isRainNow || peakHourlyRain >= 50) precautions.push('carry an umbrella');
    if (heatIndexWarning.active) precautions.push('hydrate and take shade breaks');
    if (highUvWarning.active) precautions.push('use sunscreen');
    if (aqiWarning.active) precautions.push('limit intense exertion outdoors');
    if (fogWarning.active) precautions.push('watch for reduced visibility');
    outdoorVsIndoor = {
      verdict: 'Outdoor with precautions',
      reason: `Going outside is fine (best around ${bestTimeOutside.window}), just ${precautions.join(', ')}.`,
    };
  } else {
    outdoorVsIndoor = {
      verdict: 'Outdoor',
      reason: `Pleasant live weather (${Math.round(tempC)}°C, ${condText.toLowerCase()}, ${peakHourlyRain}% rain chance)—great time to be outside.`,
    };
  }

  // 19. Yesterday vs Today comparison
  let yesterdayComparison: WeatherAnalysis['yesterday_comparison'];
  if (weather.yesterday) {
    const y = weather.yesterday;
    const highDiff = Math.round((todayHigh - y.maxtemp_c) * 10) / 10;
    const lowDiff = Math.round((todayLow - y.mintemp_c) * 10) / 10;
    const highDir =
      Math.abs(highDiff) < 0.5
        ? 'about the same high as yesterday'
        : highDiff > 0
          ? `${Math.abs(highDiff).toFixed(1)}°C warmer than yesterday's high`
          : `${Math.abs(highDiff).toFixed(1)}°C cooler than yesterday's high`;

    yesterdayComparison = {
      available: true,
      high_diff_c: highDiff,
      low_diff_c: lowDiff,
      summary:
        `Yesterday (${y.date}) was ${y.condition.text.toLowerCase()} with High ${Math.round(y.maxtemp_c)}°C / Low ${Math.round(y.mintemp_c)}°C` +
        ` (${y.daily_chance_of_rain}% rain chance). Today is ${condText.toLowerCase()} with High ${Math.round(todayHigh)}°C / Low ${Math.round(todayLow)}°C — ${highDir}.`,
    };
  } else {
    yesterdayComparison = {
      available: false,
      summary: 'Yesterday comparison data is unavailable for this location.',
    };
  }

  return {
    location: `${loc.name}${loc.country ? `, ${loc.country}` : ''}`,
    observed_at: loc.localtime || '',
    best_time_outside: bestTimeOutside,
    umbrella_recommendation: umbrellaRec,
    clothing_recommendation: clothingRec,
    football_suitability: footballRec,
    cycling_suitability: cyclingRec,
    running_suitability: runningRec,
    picnic_suitability: picnicRec,
    flying_kite_suitability: kiteRec,
    swimming_suitability: swimRec,
    moon_visibility: moonVisibility,
    stargazing_suitability: stargazingRec,
    heat_index_warning: heatIndexWarning,
    high_uv_warning: highUvWarning,
    fog_warning: fogWarning,
    aqi_warning: aqiWarning,
    plant_watering_recommendation: plantWatering,
    laundry_recommendation: laundryRec,
    outdoor_vs_indoor_recommendation: outdoorVsIndoor,
    yesterday_comparison: yesterdayComparison,
  };
}
