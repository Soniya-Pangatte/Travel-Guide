# RoveIndia AI — Intelligent India Travel Discovery & Itinerary Platform

**RoveIndia AI** is a full-stack MERN + OpenAI travel intelligence web application designed to turn fragmented India travel research into database-grounded, budget-aware, geospatially mapped itineraries with community reviews, traveler photography, trip sharing, and role-based moderation.

---

## Problem Statement

Generic LLM travel planners frequently hallucinate attractions, omit real regional pricing in INR, lack live geospatial routing context, and disconnect trip planning from community feedback. **RoveIndia AI** solves this by grounding every OpenAI (`gpt-4o-mini`) itinerary and conversational reply directly against real MongoDB records, enforcing budget and schema validation, and connecting itineraries directly with Leaflet/OpenStreetMap routing, OpenWeatherMap forecasts, PDF exports, and full MERN persistence.

---

## Key Features

### Discovery & Geospatial Travel Intelligence
- **State, Place, Hotel & Local Guide Discovery**: Search, multi-filter (`state`, `region`, `category`, `amenities`, `price`, `language`), facets, and pagination across curated Indian destinations.
- **Interactive Maps (`Leaflet` + `OpenStreetMap`)**: Numbered trip-stop pins, attraction/hotel/state markers, interactive category filters, coordinate validation (rejecting missing, invalid, out-of-range, and `[0, 0]` coordinates), and mobile responsive resizing.
- **2dsphere Nearby Search**: MongoDB `$geoNear` geospatial queries returning attractions and hotels within a configurable radius (`15–150 km`) sorted by `distanceKm`.
- **Route Planning & Weather**: OSRM route geometry & leg estimates with automatic Haversine fallback and explicit non-live-traffic disclaimers; OpenWeatherMap current conditions, humidity, wind, and 5-day forecast with 20-minute TTL caching.

### Database-Grounded AI Travel Planning
- **Personalized AI Trip Planner**: Generates day-wise morning/afternoon/evening plans from origin, destination, travel dates, travelers, INR budget, travel style (`solo`, `couple`, `family`, `friends`), accommodation preference, and interests.
- **Hallucination Guardrails**: Extracts user intent, retrieves real MongoDB places/hotels as context, validates returned JSON against schemas, strips fabricated catalog IDs, retries malformed output, and falls back deterministically if OpenAI times out or errors.
- **Context-Aware AI Assistant**: Answers budget, route, replacement, and local discovery queries aware of active destination, budget, travel preferences, and selected saved itinerary.
- **Smart Budget Optimization & Editing**: Category-wise INR cost breakdown (`accommodation`, `transportation`, `food`, `activities`, `miscellaneous`), visual `BudgetChart`, manual activity add/replace/remove, HTML5 drag-and-drop stop reordering, AI single-day regeneration, and automatic budget recalculation.

### Travel Management, Community & Administration
- **Authentication & Session Security**: JWT access tokens + rotating `HttpOnly` refresh cookies with reuse detection, `bcryptjs` password hashing, and client-side session restoration.
- **Trip Management, Sharing & PDF Export**: Status tracking (`planned`, `ongoing`, `completed`), trip duplication, multi-page `jsPDF` download export, public/private read-only share links (`/shared/:slug`) with revocation, and persisted saved destinations/hotels/guides.
- **Community & Notifications**: Destination/hotel ratings & reviews (1–5 rating validation, duplicate prevention, owner edit/delete, reporting), magic-byte validated JPEG/PNG/WebP traveler photo uploads (max 2 MB + quotas), and in-app notifications (trip updates, share views, reminders, moderation alerts, severe cached weather alerts).
- **Admin Dashboard & RBAC (`/admin`)**: Strictly backend-enforced `traveler` / `guide` / `admin` roles with MongoDB-aggregated overview analytics, Destination & Hotel CRUD, Guide verification workflow (`/guide-portal` + approval/rejection), reported review moderation, user role assignment, and `AdminAuditLog` trail.

---

## Architecture Overview

```mermaid
flowchart LR
  Browser["React 18 + Vite 5 + Leaflet + jsPDF"] -->|HTTPS / REST + JWT + HttpOnly Cookie| API["Express.js API (Helmet, CORS, RateLimit, Pino)"]
  API -->|/api-docs| Swagger["OpenAPI 3.0.3 / Swagger UI"]
  API --> Cache["Redis (ioredis) + L1 TTLCache Fallback"]
  API --> Queue["BullMQ Async AI/Notification Queue + Inline Fallback"]
  API --> DB["MongoDB + Mongoose (11 Collections, 2dsphere Indexes)"]
  API --> OpenAI["OpenAI API (gpt-4o-mini)"]
  API --> OWM["OpenWeatherMap API"]
  API --> OSRM["OSRM / OpenStreetMap Tiles"]
```

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 5, React Router v6, React Context API, Leaflet, OpenStreetMap, jsPDF, Custom CSS Design System |
| **Backend** | Node.js 20, Express 4, Mongoose 8, JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, `express-rate-limit`, Helmet, CORS, Compression, Pino, Swagger UI (`swagger-ui-express`) |
| **Database & Caching** | MongoDB (`2dsphere` & compound indexes), Redis (`ioredis`) with bounded L1 `TTLCache` fallback, BullMQ async worker queue with inline fallback |
| **External APIs** | OpenAI (`gpt-4o-mini`), OpenWeatherMap, OSRM public router |
| **Testing & DevOps** | Node `--test`, Supertest, Vitest, React Testing Library, `jsdom`, Playwright, Docker, Docker Compose, Nginx, GitHub Actions CI |

---

## Database Design (MongoDB Collections)

1. **`User`**: Name, unique lowercase email, bcrypt password hash, role (`traveler` | `guide` | `admin`), bio, phone, avatar, preferences, `savedPlaces[]`, `savedHotels[]`, `savedGuides[]`.
2. **`State`**: Slug (unique), name, region, tagline, climate, bestSeason, coordinates, featured, rating.
3. **`Place`**: Name, `stateSlug`, `cityName`, category (`type`), GeoJSON `Point` (`2dsphere` index), entryFee, visitTime, images, tips, featured, `rating`/`reviewCount`.
4. **`Hotel`**: Name, `stateSlug`, `city`, category, `pricePerNight`, amenities, images, GeoJSON `Point` (`2dsphere` index), `isFeatured`, `isSponsored`.
5. **`Guide`**: Unique `userId` ref, `stateSlug`, `city`, `serviceType`, languages, `pricePerDay`, `status` (`pending` | `approved` | `rejected`), `isVerified`, `rejectionReason`.
6. **`Itinerary`**: `userId` ref, title, origin, states, dates, travelers, `dayPlans`, `costBreakdown`, `budgetAnalysis`, `groundedReferences`, `status` (`planned` | `ongoing` | `completed`), `isPublic`, `shareSlug` (unique sparse), `shareViews`.
7. **`Review`**: `(userId, targetType, targetId)` unique compound index, rating (1–5), comment, moderation `status`, `reportStatus`, `reportedCount`, `reports[]`.
8. **`TravelPhoto`**: `userId`, `targetType`, `targetId`, validated MIME/size metadata, disk filename & URL.
9. **`Notification`**: `userId`, type, title, message, link, `isRead`, `dedupeKey`.
10. **`RefreshToken`**: `userId`, SHA-256 `tokenHash`, `revokedAt`, MongoDB TTL `expiresAt` auto-expiry index.
11. **`AdminAuditLog`**: `adminId`, action, targetType, targetId, summary, details, timestamps.

---

## Installation & Local Development Setup

### Prerequisites
- Node.js 20+
- MongoDB 7+ running locally (`mongodb://127.0.0.1:27017`)
- Optional: Redis 7+ (application falls back cleanly to in-memory TTL caching when Redis is not running)

### 1. Configure Environment Templates
Copy the templates without committing real secrets:
- Server dev: `cp server/.env.example server/.env`
- Client dev: `cp client/.env.example client/.env`

Key environment files provided:
- [server/.env.example](server/.env.example) / [server/.env.test.example](server/.env.test.example) / [server/.env.production.example](server/.env.production.example)
- [client/.env.example](client/.env.example) / [client/.env.production.example](client/.env.production.example)

### 2. Install Dependencies & Seed Database
```bash
cd server
npm install
npm run seed

cd ../client
npm install
```

### 3. Run Development Servers
```bash
# Terminal 1 (Backend on :5000)
cd server && npm run dev

# Terminal 2 (Frontend Vite on :5173 with /api proxy)
cd client && npm run dev
```

### 4. Run With Docker Compose
```bash
docker compose up --build -d
docker compose exec backend node src/seedData.js
```

---

## API Documentation

Interactive OpenAPI 3.0.3 documentation is served live by the Express backend:
- **Swagger UI**: `http://localhost:5000/api-docs`
- **Raw OpenAPI JSON**: `http://localhost:5000/api-docs.json`

Core route groups:
- `/health`, `/health/ready`
- `/api/auth` (`register`, `login`, `refresh`, `logout`, `me`, `profile`)
- `/api/states`, `/api/places` (including `/facets`, `/nearby`), `/api/hotels` (including `/facets`, `/nearby`), `/api/guides` (including `/me`, `/register`)
- `/api/ai` (`itinerary`, `itinerary/async`, `jobs/:jobId`, `regenerate-day`, `chat`, `budget`, `usage`)
- `/api/trips` (CRUD, `/:id/duplicate`, `/:id/share`, `/shared/:slug`), `/api/saved`
- `/api/weather`, `/api/routes/plan`
- `/api/reviews` (CRUD, `/report`), `/api/uploads` (`/photos`, `/photo`), `/api/notifications`
- `/api/admin` (`/overview`, `/places`, `/hotels`, `/guides`, `/reviews`, `/users/:id/role`, `/audit-logs`)

---

## Testing Commands

```bash
# Backend integration & security tests (7 suites, isolated MongoDB test DBs)
cd server && npm test

# Frontend unit & component tests (Vitest + React Testing Library)
cd client && npm test

# Frontend production build
cd client && npm run build

# End-to-End Chrome journeys (Playwright against built dist + isolated QA server)
cd client && npx playwright test --reporter=list
```

---

## Deployment & Live Links

- **Deployment Blueprint**: [render.yaml](render.yaml) (Express API + `/health/ready` probe) & [client/vercel.json](client/vercel.json) (Vercel SPA rewrites) & [docker-compose.yml](docker-compose.yml)
- **Hosted Live URL**: _Pending deployment (configure `VITE_API_URL` on Vercel and `MONGO_URI` / `FRONTEND_URL` / `JWT_SECRET` on Render per [server/.env.production.example](server/.env.production.example))_
- **Screenshots**: _Add screenshots under `docs/screenshots/` after deploying your live instance_

---

## Known Limitations & Future Improvements

- **Persistent Cloud Object Storage**: Uploaded traveler photos currently write to disk (`server/uploads/photos`) with strict magic-byte and size checks; migrating to S3/Cloudinary is recommended before scaling multi-instance containers without shared persistent disks.
- **Code Splitting**: The Vite bundle builds cleanly but emits a chunk-size advisory (`~926 kB` uncompressed) due to bundling Leaflet, jsPDF, and all routes together; introducing `React.lazy` per heavy route (`AdminDashboard`, `TripDetail`, `Explore`) will trim initial load size.
- **Demo-Only Bookings**: Hotel stays and guides intentionally omit real payment processing or third-party reservation transactions (`BookingRequestDialog` is clearly labeled demo-only).
- **Future Additions**: WebSocket real-time collaborative trip editing, ESLint/Prettier enforcement in CI, and optional `@sentry/node` installation when `SENTRY_DSN` is enabled in production.
