y# LPU Smart Lost & Found — AI-Powered Campus Recovery System

> **Academic Project Prototype — Not an Official LPU Service**
> Developed under **INT335 Design Thinking** • Project Title: **Lost on a 600-Acre Campus**

An end-to-end, database-connected, AI-powered Lost & Found Management System designed in the visual language of the Lovely Professional University (LPU) UMS ERP portal.

---

## Core Architecture & Features

- **LPU UMS-Inspired Design System**: Clean white & light-grey (`#FFFFFF` / `#F5F6F8`) ERP workspace with LPU Orange (`#F58220`) accents, collapsible role-based sidebar, breadcrumb navigation, animated KPI counters, skeleton loaders, toast notifications, and mobile drawer navigation.
- **Role-Based Access Control (RBAC)**:
  - **Student**: Report lost items (with or without photos), report found items with automatic Gemini AI inspection, browse sanitized found inventory, submit private ownership claims, track vertical complaint timelines, view single-use collection OTPs, and receive real-time Firestore & optional FCM push alerts.
  - **Admin**: Full command centre, side-by-side **AI Match Centre**, private ownership proof review (Approve / Reject / Request Additional Evidence), collection desk assignment, user/staff role management, Recharts analytics, configurable AI similarity thresholds, and immutable audit logs.
  - **Security Staff**: Confirm physical item deposits at campus desks, validate single-use collection OTP / QR tokens + physical ID verification in an **atomic Firestore transaction**, and review handover history.
- **Bidirectional Gemini AI Matching (`@google/genai`)**:
  - Uses the official Google Gen AI SDK (`Interactions API` + structured JSON schema output) strictly on the backend (`GEMINI_API_KEY` is never exposed to the client).
  - Pre-shortlists candidates via category, colour, brand, academic block, and date before invoking multimodal image/text comparison.
  - Caches extracted item traits, implements retries, timeouts, rate limiting, and graceful fallback to manual search.

---

## Tech Stack

- **Framework**: Next.js (App Router), TypeScript, Tailwind CSS
- **UI & Charts**: Framer Motion, Lucide React, Recharts
- **Backend & Database**: Firebase Authentication, Cloud Firestore, Cloud Storage, Firebase Cloud Messaging (FCM), Firebase Admin SDK
- **AI Engine**: `@google/genai` (default `gemini-4-hydrogen`) + `zod` schema validation
- **Testing**: Vitest

---

## Local Setup & Installation

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Firebase & Gemini Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

Required variables:
- `GEMINI_API_KEY` (Server-only Google AI Studio API key)
- `GEMINI_MODEL` (e.g., `gemini-4-hydrogen`)
- `NEXT_PUBLIC_FIREBASE_*` (Web app config from Firebase Console)
- `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY` (Service account credentials from Firebase Console → Project Settings → Service Accounts)

### 3. Deploy Firestore Rules, Indexes & Storage Rules

```bash
npx firebase-tools@latest login
npx firebase-tools@latest use <your-firebase-project-id>
npx firebase-tools@latest deploy --only firestore:rules,firestore:indexes,storage
```

### 4. Seed Live Demonstration Accounts & Prototype Data

```bash
npm run seed:demo
```

This provisions 4 synthetic demo accounts (`student.owner@lpu-demo.edu.in`, `student.finder@lpu-demo.edu.in`, `admin.portal@lpu-demo.edu.in`, `security.desk@lpu-demo.edu.in`), prototype collection points, and sample records.

> **Note:** Never enter real LPU UMS passwords in this academic prototype.

### 5. Run Development Server & Tests

```bash
npm run dev
npm test
npm run typecheck
npm run build
```

---

## Live Demonstration Scenarios (INT335)

1. **Demo 1 — Complaint-First Matching**: Student A logs a lost wallet with photo → Student B uploads a found photo of the same wallet → Gemini compares both photos → Student A gets real-time notification & submits proof → Admin approves & issues OTP → Security Staff verifies OTP & closes case.
2. **Demo 2 — Found-Item-First Matching**: Student B uploads a found item first → stored as *Available for Claim* → Student A later submits a matching lost report → Gemini discovers the existing inventory item and alerts Student A.
3. **Demo 3 — Unrelated Item**: Upload an unrelated item photo → shortlisting & Gemini avoid false strong matches; item remains *Available for Claim*.
4. **Demo 4 — Similar-Looking Brand/Colour Items**: Upload two different objects of the same brand and colour → Gemini flags uncertainty/mismatching marks and requires extra human-verified ownership proof.

---

## Vercel Deployment Instructions

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the project in **Vercel** (`Next.js` preset).
3. Add all variables from `.env.example` into **Vercel Project Settings → Environment Variables** (ensure `FIREBASE_ADMIN_PRIVATE_KEY` preserves `\n` newlines).
4. Add your Vercel domain (`your-app.vercel.app`) to **Firebase Console → Authentication → Settings → Authorized domains**.
5. Deploy!
