# 🎓 SmartLearn LMS — AI-Integrated Learning Management System

> **A full-stack Learning Management System (LMS) built with React, Node.js/Express, MySQL (XAMPP MariaDB), modular multi-provider AI (`backend/ai/`), protected media streaming, and commercial revenue settlement.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-v18%2B-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-v18-61dafb.svg)](https://reactjs.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-v3.4-38b2ac.svg)](https://tailwindcss.com/)
[![MySQL](https://img.shields.io/badge/MySQL-XAMPP%20MariaDB-blue.svg)](https://www.apache.org/)

---

## 📌 Project Overview

**SmartLearn LMS** connects **Students**, **Instructors**, and **Administrators** inside a unified institutional learning workspace combining courseware, quizzes/strict proctored exams, live schedules, peer discussions, **multi-provider AI**, and **90/10 commercial revenue sharing**:

### 🤖 Modular AI Subsystem (`backend/ai/`)
1. **Multi-Provider Router & Admin Key Manager**: Manage Google Gemini, OpenAI, Anthropic Claude, and OpenAI-compatible API keys directly from the Admin Panel (`backend/ai/providers/`) with intelligent fallback when no API key is configured.
2. **24/7 AI Virtual Course Tutor (RAG)**: Answers student questions grounded in lesson content (`backend/ai/skills/ragTutorSkill.js` + `tutorAgent.js`).
3. **AI Automated Quiz Generator**: Generates MCQ, True/False, and short-answer questions directly into course assessments (`quizGeneratorSkill.js` + `curriculumAgent.js`).
4. **AI Content Summarizer & Study Plan**: Produces bulleted revision notes and performance-driven learning recommendations (`summarizeSkill.js`, `studyPlanSkill.js`).
5. **AI Essay Grader & Plagiarism Scanner**: Evaluates written answers against rubrics and scans similarity (`essayGraderSkill.js`, `plagiarismCheckSkill.js`, `evaluatorAgent.js`).

### 💼 Commercial Model, Protected Media & Operations
1. **Audit vs. Verified Track & shurjoPay v2**: Free Audit enrollment or Verified Track checkout via shurjoPay v2, Wallet, Card, and MFS with automatic 90% Instructor / 10% Platform Admin revenue settlement (`backend/services/moneyTransfer.js`, `shurjopay.js`).
2. **Two-Step Course Withdrawals & Refunds**: Student submits preset/custom reason -> Instructor returns 90% share to Admin Account -> Admin completes 100% student wallet refund, with direct Admin-to-Instructor/Student Mail & Notification tools.
3. **Protected Video & Inline Document Workspace**: Signed byte-range streaming (`backend/media/`), dynamic viewer watermarks, screen-capture deterrents, synced transcript playback, and signed `/uploads` previewing for PDF, DOCX, PPTX, XLSX, HTML, CSV, and Markdown (`backend/services/documentPreview.js`, `middleware/uploadsGuard.js`).
4. **Account Security & Email Center**: OTP email verification before signup completion, OTP password reset, multi-account SMTP routing with AES-256-GCM credential encryption, strict exam mode, and scheduled lectures (`backend/services/scheduler.js`, `mailer.js`).

---

## 🏗️ System Architecture & Tech Stack

| Layer | Technologies Used |
|---|---|
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v6, Axios, Recharts, React Hot Toast, Socket.io Client |
| **Backend** | Node.js, Express.js, MySQL / MariaDB (XAMPP via `mysql2`), JWT, Bcrypt.js, Helmet, Multer, Nodemailer |
| **Database** | MySQL (`smartlearn_lms`) — **36 Relational Tables** with foreign keys, JSON fields, and automatic patches |
| **AI Subsystem** | Self-contained `backend/ai/` (`providers/`, `skills/`, `agents/`, `models/`, `controllers/`, `routes/`) |
| **Real-time** | Socket.io authenticated per-user/role rooms (`backend/services/realtime.js`) |

---

## ⚡ Quick Start & Installation Guide

### Prerequisites
- **Node.js** (v18.0.0 or higher)
- **XAMPP** (MySQL/MariaDB running at `localhost:3306`)

### Step 1: Navigate to Project
```bash
cd "d:\Antigravity\Learning management system"
```

### Step 2: Setup and Start the Backend
1. `cd backend`
2. `npm install`
3. Copy `.env.example` to `.env` and fill your local MySQL, `JWT_SECRET`, AI, SMTP, and shurjoPay settings.
4. Seed demo data (optional): `npm run seed`
5. Start the API server (`http://localhost:5000`, health check at `http://localhost:5000/api/health`):
   ```bash
   npm run dev
   ```

### Step 3: Setup and Start the Frontend
1. Open a new terminal in `frontend/`: `cd "d:\Antigravity\Learning management system\frontend"`
2. `npm install`
3. Start Vite (`http://localhost:5173`):
   ```bash
   npm run dev
   ```

---

## 🔑 Demo Login Credentials

| Persona | Email Address | Password |
|---|---|---|
| **👑 System Admin** | `admin@smartlearn.com` | `admin123` |
| **👨‍🏫 Instructor** | `instructor1@smartlearn.com` | `instructor123` |
| **👨‍🏫 Co-Instructor** | `instructor2@smartlearn.com` | `instructor123` |
| **👨‍🎓 Student 1** | `student1@smartlearn.com` | `student123` |
| **👨‍🎓 Student 2** | `student2@smartlearn.com` | `student123` |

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
│   ├── package.json                   # Express, mysql2, socket.io, multer, nodemailer dependencies
│   ├── server.js                      # Application entry point: middleware, guarded assets, API routes, Socket.io
│   ├── config/
│   │   ├── db.js                      # Initializes MySQL pool and seeds default mail templates
│   │   ├── mysql.js                   # Connection pool, 36-table DDL schemas & incremental column patches
│   │   └── mysqlModel.js              # Active Record BaseModel & QueryBuilder (CRUD, populate, aggregates)
│   ├── middleware/
│   │   ├── auth.js                    # JWT authentication (`protect`, `optionalProtect`) & RBAC (`authorize`)
│   │   ├── errorHandler.js            # Global Express error normalizer (MySQL & JWT error mapping)
│   │   ├── rateLimiters.js            # Auth, OTP, AI, and global API rate limiters
│   │   ├── upload.js                  # Multer disk storage & MIME/extension filters for media and docs
│   │   ├── uploadsGuard.js            # Signed `?t=` access & CSP sandbox enforcement for `/uploads`
│   │   └── validate.js                # express-validator request rules for auth, mail, schedule & payouts
│   ├── models/                        # 34 Active-Record MySQL table models (Users, Courses, Orders, Mail, OTP...)
│   ├── controllers/                   # REST route business logic handlers (auth, courses, orders, admin, etc.)
│   ├── routes/                        # Express routers mounted under `/api/*`
│   ├── services/                      # Stateful domain & infrastructure integrations
│   │   ├── documentPreview.js         # Converts PDF, DOCX, PPTX, XLSX, HTML, CSV, MD for classroom viewing
│   │   ├── emailTemplates.js          # Built-in branded HTML email templates & wrapper layout
│   │   ├── mailer.js                  # Multi-account SMTP engine, AES-256-GCM secrets & email logging
│   │   ├── moneyTransfer.js           # 90/10 revenue split, Admin escrow & 2-stage withdrawal settlements
│   │   ├── realtime.js                # Socket.io room publisher (`emitToUser`)
│   │   ├── scheduler.js               # 1-minute background tick for drip lecture releases & live reminders
│   │   └── shurjopay.js               # shurjoPay v2 token, initiate, verify & health-check client
│   ├── utils/                         # Stateless cross-cutting helpers
│   │   ├── audit.js                   # Request IP extraction & administrative AuditLog helper
│   │   ├── helpers.js                 # Notifications, UGC grading scale, percentage & certificate ID helpers
│   │   ├── requestContext.js          # AsyncLocalStorage request user context for deep audit/AI logging
│   │   ├── settingsHelper.js          # Cached platform feature switches & Admin broadcast notifications
│   │   ├── streamToken.js             # HMAC-SHA256 signed, IP-scoped video stream & file download tokens
│   │   └── transcriptParser.js        # Parses WebVTT, SRT, timestamped & plain transcripts into synced cues
│   ├── ai/                            # Self-contained modular AI subsystem
│   │   ├── capabilityManager.js       # Enable/disable AI skills & agents and resolve model overrides
│   │   ├── providers/                 # Multi-vendor LLM adapters (Gemini, OpenAI, Anthropic, OpenAI-compat)
│   │   ├── skills/                    # Atomic AI skills (RAG tutor, quiz gen, summarizer, study plan, grader)
│   │   ├── agents/                    # Orchestrated multi-skill workflows (tutor, curriculum, evaluator)
│   │   ├── models/                    # `AIProvider` and `AICapability` MySQL models
│   │   ├── controllers/               # User/Faculty `/api/ai` and Admin `/api/admin/ai` controllers
│   │   └── routes/                    # Express routers for AI execution and Admin key management
│   ├── seed/                          # `seedData.js` — populates realistic demo courses, users & orders
│   ├── media/                         # Protected raw lecture video storage (served behind `mediaGuard`)
│   └── uploads/                       # Uploaded PDF/Docs/HTML/thumbnails (served behind `uploadsGuard`)
│
└── frontend/
    ├── package.json                   # React 18, Vite, Tailwind, Axios, Recharts, Socket.io client
    ├── vite.config.js                 # Vite dev server & build config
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
        └── pages/                     # Route views organized by user domain
            ├── public/                # `Home`, `Enterprise`, `Leaderboard`, `CertificateView`
            ├── auth/                  # `Login`, `Register`, `ForgotPassword`, `Profile`
            ├── courses/               # `CourseList`, `CourseDetail`, `Programs`, `ProgramDetail`
            ├── learning/              # `Dashboard`, `MyEnrollments`, `LearningPage`, `TakeQuiz`, `Grades`, `Discussions`, `Schedule`, `ShurjoPayCallback`
            ├── ai/                    # `AIChatbot`, `AIAssignmentGrader`
            ├── instructor/            # `ManageCourses`, `CreateCourse`, `EditCourse`, `InstructorEarnings`, `InstructorGrading`
            ├── admin/                 # `AdminPanel`, `AdminUsers`
            └── legal/                 # `LegalHub`, `LegalPage`
```
