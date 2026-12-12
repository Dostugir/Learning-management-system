# 🎓 SmartLearn LMS — AI-Integrated Learning Management System

> **A full-stack Learning Management System (LMS) built with React 18, Node.js/Express, MySQL (XAMPP MariaDB), a self-contained multi-provider AI subsystem (`backend/ai/`), protected media & document streaming, and commercial 90/10 revenue settlement.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-v18%2B-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-v18-61dafb.svg)](https://reactjs.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-v3.4-38b2ac.svg)](https://tailwindcss.com/)
[![MySQL](https://img.shields.io/badge/MySQL-XAMPP%20MariaDB-blue.svg)](https://www.apache.org/)

---

## 📌 Project Overview

**SmartLearn LMS** connects **Students**, **Instructors**, and **Administrators** inside a unified academic learning workspace combining courseware, quizzes/strict proctored exams, live schedules, peer discussions, **multi-provider AI**, and **90/10 commercial revenue sharing**:

### 🤖 Modular AI Subsystem (`backend/ai/`)
1. **Multi-Provider Router & Admin Key Manager** (`backend/ai/providers/`, `aiAdminController.js`): Configure and switch between **Google Gemini**, **OpenAI** (including `o1`/`o3`/`o4` reasoning models via `max_completion_tokens`), **Anthropic Claude**, and **OpenAI-compatible** providers (Groq, DeepSeek, OpenRouter, Ollama) directly from the Admin Panel — with native JSON mode, multi-turn conversation history, capability-to-default provider failover, one-shot JSON repair retry, and additive Admin prompt guidance (`composeSystemInstruction`).
2. **Access-Checked Transcript + Notes RAG Retrieval** (`backend/ai/utils/courseContext.js`): Combines lesson info summaries, lecture notes, and video transcripts (`transcriptText` / `transcriptCues`), prioritizes the active lesson, keyword-ranks relevant lessons, and enforces enrollment, release-date, free-preview, and ownership rules before sending context to any AI model.
3. **6 Atomic Skills & 3 Orchestrated Agents** (`backend/ai/skills/`, `backend/ai/agents/`):
   - **`skill:chat` & `agent:tutor`** (`ragTutorSkill.js`, `tutorAgent.js`): Multi-turn course tutor with bold lesson citations, prompt-injection boundaries, optional progress-based study coaching, and extractive keyword-matched offline fallback.
   - **`skill:summarize`** (`summarizeSkill.js`): Grounded Markdown summarizer (`Overview`, `Core Concepts & Definitions`, `Key Takeaways`, `Quick Self-Check`) over notes + transcripts, with text-extractive offline fallback.
   - **`skill:quiz` & `agent:curriculum`** (`quizGeneratorSkill.js`, `curriculumAgent.js`): Bloom-calibrated MCQ & True/False generator with strict schema validation/deduplication (`1..20` questions), course/lesson targeting, assessment mark syncing, and content-aware extractive fallback.
   - **`skill:recommendations`** (`studyPlanSkill.js`): Telemetry-grounded study coach referencing real remaining lesson titles, low-scoring assessments, and actual grade status (`hasGrades`), without fabricated defaults.
   - **`skill:grade_essay`, `skill:plagiarism` & `agent:evaluator`** (`essayGraderSkill.js`, `plagiarismCheckSkill.js`, `evaluatorAgent.js`): Anti-prompt-injection rubric auto-grader supporting model answers/rubrics, combined with deterministic lexical diversity, repetition, and 5-gram course-reference overlap analysis.

### 💼 Commercial Model, Protected Media & Operations
1. **Audit vs. Verified Track & shurjoPay v2**: Free Audit enrollment or Verified Track checkout via **shurjoPay v2**, Wallet, Card, and MFS with automatic 90% Instructor / 10% Platform Admin revenue settlement (`backend/services/moneyTransfer.js`, `shurjopay.js`).
2. **Two-Step Course Withdrawals & Refunds**: Student submits preset or custom withdrawal reason → Instructor returns 90% share to Admin Account → Admin completes 100% student wallet refund, with direct Admin-to-Instructor/Student Mail & Notification tools.
3. **Protected Video & Inline Document Workspace**: Signed HMAC byte-range streaming (`backend/media/` behind `mediaGuard`), moving viewer watermarks, screen-capture deterrents, synced transcript playback, theater mode, and signed `/uploads` previewing for PDF, DOCX, PPTX, XLSX, HTML, CSV, and Markdown (`backend/services/documentPreview.js`, `middleware/uploadsGuard.js`).
4. **Account Security, Navigation & Email Center**: OTP email verification before signup completion, OTP password reset, multi-account SMTP routing with AES-256-GCM credential encryption, strict exam mode, Back/Forward scroll/state preservation, and scheduled lectures (`backend/services/scheduler.js`, `mailer.js`).

---

## 🏗️ System Architecture & Tech Stack

| Layer | Technologies Used |
|---|---|
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v6, Axios, React Markdown, Recharts, React Hot Toast, Socket.io Client |
| **Backend** | Node.js, Express.js, MySQL / MariaDB (XAMPP via `mysql2`), JWT, Bcrypt.js, Helmet, Multer, Nodemailer |
| **Database** | MySQL (`smartlearn_lms`) — **36 Relational Tables** (`backend/config/mysql.js`) with foreign keys, JSON fields, and automatic column patches |
| **AI Subsystem** | Self-contained `backend/ai/` (`providers/`, `skills/`, `agents/`, `utils/`, `models/`, `controllers/`, `routes/`) |
| **Real-time** | Socket.io authenticated per-user/role rooms (`backend/services/realtime.js`) |

---

## ⚡ Quick Start & Installation Guide

### Prerequisites
- **Node.js** (v18.0.0 or higher)
- **XAMPP** (MySQL/MariaDB running at `localhost:3306`)

### Step 1: Configure Environment (`backend/.env`)
1. Copy `backend/.env.example` to `backend/.env` and configure your local settings:
   - **Database:** `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE` (default `smartlearn_lms`)
   - **Security:** `JWT_SECRET`, `JWT_EXPIRES_IN`, and optional `MAIL_SECRET` for SMTP password encryption
   - **AI (Optional bootstrap):** `GEMINI_API_KEY` (additional OpenAI / Anthropic / OpenAI-compatible keys can be added and switched dynamically from the Admin AI panel)
   - **Email & Payment (Optional):** `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`, `CLIENT_URL`, and `SHURJOPAY_*` variables
2. Install dependencies and start the backend API (`http://localhost:5000`, health check at `http://localhost:5000/api/health`):
   ```bash
   cd "d:\Antigravity\Learning management system\backend"
   npm install
   npm run dev
   ```
   *(For production, run `npm start`.)*

### Step 2: Account & Real Admin Setup
There are **no demo or seeded dummy accounts**. Every user signs in with real email credentials:
- **Students & Instructors:** Register directly at `/register` using a real email address (verified via 6-digit OTP when Admin email verification is enabled).
- **Administrators:** Public signup cannot assign `admin`. Create a new verified Admin or promote an existing real user account via the non-destructive CLI script:
  ```bash
  cd "d:\Antigravity\Learning management system\backend"
  npm run create-admin
  ```
  You can also pass arguments directly:
  ```bash
  node scripts/createAdmin.js --email you@example.com --password YourPassword123 --firstName First --lastName Last
  ```

### Step 3: Start or Build the Frontend
1. Open a new terminal in `frontend/`:
   ```bash
   cd "d:\Antigravity\Learning management system\frontend"
   npm install
   npm run dev
   ```
   Vite serves the app at `http://localhost:5173` and proxies `/api` requests to the backend.
2. To create an optimized static production bundle in `frontend/dist/`:
   ```bash
   npm run build
   ```

---

## 🌐 Backend API Namespaces (`backend/server.js`)

| Route Prefix | Domain |
|---|---|
| `/api/health` | API liveness check |
| `/api/auth` | Registration + OTP verification, login, password reset, profile |
| `/api/courses`, `/api/programs` | Course catalog, modules, lessons, stacked credential programs |
| `/api/enrollments`, `/api/assessments`, `/api/submissions` | Enrollments, completion tracking, notes, quizzes, exams, grading |
| `/api/discussions`, `/api/notifications`, `/api/reviews`, `/api/bookmarks`, `/api/announcements` | Community Q&A, real-time alerts, ratings, saved courses, broadcasts |
| `/api/orders`, `/api/withdrawals`, `/api/payouts` | Checkout, shurjoPay v2 callbacks, 90/10 split, 2-step refunds, instructor payouts |
| `/api/schedule`, `/api/enterprise` | Live session schedules, reminders, enterprise inquiries |
| `/api/media`, `/media/*`, `/uploads/*` | Token-guarded video streaming, capture audit logs, signed document previews |
| `/api/admin`, `/api/admin/email`, `/api/settings` | User & permission management, multi-SMTP Email Center, feature toggles |
| `/api/ai`, `/api/admin/ai` | User/faculty AI skills & multi-step agents; Admin provider, key & capability controls |

---

## 📂 Project Directory Structure

```text
d:\Antigravity\Learning management system\
├── README.md                          # Project overview, setup guide & architecture map
├── .gitignore                         # Ignores node_modules, .env secrets, dist, media/uploads binaries
├── diagram/                           # Draw.io architecture, ERD, DFD, use-case & sequence diagrams
├── docs/                              # Supporting project documentation PDFs
│
├── backend/
│   ├── .env.example                   # Environment variable template (MySQL, JWT, SMTP, AI, shurjoPay)
│   ├── package.json                   # Express, mysql2, socket.io, multer, nodemailer (`dev`, `start`, `create-admin`)
│   ├── server.js                      # Application entry point: Helmet, CORS, rate limiters, guards, 22 routers, Socket.io
│   ├── config/
│   │   ├── db.js                      # Initializes MySQL pool and seeds default email templates
│   │   ├── mysql.js                   # Connection pool, 36-table DDL schemas & incremental column patches
│   │   └── mysqlModel.js              # Active Record BaseModel & QueryBuilder (CRUD, populate, aggregates)
│   ├── middleware/
│   │   ├── auth.js                    # JWT authentication (`protect`, `optionalProtect`) & RBAC (`authorize`)
│   │   ├── errorHandler.js            # Global Express error normalizer (MySQL & JWT error mapping)
│   │   ├── rateLimiters.js            # Auth, OTP, AI, and global API rate limiters
│   │   ├── upload.js                  # Multer disk storage & MIME/extension filters for media and docs
│   │   ├── uploadsGuard.js            # Signed `?t=` access & CSP sandbox enforcement for `/uploads`
│   │   └── validate.js                # express-validator request rules for auth, mail, schedule & payouts
│   ├── models/                        # 34 core Active-Record MySQL table models (Users, Courses, Orders, Mail, OTP...)
│   ├── controllers/                   # 17 core REST business logic controllers
│   ├── routes/                        # 20 core Express routers mounted under `/api/*`
│   ├── services/                      # 7 stateful domain & infrastructure integrations
│   │   ├── documentPreview.js         # Converts PDF, DOCX, PPTX, XLSX, HTML, CSV, MD for classroom viewing
│   │   ├── emailTemplates.js          # Built-in branded HTML email templates & wrapper layout
│   │   ├── mailer.js                  # Multi-account SMTP engine, AES-256-GCM secrets & email logging
│   │   ├── moneyTransfer.js           # 90/10 revenue split, Admin escrow & 2-stage withdrawal settlements
│   │   ├── realtime.js                # Socket.io room publisher (`emitToUser`)
│   │   ├── scheduler.js               # 1-minute background tick for drip lecture releases & live reminders
│   │   └── shurjopay.js               # shurjoPay v2 token, initiate, verify & health-check client
│   ├── utils/                         # 6 stateless cross-cutting helpers
│   │   ├── audit.js                   # Request IP extraction & administrative AuditLog helper
│   │   ├── helpers.js                 # Notifications, UGC grading scale, percentage & certificate ID helpers
│   │   ├── requestContext.js          # AsyncLocalStorage request user context for deep audit/AI logging
│   │   ├── settingsHelper.js          # Cached platform feature switches & Admin broadcast notifications
│   │   ├── streamToken.js             # HMAC-SHA256 signed, IP-scoped video stream & file download tokens
│   │   └── transcriptParser.js        # Parses WebVTT, SRT, timestamped & plain transcripts into synced cues
│   ├── ai/                            # Self-contained modular AI subsystem
│   │   ├── capabilityManager.js       # Enable/disable AI skills & agents and resolve model overrides
│   │   ├── providers/                 # Multi-vendor LLM adapters (Gemini, OpenAI, Anthropic, OpenAI-compatible) + failover router
│   │   ├── skills/                    # 6 grounded skills + `runSkill.js` (prompt composition & JSON repair retry)
│   │   ├── agents/                    # 3 multi-skill agents (tutor, curriculum, evaluator) & registry
│   │   ├── utils/courseContext.js     # Access-checked, keyword-ranked notes + info + transcript RAG builder
│   │   ├── models/                    # `AIProvider` and `AICapability` MySQL models
│   │   ├── controllers/               # User/Faculty `/api/ai` and Admin `/api/admin/ai` controllers
│   │   └── routes/                    # 2 Express routers for AI execution and Admin key management
│   ├── scripts/
│   │   └── createAdmin.js             # Non-destructive CLI utility to create or promote verified real Admins
│   ├── media/                         # Protected raw lecture video storage (served behind `mediaGuard`)
│   └── uploads/                       # Uploaded PDF/Docs/HTML/thumbnails (served behind `uploadsGuard`)
│
└── frontend/
    ├── package.json                   # React 18, Vite, Tailwind, Axios, React Markdown, Recharts, Socket.io client
    ├── vite.config.js                 # Vite dev server & build config (outputs production bundle to `dist/`)
    ├── tailwind.config.js             # Design token palette & typography scales
    └── src/
        ├── main.jsx                   # React root bootstrap with AuthProvider & NavigationProvider
        ├── App.jsx                    # Route table organized by role & domain
        ├── index.css                  # Tailwind directives & reusable utility component classes
        ├── api/axios.js               # Centralized Axios instance with JWT injection & 401 handling
        ├── context/                   # Global Auth state & Back/Forward scroll/exam-guard navigation state
        ├── content/legal/             # Policy text definitions & platform contact metadata
        ├── utils/                     # Formatting/download helpers, client transcript parser & socket hook
        ├── components/                # UI building blocks organized by domain
        │   ├── layout/                # `Navbar`, `Footer`, `ProtectedRoute`
        │   ├── common/                # `Modal`, `LoadingSpinner`, `EmptyState`, `StatCard`, `OtpInput`
        │   ├── course/                # `CourseCard`, `LessonDocumentViewer`, `LessonEditorModal`, `LockedLectureCard`
        │   ├── player/                # `VideoTranscriptPlayer`, `PlayerSettingsMenu`, `TranscriptPanel`
        │   ├── assessment/            # `QuizQuestion`, `QuestionBankModal`
        │   ├── instructor/            # `PayoutPanel`
        │   └── admin/                 # `AdminAIManager`, `AdminControlTabs`, `EmailCenter`
        └── pages/                     # Route views organized by domain
            ├── public/                # `Home`, `Enterprise`, `Leaderboard`, `CertificateView`
            ├── auth/                  # `Login`, `Register`, `ForgotPassword`, `Profile`
            ├── courses/               # `CourseList`, `CourseDetail`, `Programs`, `ProgramDetail`
            ├── learning/              # `Dashboard`, `MyEnrollments`, `LearningPage`, `TakeQuiz`, `Grades`, `Discussions`, `Schedule`, `ShurjoPayCallback`
            ├── ai/                    # `AIChatbot`, `AIAssignmentGrader`
            ├── instructor/            # `ManageCourses`, `CreateCourse`, `EditCourse`, `InstructorEarnings`, `InstructorGrading`
            ├── admin/                 # `AdminPanel`, `AdminUsers`
            └── legal/                 # `LegalHub`, `LegalPage`
```
