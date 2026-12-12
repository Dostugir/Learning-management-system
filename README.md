# 🎓 SmartLearn LMS — AI-Integrated Learning Management System

> **A full-stack, enterprise-grade Learning Management System (LMS) with Google Gemini AI integration and realistic commercial business model, built for IUBAT academic practicum and portfolio evaluation.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-v18%2B-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-v18-61dafb.svg)](https://reactjs.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-v3.4-38b2ac.svg)](https://tailwindcss.com/)
[![MySQL](https://img.shields.io/badge/MySQL-XAMPP%20MariaDB-blue.svg)](https://www.apachefriends.org/)
[![Gemini AI](https://img.shields.io/badge/Google%20Gemini-1.5%20Flash-orange.svg)](https://aistudio.google.com/)

---

## 📌 Project Overview

**SmartLearn LMS** is a modern educational software platform that connects **Students**, **Instructors**, and **Administrators** into a unified, interactive learning environment. It combines traditional LMS workflows (courses, modules, lessons, quizzes, discussions, and gradebooks) with **state-of-the-art Artificial Intelligence** and a **realistic commercial monetization business model**:

### 🤖 6 Core AI Features (Google Gemini Integrated)
1. **24/7 AI Virtual Course Tutor (RAG)**: Students can query lecture notes and course syllabi in natural language to receive context-aware explanations.
2. **AI Automated Quiz Generator**: Instructors generate comprehensive multi-format quizzes (MCQs, True/False, Short Answer) directly from lesson content in seconds.
3. **AI Content Summarizer**: Condenses long lecture notes, chapters, and articles into bulleted revision notes and review checklists.
4. **Adaptive Learning Recommendations**: Analyzes student test scores and progress to recommend targeted review modules and focus topics.
5. **AI-Assisted Essay & Assignment Auto-Grader**: Evaluates complex written answers against question prompts and rubrics, outputting scores, strengths, and improvement suggestions.
6. **AI Plagiarism & Originality Detection Scanner**: Scans student submissions for similarity percentage, originality score, and AI generation likelihood.

### 💼 Commercial Business Model & Monetization
1. **Course Pricing & Checkout Flow**: Supports free and paid courses ($).
2. **Multi-Gateway Payment Integration**: Simulates Card, bKash (Bangladesh MFS), Nagad, and Stripe checkouts.
3. **80/20 Instructor Revenue Sharing**: Instructors earn an 80% net revenue split on course sales, with 20% retained as platform commission.
4. **Instructor Earnings Dashboard**: Instructors track sales volume, net profits, recent student transactions, and submit payout withdrawal requests.
5. **Gamification & Verifiable Certification**:
   - **Academic Leaderboard**: Ranks students dynamically based on courses completed and quiz score averages.
   - **Cryptographically Verifiable Certificates**: Auto-issues unique verifiable credentials upon 100% course completion with printable PDF/paper view.

---

## 🏗️ System Architecture & Tech Stack

```text
┌────────────────────────────────────────────────────────┐
│             Frontend: React.js (Vite) + Tailwind       │
│  - React Router DOM v6 (Role-Protected Routing)        │
│  - AuthContext (JWT Session & State Management)        │
│  - Axios Interceptor (Auto-attached Bearer Tokens)     │
└──────────────────────────┬─────────────────────────────┘
                           │ HTTP / REST APIs & WebSockets
┌──────────────────────────▼─────────────────────────────┐
│             Backend: Node.js + Express.js              │
│  - MVC Modular Architecture (Controllers & Services)   │
│  - JWT & Bcrypt Authentication Middleware (RBAC)       │
│  - Socket.io for Real-Time In-App Notifications        │
└──────────────┬──────────────────────────┬──────────────┘
               │                          │
┌──────────────▼─────────────┐ ┌──────────▼──────────────┐
│   MySQL (XAMPP / MariaDB)  │ │   Google Gemini 1.5     │
│  - 14 Relational Tables    │ │   Generative AI API     │
│  - Foreign Key References  │ │  (RAG & Quiz Engine)    │
└────────────────────────────┘ └─────────────────────────┘
```

| Layer | Technologies Used |
|---|---|
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v6, React Hot Toast, React Icons |
| **Backend** | Node.js, Express.js, MySQL / MariaDB (XAMPP), JWT, Bcrypt.js, Helmet, CORS |
| **Database** | MySQL (XAMPP / MariaDB with phpMyAdmin) — 14 Relational Tables |
| **Artificial Intelligence** | Google Gemini 1.5 Flash REST API (with intelligent heuristic fallback engine) |
| **Real-time** | Socket.io |

---

## 👥 System Actors & Role-Based Permissions

SmartLearn LMS enforces strict **Role-Based Access Control (RBAC)** across three primary user roles:

| Feature / Action | 👨‍🎓 Student | 👨‍🏫 Instructor | 👑 Administrator |
|---|:---:|:---:|:---:|
| Browse & Search Public Catalog | ✅ | ✅ | ✅ |
| Enroll in Free / Paid Courses | ✅ | ❌ | ❌ |
| Multi-Gateway Checkout (Card / bKash / Nagad) | ✅ | ❌ | ❌ |
| Watch Videos & Read Lessons | ✅ | ✅ | ✅ |
| Mark Lessons Complete & Track Progress | ✅ | ❌ | ❌ |
| Take Quizzes with Countdown Timers | ✅ | ❌ | ❌ |
| View Personal Grades & Feedback | ✅ | ❌ | ❌ |
| View Printable Verifiable Certificate | ✅ | ✅ | ✅ |
| View Academic Leaderboard | ✅ | ✅ | ✅ |
| Ask AI Tutor (Context-Grounded RAG) | ✅ | ✅ | ✅ |
| Request AI Lesson Summaries | ✅ | ✅ | ✅ |
| Generate AI Study Recommendations | ✅ | ❌ | ❌ |
| Create, Edit & Delete Courses | ❌ | ✅ | ✅ |
| Manage Modules & Lessons | ❌ | ✅ | ✅ |
| Auto-Generate Quizzes with AI | ❌ | ✅ | ✅ |
| AI Essay Auto-Grader & Rubrics | ❌ | ✅ | ✅ |
| AI Plagiarism & Originality Scanner | ❌ | ✅ | ✅ |
| Instructor Earnings & 80% Sales Share | ❌ | ✅ | ❌ |
| Platform Analytics Dashboard | ❌ | ❌ | ✅ |
| Manage User Roles & Account Status | ❌ | ❌ | ✅ |
| Platform-Wide Transaction Ledger | ❌ | ❌ | ✅ |

---

## ⚡ Quick Start & Installation Guide

### Prerequisites
- **Node.js** (v18.0.0 or higher)
- **XAMPP** (Apache and MySQL running at `localhost:3306`)
- **npm** or **yarn**

---

### Step 1: Clone or Navigate to Project

```bash
cd "d:\Antigravity\Learning management system"
```

---

### Step 2: Setup and Start the Backend

1. Navigate into the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure environment variables in `.env`:
   ```ini
   PORT=5000
   NODE_ENV=development
   DB_TYPE=mysql
   MYSQL_HOST=localhost
   MYSQL_PORT=3306
   MYSQL_USER=root
   MYSQL_PASSWORD=
   MYSQL_DATABASE=smartlearn_lms
   JWT_SECRET=smartlearn_super_secret_jwt_key_2026
   JWT_EXPIRES_IN=7d
   GEMINI_API_KEY=your_gemini_api_key_here
   CLIENT_URL=http://localhost:5173
   ```
   *(Note: If `GEMINI_API_KEY` is not provided, the system seamlessly uses its built-in fallback engine, remaining 100% operational).*

4. **Seed Mock Demonstration Data**:
   Populate the database with demo users, courses, modules, lessons, quizzes, certificates, and commercial orders:
   ```bash
   npm run seed
   ```

5. Start the backend server:
   ```bash
   npm run dev
   # or
   npm start
   ```
   The backend will run at **http://localhost:5000** (Health check: `http://localhost:5000/api/health`).

---

### Step 3: Setup and Start the Frontend

1. Open a new terminal and navigate to the frontend directory:
   ```bash
   cd "d:\Antigravity\project one\frontend"
   ```
2. Install frontend dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   The frontend will run at **http://localhost:5173**.

---

## 🔑 Demo Login Credentials

The database seeder automatically provides pre-configured accounts for testing each role:

| Persona | Email Address | Password | Permissions |
|---|---|---|---|
| **👑 System Admin** | `admin@smartlearn.com` | `admin123` | Full access, user management, metrics |
| **👨‍🏫 Instructor** | `instructor1@smartlearn.com` | `instructor123` | Course authoring, AI quiz generation, essay grader |
| **👨‍🏫 Co-Instructor** | `instructor2@smartlearn.com` | `instructor123` | Course sales, earnings dashboard ($39.99 revenue) |
| **👨‍🎓 Student 1** | `student1@smartlearn.com` | `student123` | Active student with completed course & verifiable certificate |
| **👨‍🎓 Student 2** | `student2@smartlearn.com` | `student123` | New student testing enrollment & testing |

*(Pro-tip: The login screen contains one-click autofill buttons for these accounts).*

---

## 📡 REST API Documentation

### 🔐 Authentication (`/api/auth`)
- `POST /register` — Register a student or instructor account
- `POST /login` — Authenticate credentials & receive JWT token
- `GET /me` — Get authenticated user profile (Protected)
- `PUT /profile` — Update first name, last name, and bio (Protected)
- `PUT /change-password` — Change password with validation (Protected)

### 📚 Courses & Curriculum (`/api/courses`)
- `GET /` — Browse published courses (Supports `?search=`, `?category=`, `?sort=`)
- `GET /:id` — Get single course with populated modules and lessons
- `POST /` — Create course (Instructor/Admin)
- `PUT /:id` — Update course (Instructor/Admin)
- `DELETE /:id` — Delete course, modules & lessons (Instructor/Admin)
- `GET /instructor/my-courses` — Get courses owned by current instructor
- `POST /:courseId/modules` — Add module (Instructor/Admin)
- `DELETE /modules/:moduleId` — Delete module (Instructor/Admin)
- `POST /modules/:moduleId/lessons` — Add lesson (Instructor/Admin)
- `DELETE /lessons/:lessonId` — Delete lesson (Instructor/Admin)

### 📝 Enrollments & Gamification (`/api/enrollments`)
- `POST /enroll` — Enroll in a free course (Student)
- `GET /my-enrollments` — Get student's enrolled courses with progress (Student)
- `PUT /progress` — Mark lesson as completed and recalculate % (Student)
- `PUT /drop/:courseId` — Drop/unenroll from a course (Student)
- `GET /my-certificates` — Get student's earned certificates
- `GET /verify-certificate/:certNumber` — Public certificate verification
- `GET /leaderboard` — Student rankings based on points and completed courses

### 💳 Commercial Orders & Monetization (`/api/orders`)
- `POST /checkout` — Purchase course via Card, bKash, Nagad, Stripe (Student)
- `GET /my-orders` — View personal purchase receipts (Student)
- `GET /instructor/earnings` — Instructor sales & 80% revenue split (Instructor)
- `GET /admin/all` — Platform-wide financial ledger (Admin)

### 📋 Assessments & Quizzes (`/api/assessments`)
- `POST /` — Create quiz or assignment (Instructor/Admin)
- `GET /course/:courseId` — Get all assessments for a course
- `GET /:id` — Get assessment with questions (Strips answers for students)
- `POST /:assessmentId/questions` — Add question manually (Instructor/Admin)

### ✍️ Submissions & Auto-Grading (`/api/submissions`)
- `POST /` — Submit answers; auto-grades MCQs and saves grade record (Student)
- `GET /my-submissions` — View personal submission history & scores (Student)
- `PUT /grade/:submissionId` — Instructor manual score & feedback (Instructor/Admin)

### 💬 Discussion Forums (`/api/discussions`)
- `POST /` — Create discussion thread
- `GET /course/:courseId` — Get all threads for a course
- `GET /:id` — Get thread with all peer replies
- `POST /:discussionId/replies` — Post reply to thread

### 🤖 Google Gemini AI (`/api/ai`)
- `POST /chat` — AI Virtual Tutor answering using course lesson context (RAG)
- `POST /generate-quiz` — Auto-generates MCQ questions from lesson text
- `POST /summarize` — Generates bulleted lesson summary & takeaways
- `POST /recommendations` — Analyzes student scores and recommends topics
- `POST /grade-essay` — Evaluates student essay against rubric criteria
- `POST /check-plagiarism` — Scans submission text for similarity & originality

### 👑 Administration (`/api/admin`)
- `GET /dashboard` — System statistics (total users, enrollments, courses)
- `GET /users` — Paginated user directory with search and role filters
- `PUT /users/:id/role` — Promote/demote user role (Admin only)
- `PUT /users/:id/toggle-status` — Activate/Suspend user account (Admin only)
- `DELETE /users/:id` — Delete user account (Admin only)

---

## 📂 Project Directory Structure

```text
d:\Antigravity\project one\
├── README.md                          # Main project overview & setup guide
├── CODE_EXPLANATION.md                # Comprehensive code working procedure
├── backend/
│   ├── .env                           # Server environment variables
│   ├── .env.example                   # Template environment file
│   ├── package.json                   # Backend dependencies & npm scripts
│   ├── server.js                      # Main Express & Socket.io entry point
│   ├── config/
│   │   ├── db.js                      # MySQL connection initializer
│   │   ├── mysql.js                   # MySQL connection pool & table DDL definitions
│   │   └── mysqlModel.js              # MySQL Active Model & Query Builder layer
│   ├── middleware/
│   │   ├── auth.js                    # JWT verification & RBAC authorization
│   │   ├── errorHandler.js            # Global error handling middleware
│   │   ├── rateLimiters.js            # Login / OTP / API / AI rate limits
│   │   ├── validate.js                # express-validator request rules
│   │   ├── upload.js                  # Multer file upload configuration
│   │   └── uploadsGuard.js            # Signed links for lesson documents in /uploads
│   ├── models/                        # MySQL table models (Active Record) — users, courses, orders, mail, OTP, …
│   │   ├── User.js, Course.js, Module.js, Lesson.js, Enrollment.js
│   │   ├── Assessment.js, Question.js, Submission.js, Grade.js, Order.js
│   │   └── Discussion.js, Reply.js, Notification.js, Certificate.js
│   ├── controllers/                   # Business logic handlers
│   │   ├── authController.js, courseController.js, enrollmentController.js
│   │   ├── assessmentController.js, submissionController.js, discussionController.js
│   │   ├── notificationController.js, adminController.js, emailController.js
│   │   └── orderController.js, scheduleController.js, payoutController.js, …
│   ├── routes/                        # Express REST routers
│   ├── ai/                            # AI subsystem — use require('./ai') from any controller
│   │   ├── index.js                   # Single entry point: summarizeText, generateQuizQuestions, …
│   │   ├── providers/                 # Gemini, OpenAI, Anthropic adapters + router
│   │   ├── skills/                    # Tutor, quiz, summary, grading, plagiarism, study plan
│   │   ├── agents/                    # Multi-step workflows (tutor, curriculum, evaluator)
│   │   └── controllers/, routes/, models/   # /api/ai and admin AI management
│   ├── seed/
│   │   └── seedData.js                # Database seeder with mock data
│   └── utils/                         # mailer, emailTemplates, shurjopay, scheduler, streamToken, …
└── frontend/
    ├── package.json                   # Frontend dependencies
    ├── vite.config.js                 # Vite bundler & API proxy configuration
    ├── tailwind.config.js             # Tailwind CSS theme settings
    ├── src/
    │   ├── main.jsx                   # React entry point
    │   ├── App.jsx                    # Root router with role guards
    │   ├── index.css                  # Global styles & Tailwind directives
    │   ├── api/
    │   │   └── axios.js               # Axios instance with auth interceptor
    │   ├── context/
    │   │   └── AuthContext.jsx        # Authentication state provider
    │   ├── components/                # Reusable UI components
    │   │   ├── Navbar.jsx, Footer.jsx, Modal.jsx, OtpInput.jsx
    │   │   ├── CourseCard.jsx, StatCard.jsx, EmptyState.jsx
    │   │   ├── LoadingSpinner.jsx, ProtectedRoute.jsx, QuizQuestion.jsx
    │   └── pages/                     # Application views
    │       ├── Home.jsx, Login.jsx, Register.jsx, Dashboard.jsx
    │       ├── CourseList.jsx, CourseDetail.jsx, LearningPage.jsx
    │       ├── CreateCourse.jsx, EditCourse.jsx, ManageCourses.jsx
    │       ├── TakeQuiz.jsx, Grades.jsx, Discussions.jsx
    │       ├── AIChatbot.jsx, AdminPanel.jsx, AdminUsers.jsx, Profile.jsx
    │       ├── Leaderboard.jsx, CertificateView.jsx
    │       ├── AIAssignmentGrader.jsx, InstructorEarnings.jsx
```

---

## 🎓 Practicum & Evaluation Highlights

When presenting this project for your **IUBAT Practicum Examination**, highlight these points:
1. **End-to-End MERN Stack Architecture**: Complete separation of concerns, clean RESTful conventions, and secure database interactions.
2. **Context-Aware AI Tutor (RAG Pattern)**: Rather than generic chatbots, the AI reads actual course lessons to answer questions accurately.
3. **Automated Assessment Pipeline**: Instructors can generate quizzes with one click using AI, and students receive immediate automated grading.
4. **Verifiable Progress & Certification**: Real-time progress bars calculate completion across dynamic modules and issue completion certificates upon 100% completion.
5. **Real-World Business Model**: Realistic course monetization with Card and mobile banking payments (bKash/Nagad), and 80/20 instructor revenue sharing.
