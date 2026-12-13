# BisCasHer

**Your Campus. Your Game. Your BCI.**

BisCasHer is a college-campus social interaction competition where registered students earn BisCashing Index (BCI) points by initiating mutually verified real-world conversations with other registered students, challenging a chosen Final Boss, and hunting down **THE UNKNOWN** via expiring QR codes.

Built to run **100% on free-tier infrastructure** — **Firebase Spark Plan** (Authentication + Cloud Firestore) + **Vercel Hobby Plan** (Static React/Vite Frontend + Vercel Serverless Functions using `firebase-admin`). No billing account, no payment card, and no Firebase Blaze plan required.

---

## Key Features

- **Landing Page & Live Arena Preview**: Hero arena, 6-step How It Works breakdown, live Leaderboard preview featuring **THE UNKNOWN** permanently locked at `#1 (INFINITY BC)`, and Mystery Hunt teaser.
- **Firebase Authentication & Privacy Controls**: Email/Password registration (with email verification & password recovery) + Google Sign-In, unique campus username reservation, college affiliation, optional real name, customizable avatar presets with generated profile initials, and public/private visibility toggles. Emails are stored strictly in a private subcollection (`users/{uid}/private/info`) and never exposed publicly.
- **BisCashing Index (BCI)**: Server-computed scoring (`BC Points + 4.5 × Verified Interactions + 35 × Boss Defeats`) inside Vercel Serverless Functions (`api/index.ts` → `server/apiRouter.ts`) with animated tabular counters and tier progression.
- **Real-Time Interaction Centre**:
  - Live Firestore `onSnapshot` listeners for incoming interaction requests, notifications, leaderboard changes, Mystery clues, and unlocked achievements.
  - Mutual verification workflow (`YES, CONFIRM` / `NO, DECLINE`) executed via atomic Firestore transactions (`db.runTransaction`) to prevent duplicate awards or race conditions.
  - Anti-farming protections enforced server-side: self-interaction block, duplicate pending request prevention, 24-hour per-pair reward cooldown, 15/day reward cap, user blocking, and abuse reporting.
- **Final Boss System**: Select one target worth `+100 BC` on first verified interaction, 7-day target-change cooldown, opt-out consent controls, and confetti defeat celebrations.
- **Global Leaderboard**: Overall, Weekly, and Monthly filters with Gold/Silver/Bronze podium styling and permanent `#1 THE UNKNOWN`.
- **QR-Based Mystery Hunt**: Admin-designated hidden volunteer generates 90-second single-use SHA-256 hashed QR tokens; hunters scan via camera or manual entry and await in-person confirmation to unlock `LEGEND HUNTER` (+250 BC).
- **Protected Admin Panel**: Server-validated administrator privileges (`admins/{uid}`, `isAdmin`, or configured `ADMIN_EMAILS`) for user moderation, suspension, report review, designating `THE UNKNOWN`, publishing clues, broadcasting announcements, and managing achievements.

---

## Free-Tier Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite 8
- **Authentication**: Firebase Authentication (Spark free tier)
- **Database**: Cloud Firestore (Spark free tier, with real-time `onSnapshot` listeners and strict `firestore.rules`)
- **Backend API**: Single catch-all Vercel Node.js Serverless Function (`/api/index.ts`) powered by `firebase-admin` (stays within Vercel Hobby's 12-function limit)
- **Hosting**: Vercel Hobby plan

---

## Step-by-Step Setup (Free Firebase Spark + Vercel Hobby)

### 1. Create a Free Firebase Spark Project

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a new project (stay on the **Spark / Free** plan — **do not** upgrade to Blaze).
2. Register a **Web App** inside Project Settings (`</>`) and copy your client config values (`apiKey`, `authDomain`, `projectId`, `messagingSenderId`, `appId`).

### 2. Enable Authentication Providers

In **Firebase Console → Authentication → Sign-in method**:
1. Enable **Email/Password** (used for signup, login, email verification, and password reset).
2. Enable **Google** (for one-click Google Sign-In).
3. Under **Authentication → Settings → Authorized domains**, add:
   - `localhost` (for local development)
   - Your production Vercel domain (e.g. `your-app.vercel.app`)

> **Important**: Both `firestore.rules` and server API token checks require `email_verified == true`. Email/Password signups must verify their email link before completing onboarding or calling protected API endpoints.

### 3. Create Cloud Firestore & Deploy Security Rules

1. In **Firebase Console → Firestore Database**, click **Create database** in Production mode (Spark free plan). Leave the default database ID as `(default)` unless you deliberately create a named database.
2. Deploy `firestore.rules` and `firestore.indexes.json` from this repository using the Firebase CLI (this works on the free Spark plan — no Cloud Functions or Storage required):

```bash
npm install -g firebase-tools
firebase login
firebase use <YOUR_FIREBASE_PROJECT_ID>
firebase deploy --only firestore
```

`firestore.rules` blocks any direct client-side edits to `bcPoints`, `bci`, `verifiedInteractionsCount`, `finalBossDefeatsCount`, `isAdmin`, `interactionRequests`, `pointTransactions`, `finalBossSelections`, `userAchievements`, and Mystery Hunt secret collections.

### 4. Generate a Firebase Service Account Key

Because Vercel Serverless Functions run outside Firebase, they authenticate using a Service Account via `firebase-admin`:

1. Open **Firebase Console → Project Settings → Service accounts**.
2. Click **Generate new private key** and download the JSON file.
3. **Never commit this JSON file to Git or expose it in `VITE_*` variables.**

### 5. Configure Environment Variables

Copy `.env.example` to `.env` for local development, and configure the same variables in **Vercel Project → Settings → Environment Variables**:

#### Public Client Variables (`VITE_*` — safe for browser)
```env
VITE_FIREBASE_API_KEY="your-firebase-web-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-project.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_MESSAGING_SENDER_ID="your-sender-id"
VITE_FIREBASE_APP_ID="your-app-id"
VITE_FIREBASE_FIRESTORE_DATABASE_ID="(default)"
```

#### Private Server Variables (Vercel Server-Side Only — NEVER prefix with `VITE_`)
Option A — Paste the entire Service Account JSON string (minified or base64-encoded):
```env
FIREBASE_SERVICE_ACCOUNT_KEY='{"type":"service_account","project_id":"...","private_key":"-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n","client_email":"firebase-adminsdk-...@....iam.gserviceaccount.com",...}'
```

Option B — Or provide the three individual fields:
```env
FIREBASE_PROJECT_ID="your-project-id"
FIREBASE_CLIENT_EMAIL="firebase-adminsdk-xxxxx@your-project.iam.gserviceaccount.com"
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_KEY_LINES\n-----END PRIVATE KEY-----\n"
```

Optional server variables:
```env
FIREBASE_DATABASE_ID="(default)"
ADMIN_EMAILS="admin1@college.edu,admin2@college.edu"
```

> Note: Keep literal `\n` characters or standard multiline PEM formatting in `FIREBASE_PRIVATE_KEY`; `server/firebaseAdmin.ts` automatically normalizes escaped `\n` newlines.

### 6. Run Locally

```bash
npm install
npm run dev
```

The Express + Vite dev server starts at `http://localhost:3000`, serving both the React frontend and `/api/*` endpoints identically to Vercel.

### 7. Deploy to Vercel (Hobby Free Tier)

1. Push this repository to GitHub (`.env` and any service account files are ignored via `.gitignore`).
2. Import the repository into [Vercel](https://vercel.com) under a free **Hobby** account.
3. Add all `VITE_FIREBASE_*` and server-only `FIREBASE_*` environment variables in Vercel Project Settings.
4. `vercel.json` is preconfigured to build Vite (`dist`) and route all `/api/*` requests to `/api/index.ts`.
5. Deploy, then add your `.vercel.app` domain to **Firebase Console → Authentication → Settings → Authorized domains**.
