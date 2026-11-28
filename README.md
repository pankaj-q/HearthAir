<div align="center">
  <img src="public/apple-touch-icon.png" alt="HearthAir logo" width="76" height="76" />
  <h1>HearthAir</h1>
  <p><strong>A calm, practical assistant helping families navigate winter smog with low-emission routines, evidence-based indoor air hacks, and transparent impact insights.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/React-19-245444?style=flat-square" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5-1D4E89?style=flat-square" alt="TypeScript" />
    <img src="https://img.shields.io/badge/API-Hono%20%2B%20Node%2024-245444?style=flat-square" alt="Hono + Node 24" />
    <img src="https://img.shields.io/badge/Database-SQLite%20WAL-1D4E89?style=flat-square" alt="SQLite WAL" />
  </p>
</div>

---

## Screenshots

### Daily Smog Briefing, Ventilation Window & 24-Hour Curve
Real-time city PM2.5, US AQI, and NO₂ readings paired with household context, mask guidance, and an interactive 24-hour curve highlighting the cleanest daytime ventilation window.

![HearthAir Daily Smog Briefing and 24-Hour Curve](docs/images/briefing-overview.jpg)

### Low-Emission Routines & Family Smog Advisor
Actionable morning, midday, and evening swaps ranked for your home setup alongside a grounded Family Smog Advisor that works out of the box locally or with optional Gemini 4 Hydrogen enhancement.

![HearthAir Low-Emission Daily Routines and Family Smog Advisor](docs/images/routines-advisor.jpg)

---

## Core Features

- **Daily Smog Briefing & Safe Ventilation Window**
  - Connects to the free, keyless [Open-Meteo Air Quality & Geocoding APIs](https://open-meteo.com/) with curated winter-smog benchmark cities (`Delhi`, `Lahore`, `Salt Lake City`, `Milan`, `Krakow`, `London`).
  - Identifies the cleanest 2-hour daytime dispersion window and advises when to keep windows sealed.
- **Tailored Low-Emission Routines**
  - Prioritizes practical swaps (school-run trip chaining, cabin recirculation, lidded back-burner cooking, pausing wood fires on inversion days) based on your children, respiratory sensitivity, heating source, and commute mode.
- **Indoor Air Hacks Lab**
  - Filterable by **Zero-Cost** vs. **Low-Cost** and **Room Focus** (`Bedroom`, `Kitchen`, `Entryway`, `Commute`) with step-by-step instructions (including DIY Corsi-Rosenthal boxes, single-room clean-air sleep zones, and damp microfiber cleaning).
- **Clear Impact Insights**
  - Transparent diminishing-returns math comparing outdoor ambient PM2.5 vs. estimated indoor PM2.5 against the **WHO 24h target (`15 µg/m³`)**, plus weekly `CO₂e` and particulate smoke avoided.
- **Family Smog Advisor**
  - Works immediately with a zero-latency deterministic reasoning engine (`shared/assistantEngine.ts`) grounded in your live AQI and home profile—and upgrades automatically to **Gemini 4 Hydrogen** (`@google/genai`) when `GEMINI_API_KEY` is configured.

---

## Tech Stack & Why

| Layer | Technology | Why |
|---|---|---|
| **Frontend** | Vite + React 19 + TypeScript + Tailwind CSS v4 | Sub-second HMR, clean component modularity, and a restrained Warm Alabaster + Botanical Pine + Mineral Blue UI |
| **Backend API** | Hono on Node 24 (`@hono/node-server`) | Lightweight TypeScript-native stateless API sharing domain contracts directly with the client |
| **Database** | Node 24 built-in `node:sqlite` (`WAL` mode) | Zero-dependency relational SQL with foreign keys and composite indexes; repository interfaces swap cleanly to PostgreSQL |
| **Testing** | Vitest | Fast unit and HTTP integration coverage across domain math, caching, rate limiting, and API routes |

---

## System Design (Ready for ~1,000+ Households)

Designed to stay simple on one node today while keeping clean boundaries for horizontal scaling later (see [docs/SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md)):

```text
Client (React) ──▶ Hono API (Stateless)
                      ├── Secure Headers + CORS + 16 KB Body Limit
                      ├── Tiered Rate Limiter (TCP IP / Trust-Proxy aware)
                      ├── SWR LRU Cache + Singleflight Coalescer (10 callers = 1 upstream fetch)
                      ├── Circuit Breakers (Open-Meteo + optional Gemini 4 Hydrogen)
                      └── SQLite WAL Repositories (households, air_snapshots, routine_logs, hack_adoptions, assistant_messages)
```

- **Caching & Singleflight:** `5 min` fresh TTL + `60 min` stale-while-revalidate + coordinate grid quantization + in-flight deduplication.
- **Rate Limiting:** Tiered sliding-window limits protecting `/api/v1/assistant` (`20/min`) separately from read endpoints (`120/min`).
- **Load-Balancer Probes:** `GET /api/v1/health/live` and `GET /api/v1/health/ready` report DB journal mode, cache hit/coalesce stats, and circuit-breaker states.

---

## Quick Start

### 1. Install dependencies
```sh
npm install
```

### 2. Optional environment configuration
```sh
cp .env.example .env
# Optional: add GEMINI_API_KEY=... in .env to enable live Gemini 4 Hydrogen replies
```

### 3. Start development servers (API + Frontend)
```sh
npm run dev
```
Open **[http://localhost:5173/](http://localhost:5173/)** in your browser (`Hono API` runs on `http://localhost:8787`).

### 4. Run checks & production build
```sh
npm run typecheck
npm test
npm run build
npm start
```

---

## Project Structure

```text
├── docs/
│   ├── SYSTEM_DESIGN.md          # Scaling path (Cache, Rate Limiter, DB, LB topology)
│   └── images/                   # README screenshots
├── public/                       # Square favicon and touch icon assets
├── shared/                       # Pure TypeScript domain engine (Client + Server)
│   ├── aqi.ts                    # Severity tiers, 24h curve, ventilation window
│   ├── assistantEngine.ts        # Deterministic grounded Smog Advisor
│   ├── impactCalculator.ts       # Indoor exposure drop & CO2e/PM savings
│   ├── indoorHacks.ts            # Budget & room-filterable indoor air hacks
│   ├── routines.ts               # Household-tailored low-emission routines
│   └── types.ts                  # Shared domain & API DTO contracts
├── server/                       # Stateless Hono API
│   ├── db/                       # schema.sql, SQLite WAL client, repositories
│   ├── infra/                    # SWR + Singleflight cache, rate limiter, circuit breaker
│   ├── routes/                   # health, airQuality, family, assistant endpoints
│   └── services/                 # Open-Meteo & optional @google/genai adapters
├── src/                          # React 19 + Tailwind CSS v4 frontend
│   ├── api/                      # Typed API client with X-Household-Id persistence
│   ├── components/               # Briefing, Routines, Hacks, Impact, Advisor, Dialogs
│   └── hooks/                    # State orchestration hook
└── tests/                        # Vitest suites (health, infra, domain, API)
```

---

## Key API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v1/health/live` | Process liveness probe |
| `GET` | `/api/v1/health/ready` | DB, cache, and circuit-breaker readiness probe |
| `GET` | `/api/v1/air-quality?city=Delhi` | Cached + coalesced air snapshot (`X-Cache`, `ETag`) |
| `GET` | `/api/v1/air-quality/cities?q=...` | Preset & geocoded city search |
| `GET` | `/api/v1/family/state` | Household profile, tailored routines, hacks & impact |
| `PUT` | `/api/v1/family/profile` | Update household setup |
| `POST` | `/api/v1/family/routines/:id/toggle` | Toggle daily routine completion |
| `POST` | `/api/v1/family/hacks/:id/toggle` | Enable/disable an indoor air hack |
| `POST` | `/api/v1/assistant` | Rate-limited contextual smog advice |
| `DELETE` | `/api/v1/assistant/history` | Clear conversation history |

---

<p align="center">
  <sub>Practical air-quality guidance only — follow your clinician's advice for respiratory conditions. Air quality data by <a href="https://open-meteo.com/">Open-Meteo</a>.</sub>
</p>
