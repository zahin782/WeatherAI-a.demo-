import React from 'react';
import { 
  Wind, Droplets, Eye, Gauge, Sun, Sunset, MapPin, 
  Search, LocateFixed, Moon, Sparkles, Thermometer, 
  CloudRain, Activity, CloudFog, CloudLightning,
  Umbrella, Navigation
} from "lucide-react";

export default function Dashboard() {
  return (
    <div className="weather-dashboard min-h-[100dvh] w-full text-[#F0F4FF] selection:bg-[#5B8DEF]/30">
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@200;300;400;500;600;700&family=Space+Mono:wght@400;700&display=swap');

        .weather-dashboard {
          --bg: #070B14;
          --text-primary: #F0F4FF;
          --text-muted: rgba(240, 244, 255, 0.45);
          --accent: #5B8DEF;
          --accent-secondary: #A78BFA;
          
          font-family: 'Outfit', sans-serif;
          background-color: var(--bg);
          background-image: 
            radial-gradient(circle at 15% 50%, rgba(91, 141, 239, 0.04), transparent 50%),
            radial-gradient(circle at 85% 30%, rgba(167, 139, 250, 0.04), transparent 50%);
        }

        .glass-panel {
          background: rgba(255, 255, 255, 0.03);
          backdrop-filter: blur(24px) saturate(180%);
          -webkit-backdrop-filter: blur(24px) saturate(180%);
          border: 1px solid rgba(255, 255, 255, 0.06);
          border-radius: 24px;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.04);
          transition: all 400ms cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .glass-panel.hoverable:hover {
          background: rgba(255, 255, 255, 0.05);
          transform: translateY(-4px) scale(1.01);
          border-color: rgba(91, 141, 239, 0.2);
          box-shadow: 0 16px 40px rgba(91, 141, 239, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.1);
        }

        .hero-panel {
          background: linear-gradient(135deg, #0F2557 0%, #1A1040 50%, #0D0D1A 100%);
          border: 1px solid rgba(255, 255, 255, 0.10);
          position: relative;
          overflow: hidden;
        }

        .hero-panel::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0; bottom: 0;
          background: radial-gradient(circle at 60% 0%, rgba(91, 141, 239, 0.2), transparent 50%);
          pointer-events: none;
        }

        .logo-text {
          font-family: 'Space Mono', monospace;
          letter-spacing: -0.04em;
        }

        .temp-text {
          font-size: clamp(5rem, 10vw, 7.5rem);
          font-weight: 200;
          letter-spacing: -0.04em;
          line-height: 1;
        }

        .label-text {
          font-size: 0.65rem;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: var(--text-muted);
          font-weight: 600;
        }

        .glass-pill {
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 9999px;
          backdrop-filter: blur(12px);
          transition: all 300ms ease;
        }
        
        .glass-pill:focus-within, .glass-pill:hover {
          background: rgba(255, 255, 255, 0.08);
          border-color: rgba(255, 255, 255, 0.15);
        }

        /* Animations */
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        @keyframes pulse-glow {
          0%, 100% { filter: drop-shadow(0 0 15px rgba(91,141,239,0.3)); }
          50% { filter: drop-shadow(0 0 35px rgba(91,141,239,0.6)); }
        }

        @keyframes float {
          0%, 100% { transform: translateX(0) translateY(0); }
          50% { transform: translateX(8px) translateY(-4px); }
        }

        @keyframes fade-in-up {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .animate-spin-slow { animation: spin-slow 20s linear infinite; }
        .animate-pulse-glow { animation: pulse-glow 4s ease-in-out infinite; }
        .animate-float { animation: float 6s ease-in-out infinite; }
        
        .stagger-1 { animation: fade-in-up 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) 0.0s forwards; opacity: 0; }
        .stagger-2 { animation: fade-in-up 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) 0.1s forwards; opacity: 0; }
        .stagger-3 { animation: fade-in-up 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) 0.15s forwards; opacity: 0; }
        .stagger-4 { animation: fade-in-up 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) 0.2s forwards; opacity: 0; }
        .stagger-5 { animation: fade-in-up 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) 0.25s forwards; opacity: 0; }
        .stagger-6 { animation: fade-in-up 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) 0.3s forwards; opacity: 0; }

        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}} />

      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass-panel rounded-none border-t-0 border-l-0 border-r-0 border-b border-white/5 bg-[#070B14]/60 h-16 flex items-center justify-between px-6 lg:px-10">
        <div className="flex items-center gap-3">
          <div className="grid grid-cols-2 gap-[2px] w-5 h-5 text-[#F0F4FF] opacity-90">
            <div className="bg-current rounded-full w-full h-full"></div>
            <div className="bg-current rounded-full w-full h-full opacity-40"></div>
            <div className="bg-current rounded-full w-full h-full opacity-40"></div>
            <div className="bg-current rounded-full w-full h-full"></div>
          </div>
          <span className="logo-text text-lg font-bold tracking-tight text-white hidden sm:block">WeatherWise<span className="text-[#5B8DEF] font-normal">.ai</span></span>
        </div>

        <div className="flex-1 max-w-md mx-4">
          <div className="glass-pill flex items-center h-10 px-4 w-full">
            <Search className="w-4 h-4 text-white/40 mr-3" />
            <input 
              type="text" 
              placeholder="Search city..." 
              className="bg-transparent border-none outline-none text-sm text-white placeholder:text-white/30 w-full font-medium"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <button className="w-10 h-10 rounded-full glass-pill flex items-center justify-center text-white/70 hover:text-white group">
            <LocateFixed className="w-4 h-4 group-hover:scale-110 transition-transform duration-300" />
          </button>
          <button className="w-10 h-10 rounded-full glass-pill flex items-center justify-center text-white/70 hover:text-white group hidden sm:flex">
            <Sun className="w-4 h-4 group-hover:rotate-45 transition-transform duration-500" />
          </button>
          <button className="h-10 px-4 rounded-full glass-pill flex items-center gap-2 text-white/90 hover:text-white hover:border-[#5B8DEF]/50 hover:shadow-[0_0_15px_rgba(91,141,239,0.2)] transition-all duration-300">
            <Sparkles className="w-4 h-4 text-[#5B8DEF]" />
            <span className="text-sm font-medium hidden sm:block">Weather AI</span>
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pt-24 pb-12 px-4 sm:px-6 lg:px-10 max-w-7xl mx-auto flex flex-col gap-6">
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Column: Hero (Spans 5 cols on lg) */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="glass-panel hoverable hero-panel p-8 sm:p-10 flex flex-col justify-between min-h-[420px] stagger-1">
              <div className="flex justify-between items-start z-10">
                <div>
                  <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-1 text-white">Tokyo</h1>
                  <p className="text-white/60 font-medium text-lg flex items-center gap-1.5">
                    <MapPin className="w-4 h-4" /> Japan
                  </p>
                </div>
                <div className="text-right">
                  <div className="label-text mb-1">Today, 2:43 PM</div>
                </div>
              </div>

              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 pointer-events-none opacity-90 mix-blend-screen flex items-center justify-center">
                <div className="relative w-full h-full animate-float">
                  <Sun className="w-32 h-32 text-yellow-300 absolute top-4 right-8 animate-spin-slow animate-pulse-glow" strokeWidth={1} />
                  <CloudFog className="w-40 h-40 text-white/90 absolute bottom-8 left-4 backdrop-blur-sm" strokeWidth={1} fill="currentColor" fillOpacity={0.2} />
                </div>
              </div>

              <div className="z-10 mt-auto">
                <div className="temp-text animate-pulse-glow text-white tracking-tighter">24°</div>
                <div className="flex items-baseline gap-4 mt-2">
                  <h2 className="text-2xl font-semibold">Partly Cloudy</h2>
                  <span className="text-white/50 text-sm font-medium">Feels like 22°C</span>
                </div>
              </div>
            </div>

            {/* 7-Day Forecast */}
            <div className="glass-panel hoverable p-6 stagger-3 flex-1">
              <div className="flex items-center justify-between mb-6">
                <h3 className="label-text flex items-center gap-2"><Navigation className="w-3.5 h-3.5" /> 7-Day Forecast</h3>
              </div>
              <div className="flex flex-col gap-4">
                {[
                  { day: 'Today', icon: CloudRain, min: 18, max: 24, pop: 40 },
                  { day: 'Tue', icon: Sun, min: 19, max: 26, pop: 0 },
                  { day: 'Wed', icon: CloudLightning, min: 20, max: 25, pop: 80 },
                  { day: 'Thu', icon: CloudFog, min: 17, max: 22, pop: 10 },
                  { day: 'Fri', icon: Sun, min: 18, max: 27, pop: 0 },
                  { day: 'Sat', icon: Sun, min: 20, max: 29, pop: 0 },
                  { day: 'Sun', icon: CloudFog, min: 19, max: 26, pop: 20 },
                ].map((item, i) => (
                  <div key={item.day} className="flex items-center gap-4 group cursor-pointer">
                    <span className={`w-12 text-sm font-medium ${item.day === 'Today' ? 'text-white' : 'text-white/60 group-hover:text-white transition-colors'}`}>{item.day}</span>
                    <item.icon className="w-5 h-5 text-white/70" strokeWidth={1.5} />
                    <div className="flex-1 flex items-center gap-3">
                      <span className="text-white/50 text-xs w-5 text-right">{item.min}°</span>
                      <div className="h-1.5 flex-1 bg-white/5 rounded-full overflow-hidden relative">
                        <div 
                          className="absolute h-full rounded-full bg-gradient-to-r from-[#5B8DEF]/40 to-[#A78BFA]/80"
                          style={{ 
                            left: `${(item.min - 15) * 5}%`, 
                            right: `${100 - ((item.max - 15) * 5)}%` 
                          }}
                        />
                      </div>
                      <span className="text-white/90 text-xs w-5 font-medium">{item.max}°</span>
                    </div>
                    <div className="w-10 text-right text-xs text-[#5B8DEF]/80 font-medium">
                      {item.pop > 0 ? `${item.pop}%` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Info Grid & 24h (Spans 7 cols on lg) */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            
            {/* 24-Hour Forecast */}
            <div className="glass-panel hoverable p-6 stagger-2">
              <div className="flex items-center justify-between mb-6">
                <h3 className="label-text flex items-center gap-2"><Activity className="w-3.5 h-3.5" /> 24-Hour Forecast</h3>
              </div>
              <div className="flex overflow-x-auto hide-scrollbar gap-4 pb-2 -mx-2 px-2 mask-linear">
                {[
                  { time: 'Now', temp: 24, icon: CloudFog, active: true },
                  { time: '3 PM', temp: 24, icon: Sun },
                  { time: '4 PM', temp: 23, icon: Sun },
                  { time: '5 PM', temp: 22, icon: CloudFog },
                  { time: '6 PM', temp: 20, icon: CloudRain },
                  { time: '7 PM', temp: 19, icon: CloudRain },
                  { time: '8 PM', temp: 19, icon: Moon },
                  { time: '9 PM', temp: 18, icon: Moon },
                  { time: '10 PM', temp: 18, icon: CloudFog },
                  { time: '11 PM', temp: 17, icon: Moon },
                ].map((item, i) => (
                  <div 
                    key={i} 
                    className={`flex flex-col items-center gap-3 min-w-[72px] p-3 rounded-2xl transition-all duration-300 ${
                      item.active 
                        ? 'bg-white/10 border border-white/20 shadow-[0_4px_20px_rgba(255,255,255,0.05)] scale-105' 
                        : 'hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <span className={`text-xs font-semibold ${item.active ? 'text-white' : 'text-white/60'}`}>{item.time}</span>
                    <item.icon className={`w-6 h-6 ${item.active ? 'text-white' : 'text-white/70'}`} strokeWidth={1.5} />
                    <span className={`text-base font-medium ${item.active ? 'text-white' : 'text-white/90'}`}>{item.temp}°</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 3x3 Info Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6 stagger-4">
              {/* Humidity */}
              <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-white/50">
                  <Droplets className="w-4 h-4" />
                  <span className="label-text">Humidity</span>
                </div>
                <div>
                  <div className="text-3xl font-semibold mb-1">68<span className="text-xl text-white/50">%</span></div>
                  <div className="text-xs text-white/50 mt-2">Dew point is 18°</div>
                </div>
                <div className="mt-auto h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-[#5B8DEF] w-[68%] rounded-full shadow-[0_0_10px_rgba(91,141,239,0.5)]"></div>
                </div>
              </div>

              {/* Wind Speed */}
              <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-white/50">
                  <Wind className="w-4 h-4" />
                  <span className="label-text">Wind</span>
                </div>
                <div>
                  <div className="text-3xl font-semibold mb-1">14<span className="text-xl text-white/50"> km/h</span></div>
                  <div className="text-xs text-white/50 mt-2">Direction: NW</div>
                </div>
                <div className="mt-auto flex items-center justify-center h-12 w-12 rounded-full border border-white/10 mx-auto relative">
                  <div className="absolute inset-2 border border-white/5 rounded-full"></div>
                  <Navigation className="w-4 h-4 text-[#A78BFA] transform -rotate-45" fill="currentColor" />
                </div>
              </div>

              {/* Rain Probability */}
              <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-white/50">
                  <Umbrella className="w-4 h-4" />
                  <span className="label-text">Rain Prob.</span>
                </div>
                <div>
                  <div className="text-3xl font-semibold mb-1">35<span className="text-xl text-white/50">%</span></div>
                  <div className="text-xs text-white/50 mt-2">Slight chance later</div>
                </div>
                <div className="mt-auto h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-white/80 w-[35%] rounded-full"></div>
                </div>
              </div>

              {/* Pressure */}
              <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-white/50">
                  <Gauge className="w-4 h-4" />
                  <span className="label-text">Pressure</span>
                </div>
                <div>
                  <div className="text-3xl font-semibold mb-1">1013<span className="text-xl text-white/50"> hPa</span></div>
                  <div className="text-xs text-white/50 mt-2 text-emerald-400/80">Normal</div>
                </div>
              </div>

              {/* Visibility */}
              <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-white/50">
                  <Eye className="w-4 h-4" />
                  <span className="label-text">Visibility</span>
                </div>
                <div>
                  <div className="text-3xl font-semibold mb-1">10<span className="text-xl text-white/50"> km</span></div>
                  <div className="text-xs text-white/50 mt-2">Perfectly clear view</div>
                </div>
              </div>

              {/* UV Index */}
              <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-white/50">
                  <Sun className="w-4 h-4" />
                  <span className="label-text">UV Index</span>
                </div>
                <div>
                  <div className="text-3xl font-semibold mb-1">3</div>
                  <div className="text-xs text-yellow-400/80 mt-2">Moderate</div>
                </div>
                <div className="mt-auto h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-green-400 via-yellow-400 to-red-500 w-[30%] rounded-full"></div>
                </div>
              </div>

              {/* AQI */}
              <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-white/50">
                  <Activity className="w-4 h-4" />
                  <span className="label-text">Air Quality</span>
                </div>
                <div>
                  <div className="text-3xl font-semibold mb-1">42</div>
                  <div className="text-xs text-emerald-400/80 mt-2">Good • Healthy</div>
                </div>
                <div className="mt-auto h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-400 w-[15%] rounded-full shadow-[0_0_8px_rgba(52,211,153,0.5)]"></div>
                </div>
              </div>

              {/* Sunrise */}
              <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-white/50">
                  <Sun className="w-4 h-4" />
                  <span className="label-text">Sunrise</span>
                </div>
                <div className="mt-2">
                  <div className="text-3xl font-semibold mb-1">5:43<span className="text-xl text-white/50"> AM</span></div>
                  <div className="text-xs text-white/50 mt-2">Sunset: 7:21 PM</div>
                </div>
              </div>

              {/* Sunset */}
              <div className="glass-panel hoverable p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-white/50">
                  <Sunset className="w-4 h-4" />
                  <span className="label-text">Sunset</span>
                </div>
                <div className="mt-2">
                  <div className="text-3xl font-semibold mb-1">7:21<span className="text-xl text-white/50"> PM</span></div>
                  <div className="text-xs text-white/50 mt-2">Sunrise: 5:43 AM</div>
                </div>
              </div>

            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
