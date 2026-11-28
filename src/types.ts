export interface WeatherCondition {
  text: string;
  code: number;
}

export interface WeatherHour {
  time: string;
  temp_c: number;
  is_day: number;
  chance_of_rain?: number;
  cloud?: number;
  wind_kph?: number;
  uv?: number;
  condition: WeatherCondition;
}

export interface WeatherForecastDay {
  date: string;
  day: {
    maxtemp_c: number;
    mintemp_c: number;
    daily_chance_of_rain: number;
    precip_mm?: number;
    uv_max?: number;
    condition: WeatherCondition;
  };
  astro: {
    sunrise: string;
    sunset: string;
  };
  hour: WeatherHour[];
}

export interface WeatherYesterdaySummary {
  date: string;
  maxtemp_c: number;
  mintemp_c: number;
  daily_chance_of_rain: number;
  precip_mm?: number;
  condition: WeatherCondition;
}

export interface WeatherPayload {
  location: {
    name: string;
    country: string;
    localtime: string;
    lat?: number;
    lon?: number;
  };
  current: {
    temp_c: number;
    feelslike_c: number;
    is_day: number;
    condition: WeatherCondition;
    humidity: number;
    wind_kph: number;
    wind_dir: string;
    pressure_mb: number;
    vis_km: number;
    uv: number;
    cloud?: number;
    air_quality?: {
      'us-epa-index'?: number;
      pm2_5?: number;
    };
  };
  yesterday?: WeatherYesterdaySummary;
  forecast: {
    forecastday: WeatherForecastDay[];
  };
}

export interface ChatHistoryEntry {
  role?: string;
  content?: string;
  parts?: Array<{ text?: string }>;
}
