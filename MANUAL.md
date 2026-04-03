# Hamro Cricket Score Manual

This manual explains how the project is built, what technologies it uses, how the code is organized, and which commands are useful while developing, hosting, and preparing for future mobile app release work.

## 1. Project Overview

`Hamro Cricket Score` is a full-stack cricket scoring web application.

It is designed to let each logged-in user:

- create and manage teams
- add and edit players
- start a quick match
- score ball by ball
- handle toss and innings flow
- track batting and bowling statistics
- keep their data private from other users

The app is currently a web application, but its mobile-first design makes it a good candidate for future packaging into Android and iOS apps.

## 2. Main Technologies Used

### Frontend

- `Next.js 14`
- `React 18`
- `Tailwind CSS`

### Backend

- `Next.js API Routes`
- `Node.js`

### Database

- `Prisma ORM`
- `SQLite`

### Authentication

- custom cookie-based session login
- password hashing using Node `crypto.scrypt`

## 3. How The App Works

At a high level, the system works like this:

1. a user signs up or logs in
2. the app creates a session cookie
3. the user creates teams and players
4. the user starts a match with toss and opening lineup
5. the live scorer saves each ball through an API route
6. the scoring engine recalculates score, strike, overs, innings break, target, and result

## 4. Important Architecture Idea

This app uses **one shared database file**, but every important record belongs to a specific user.

That means:

- user A only sees user A teams and matches
- user B only sees user B teams and matches
- it feels like every user has a separate private database
- in reality, Prisma filters data using `userId`

This is the correct and scalable approach for multi-user apps.

## 5. Root Folder Structure

```text
.
|-- MANUAL.md
|-- README.md
|-- package.json
|-- next.config.js
|-- postcss.config.js
|-- tailwind.config.js
|-- jsconfig.json
|-- prisma/
|   |-- schema.prisma
|   `-- migrations/
`-- src/
    |-- components/
    |   |-- Layout.js
    |   `-- LiveScorerDashboard.js
    |-- lib/
    |   |-- auth.js
    |   |-- matchState.js
    |   `-- prisma.js
    |-- pages/
    |   |-- api/
    |   |   |-- auth/
    |   |   |-- balls/
    |   |   |-- matches/
    |   |   |-- players/
    |   |   `-- teams/
    |   |-- matches/
    |   |   |-- [matchId]/
    |   |   |   `-- live.js
    |   |   `-- new.js
    |   |-- teams/
    |   |   `-- index.js
    |   |-- index.js
    |   |-- login.js
    |   `-- _app.js
    `-- styles/
        `-- globals.css
```

## 6. File-By-File Purpose

### Root files

- `package.json`
  Defines project metadata, dependencies, and scripts.

- `tailwind.config.js`
  Stores theme colors, shadows, and Tailwind scan paths.

- `postcss.config.js`
  Tailwind/PostCSS setup.

- `next.config.js`
  Next.js configuration.

- `.env`
  Local environment variables.

### Prisma folder

- `prisma/schema.prisma`
  Main database schema.

- `prisma/migrations/`
  Database migration history.

### `src/components`

- `Layout.js`
  Shared shell for header, bottom navigation, and page wrapper.

- `LiveScorerDashboard.js`
  Main scoring UI, innings flow, overlays, summary popup, and live score display.

### `src/lib`

- `auth.js`
  Login/session logic.
  Handles password hashing, cookie session creation, logout, and route protection.

- `matchState.js`
  Core cricket scoring engine.
  This is one of the most important files in the project.
  It controls:
  - runs
  - wickets
  - strike rotation
  - extras
  - over completion
  - innings break
  - chase target logic
  - result calculation

- `prisma.js`
  Shared Prisma client instance.

### `src/pages`

- `index.js`
  Home/dashboard page.

- `login.js`
  Login and signup page.

- `teams/index.js`
  Team and player management page.

- `matches/new.js`
  Match setup page with toss, overs, and opening lineup selection.

- `matches/[matchId]/live.js`
  Live match page for scoring.

### `src/pages/api`

These files are backend endpoints.

- `api/auth/*`
  Sign up, login, logout, and session check.

- `api/teams/*`
  Team create, list, and update.

- `api/players/*`
  Player create and update.

- `api/matches/*`
  Match create and list.

- `api/balls/index.js`
  Ball-by-ball save endpoint.

## 7. Database Models

The main Prisma models are:

### `User`

- stores login identity
- owns teams and matches

### `Session`

- stores active login sessions
- maps cookie token to user

### `Team`

- belongs to one user
- stores name and logo

### `Player`

- belongs to one team
- stores player role like batsman, bowler, or all-rounder

### `Match`

- belongs to one user
- stores team A, team B, overs, toss, opening players, and match status

### `BallByBall`

- stores each delivery
- includes innings number, over, ball, batter, bowler, runs, extras, and wicket details

## 8. Current Cricket Logic Included

The scorer currently supports:

- 0, 1, 2, 3, 4, 6
- wicket
- wide
- no ball
- leg bye
- strike rotation for odd runs
- strike change at end of over
- over completion after 6 legal balls
- different bowler required for next over
- first innings and second innings separation
- target chase logic
- current run rate
- required run rate
- batting stats
- bowling figures
- winner detection
- match summary popup

## 9. Leg Bye Rule In This App

The app treats leg byes as:

- added to team total
- not credited to batter
- not charged to bowler

Important:
The scorer assumes the umpire/scorer has already decided the delivery is a valid leg bye.
The app does not automatically judge whether the striker tried to play or avoid the ball.

## 10. Authentication Flow

This project does **not** use NextAuth.
It uses a custom auth system.

### Login flow

1. user signs up with name, email, and password
2. password is hashed with `crypto.scrypt`
3. user logs in
4. a random session token is created
5. token is saved in the `Session` table
6. token is stored in a cookie named `cricket_sid`

### Protected routes

Important pages and APIs check the current session user before allowing access.

## 11. Useful Commands

Run these from the project root.

### Install packages

```bash
npm install
```

### Start local development server

```bash
npm run dev
```

### Build production version

```bash
npm run build
```

### Start production server after build

```bash
npm run start
```

### Run lint

```bash
npm run lint
```

### Generate Prisma client

```bash
npm run prisma:generate
```

### Create/apply Prisma migration in development

```bash
npm run prisma:migrate -- --name your_migration_name
```

### Direct Prisma commands

```bash
npx prisma generate
npx prisma migrate dev --name init
npx prisma studio
npx prisma migrate reset
```

### Git Bash cleanup commands

```bash
rm -rf node_modules
rm -f package-lock.json
```

## 12. Local Setup Steps

### First time setup

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

If the database schema changes later:

```bash
npx prisma migrate dev --name describe_your_change
npx prisma generate
```

If local database state becomes messy during development:

```bash
npx prisma migrate reset
```

This will remove local data.

## 13. Environment Variables

Current main environment variable:

- `DATABASE_URL`

Example:

```env
DATABASE_URL="file:./dev.db"
```

## 14. What To Know Before Hosting

Right now the app uses SQLite.

SQLite is fine for:

- local development
- testing
- small personal/private use

SQLite is not the best long-term choice for:

- many concurrent users
- cloud deployment with scale
- production systems on multiple instances

### Better production upgrade later

If you plan real hosting, it is better to move to:

- PostgreSQL

Good hosting-friendly stack later:

- Next.js app
- Prisma
- PostgreSQL
- Vercel, Railway, Render, or a VPS

## 15. Hosting Options

### Option A: Simple web hosting path

- deploy Next.js app
- move database from SQLite to PostgreSQL
- keep same frontend and backend structure

### Option B: VPS hosting

- run `npm run build`
- run `npm run start`
- reverse proxy with Nginx
- use PostgreSQL

### Option C: Vercel-style deployment

- easiest for frontend and Next.js pages
- still recommended to use PostgreSQL instead of SQLite

## 16. App Store / Play Store Plan

This project is currently a **web app**, not a native mobile app.

If you want to publish to:

- Google Play Store
- Apple App Store

you usually need one of these paths:

### Path 1: Wrap the web app

Use:

- Capacitor

This lets you reuse most of the current code and package it as Android/iOS apps.

### Path 2: Rebuild in React Native

This gives better native control, but requires more work.

### Best practical path for this project

Because your app is already mobile-first, the easiest future path is:

1. finish the web app
2. host it properly
3. convert it into a PWA or Capacitor app
4. test mobile performance
5. then prepare Play Store/App Store builds

## 17. Current Limitations To Remember

- SQLite is still being used
- full production deployment flow is not yet finalized
- app store packaging is not yet added
- some future features may still be needed for complete match administration
- custom auth works, but can later be upgraded if needed

## 18. Recommended Next Improvements

These are good next steps before production:

1. move database from SQLite to PostgreSQL
2. test all auth flows from clean database
3. test full scoring flow with real local matches
4. add better error handling and loading states
5. add export/share match summary
6. add PWA support
7. later wrap with Capacitor for Android/iOS

## 19. Fast Mental Model Of The Project

If you want one simple way to remember the project:

- `pages/` = screens and API endpoints
- `components/` = reusable UI
- `lib/matchState.js` = cricket brain
- `lib/auth.js` = login brain
- `schema.prisma` = database design
- `api/*` = backend actions
- `LiveScorerDashboard.js` = main scoring experience

## 20. Final Note

If you forget where to start:

1. open `prisma/schema.prisma` to understand the data
2. open `src/lib/matchState.js` to understand scoring logic
3. open `src/components/LiveScorerDashboard.js` to understand the live UI
4. open `src/lib/auth.js` to understand login and user isolation

That order will give you the clearest understanding of the whole application.
