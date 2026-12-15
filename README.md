# 🚄 RailFlow — Advanced Railway Ticket Management System (Backend API)

A high-performance, concurrency-safe backend API for an **Advanced Railway Ticket Management System**, built with **Bun**, **Express**, **Prisma ORM**, **PostgreSQL**, and **Better Auth**. Designed with a clean modular architecture (`src/module/`), atomic 5-minute seat locking to eliminate double-bookings, tamper-evident QR boarding pass verification, and live route tracking.

---

## ✨ Key Features

- **🔐 Authentication & Session Management:** Powered by **Better Auth** with support for authenticated passenger accounts as well as seamless guest checkout sessions.
- **🔍 Real-Time Train Search & Coach Availability:** Filter intercity trains by `origin`, `destination`, and `classType` (*Shovon Chair*, *Snigdha*, *AC Berth*) with live seat availability calculations.
- **🔒 Atomic 5-Minute Seat Locking:** Transactional seat holds (`prisma.$transaction`) tied to a client `sessionId` prevent race conditions and double-booking during concurrent checkouts.
- **🎟️ Instant QR Digital Boarding Pass & Verification:** Generates unique `RLW-XXXXXXXX` ticket codes upon booking with dedicated endpoints for ticket checkers to inspect and consume/board passes.
- **📍 Live Train Route & Delay Timeline:** Station-by-station progress tracking (`PASSED`, `CURRENT`, `UPCOMING`) with delay indicators.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Runtime** | [Bun](https://bun.sh/) |
| **Web Framework** | Express.js + TypeScript |
| **ORM & Database** | Prisma ORM (`prisma/schema/` + `prisma7.config.ts`) + PostgreSQL |
| **Authentication** | [Better Auth](https://www.better-auth.com/) |
| **Architecture** | Modular Domain Pattern (`*.routes.ts`, `*.controller.ts`, `*.service.ts`) |

---

## 📁 Project Structure

```text
RAILWAYSERVER/
├── prisma/
│   ├── migrations/              # Database migration history
│   ├── schema/
│   │   ├── auth.prisma          # Better Auth user/session/account models
│   │   └── railway.prisma       # Train, RouteStop, Coach, Seat, Booking models
│   └── seed.ts                  # Idempotent demo dataset seeder
├── src/
│   ├── lib/
│   │   ├── auth.ts              # Better Auth configuration
│   │   └── prisma.ts            # Singleton Prisma Client instance
│   ├── middleware/
│   │   └── auth.ts              # requireAuth & optionalAuth session middleware
│   ├── module/
│   │   ├── train/
│   │   │   ├── train.routes.ts
│   │   │   ├── train.controller.ts
│   │   │   └── train.service.ts
│   │   ├── seat/
│   │   │   ├── seat.routes.ts
│   │   │   ├── seat.controller.ts
│   │   │   └── seat.service.ts
│   │   └── booking/
│   │       ├── booking.routes.ts
│   │       ├── booking.controller.ts
│   │       └── booking.service.ts
│   ├── types/
│   │   └── express.d.ts         # Custom Express Request type augmentations
│   ├── app.ts                   # Express app setup, CORS, Better Auth & module routes
│   └── server.ts                # HTTP server bootstrap
├── prisma7.config.ts            # Prisma configuration
├── package.json
└── tsconfig.json
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Bun** (`v1.1+`) installed ([install guide](https://bun.sh/docs/installation))
- **PostgreSQL** (`v15+`) running locally or via cloud provider (Neon, Supabase, Railway)

### 2. Installation
```bash
git clone <your-repository-url>
cd RAILWAYSERVER
bun install
```

### 3. Environment Configuration
Create a `.env` file in the root directory:

```env
PORT=5000
DATABASE_URL="postgresql://postgres:password@localhost:5432/railway_db?schema=public"

# Better Auth Configuration
BETTER_AUTH_SECRET="your-super-secret-32-char-minimum-key"
BETTER_AUTH_URL="http://localhost:5000"

# Frontend CORS Origin
CLIENT_URL="http://localhost:3000"
```

### 4. Database Setup & Seeding
Generate the Prisma client, apply migrations, and seed realistic intercity trains and seats:

```bash
bunx prisma generate
bunx prisma migrate dev --name init
bun run prisma/seed.ts
```

### 5. Run the Server
```bash
# Development mode with hot-reload
bun --watch src/server.ts
```

The API will be live at `http://localhost:5000` (health check: `GET /health`).

---

## 📡 API Reference

### Authentication (Better Auth)
All authentication endpoints are handled automatically under `/api/auth/*`:
- `POST /api/auth/sign-up/email` — Register a new user
- `POST /api/auth/sign-in/email` — Sign in with email & password
- `GET /api/auth/get-session` — Retrieve active session & user profile
- `POST /api/auth/sign-out` — Terminate active session

### Trains & Live Route Status
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/trains` | Search trains (`?from=Dhaka&to=Chattogram&classType=SNIGDHA`) with live coach seat counts |
| `GET` | `/api/trains/:trainId/live-status` | Get station-by-station progress (`PASSED`, `CURRENT`, `UPCOMING`) and delay minutes |

### Coaches & Atomic Seat Locking
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/trains/:trainId/seats` | Fetch coach metadata and seat grid (`?coachId=...`); auto-releases expired locks |
| `POST` | `/api/seats/lock` | Atomically lock selected seats for 5 minutes (`{ seatIds, sessionId }`) |
| `POST` | `/api/seats/unlock` | Manually release locked seats (`{ seatIds, sessionId }`) |

### Bookings & QR Ticket Verification
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/bookings` | Validate active seat lock, create confirmed booking, and generate `RLW-XXXXXXXX` ticket code |
| `GET` | `/api/bookings/verify/:ticketCode` | Validate a QR ticket code and inspect passenger/train/seat details |
| `PATCH` | `/api/bookings/verify/:ticketCode/consume` | Mark a valid ticket as `USED` upon boarding (prevents duplicate entry) |

---

## 🔄 Seat Concurrency & Booking Flow

```text
1. Client generates a unique `sessionId` on seat-map load.
2. User selects seats ──▶ POST /api/seats/lock
   └── Inside prisma.$transaction:
       • Releases any seats where status == LOCKED and lockedUntil <= now()
       • Rejects with 409 Conflict if any seat is BOOKED or LOCKED by another sessionId
       • Sets status = LOCKED, lockedUntil = now() + 5 mins
3. User submits passenger details ──▶ POST /api/bookings
   └── Inside prisma.$transaction:
       • Verifies all seats are still LOCKED by the matching sessionId
       • Creates Booking + BookingSeat records with unique `RLW-XXXXXXXX` code
       • Transitions seats to status = BOOKED
4. Ticket Checker scans QR ──▶ GET /api/bookings/verify/:ticketCode
   └── Confirms passenger manifest & calls PATCH .../consume on boarding.
```

---

## 🧪 Quick Verification Checklist

- [ ] `GET /health` returns `{ "status": "ok" }`
- [ ] `GET /api/trains` returns seeded trains with accurate `availableSeats`
- [ ] Opening two browser tabs and locking the same seat simultaneously returns `200 OK` for Tab 1 and `409 Conflict` for Tab 2
- [ ] Completing checkout returns a `201 Created` booking with a `RLW-XXXXXXXX` ticket code
- [ ] `GET /api/bookings/verify/:ticketCode` validates the generated ticket code

---

## 📄 License

Built for hackathon demonstration and educational purposes.