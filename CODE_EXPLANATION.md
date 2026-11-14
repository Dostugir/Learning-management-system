# 📖 SmartLearn LMS — Code Architecture & Working Procedure Guide

> **This document explains the technical working procedure, internal logic, execution flows, and architectural design of the SmartLearn Learning Management System.**

---

## 📑 Table of Contents

1. [Architectural Pattern & Directory Logic](#1-architectural-pattern--directory-logic)
2. [Server Bootstrapping & Lifecycle](#2-server-bootstrapping--lifecycle)
3. [Database Design & Relational Data Flow](#3-database-design--relational-data-flow)
4. [Authentication & Authorization Pipeline](#4-authentication--authorization-pipeline)
5. [Core Business Logic & Controller Walkthrough](#5-core-business-logic--controller-walkthrough)
6. [Commercial Monetization & Revenue Sharing Engine](#6-commercial-monetization--revenue-sharing-engine)
7. [The AI Integration Pipeline (Google Gemini)](#7-the-ai-integration-pipeline-google-gemini)
8. [Gamification & Verifiable Certification](#8-gamification--verifiable-certification)
9. [Frontend Architecture & State Management](#9-frontend-architecture--state-management)
10. [End-to-End User Execution Scenarios](#10-end-to-end-user-execution-scenarios)
11. [Error Handling & Security Architecture](#11-error-handling--security-architecture)

---

## 1. Architectural Pattern & Directory Logic

The system is engineered following the **Model-View-Controller (MVC)** and **Separation of Concerns (SoC)** patterns:

```text
[ Client (Browser) ]
       │
       ▼ (React.js Components)
[ Axios HTTP Client ] ── (Attaches Bearer JWT)
       │
       ▼ (REST Endpoints)
[ Express Middleware Stack ]
       │ 1. Helmet (Security Headers)
       │ 2. CORS (Origin Validation)
       │ 3. express.json (Body Parsing)
       │ 4. protect (JWT Verification)
       │ 5. authorize (RBAC Role Checks)
       ▼
[ Controller Layer ] ── (Validates business logic & inputs)
       │
       ├──► [ Services Layer ] (aiService: calls Google Gemini REST API)
       │
       ▼
[ Mongoose Models ] ── (Enforces schema constraints, hooks & hashes)
       │
       ▼
[ MongoDB Database ]
```

### Why this structure?
- **Decoupled API & Client**: The backend serves clean RESTful JSON, allowing the React frontend to operate as an independent Single-Page Application (SPA).
- **Extensible AI Layer**: AI capabilities are isolated in `backend/services/aiService.js`, meaning the underlying AI provider can be upgraded or switched without altering controller code.
- **Enterprise-Grade Reliability**: Both database constraints and runtime validation are applied in tandem.

---

## 2. Server Bootstrapping & Lifecycle

### Entry Point: `backend/server.js`

1. **Environment Initialization**:
   `dotenv.config()` loads variables from `.env` (`PORT`, `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`).
2. **Database Connection**:
   Calls `connectDB()` in `config/db.js`, which wraps `mongoose.connect()` in a retry mechanism with connection event listeners.
3. **HTTP & WebSocket Setup**:
   An HTTP server wraps the Express instance, attaching `Socket.io` with origin validation:
   ```javascript
   const server = http.createServer(app);
   const io = new Server(server, { cors: { origin: process.env.CLIENT_URL } });
   ```
4. **Middleware Pipeline**:
   - `helmet()` disables unsafe browser features and enforces security headers.
   - `cors()` restricts API communication to authorized clients.
   - `express.json({ limit: '10mb' })` enables JSON payload parsing.
   - Static asset serving for uploaded lecture files via `/uploads`.
5. **Route Mounting**:
   All feature routers are mounted with predictable namespaces under `/api/*`:
   - `/api/auth`, `/api/courses`, `/api/enrollments`, `/api/assessments`, `/api/submissions`, `/api/discussions`, `/api/notifications`, `/api/admin`, `/api/ai`, `/api/orders`.
6. **Centralized Error Handler**:
   Any unhandled error in asynchronous controllers is forwarded to `middleware/errorHandler.js` using `next(error)`.

---

## 3. Database Design & Relational Data Flow

The database uses **MongoDB** managed through **Mongoose schemas**. Although MongoDB is a document store, SmartLearn implements robust relational references (`ref`) to maintain clean relationships across 14 collections:

```mermaid
erDiagram
    User ||--o{ Course : "creates (as instructor)"
    User ||--o{ Enrollment : "enrolls in (as student)"
    User ||--o{ Order : "purchases"
    Course ||--o{ Order : "sold via"
    Course ||--o{ Enrollment : "has"
    Course ||--o{ Module : "contains"
    Module ||--o{ Lesson : "contains"
    Course ||--o{ Assessment : "evaluates"
    Assessment ||--o{ Question : "contains"
    Assessment ||--o{ Submission : "receives"
    User ||--o{ Submission : "submits"
    Submission ||--o| Grade : "generates"
    Course ||--o{ Discussion : "hosts"
    Discussion ||--o{ Reply : "contains"
    User ||--o{ Notification : "receives"
    User ||--o{ Certificate : "earns"
```

### Key Schema Features:
1. **Hierarchical Content Model**:
   `Course` ➔ `Module` ➔ `Lesson`.
   - A Course contains ordered Modules.
   - Each Module contains ordered Lessons (which support text, video URLs, or PDF links).
   - This ensures content can be rearranged without breaking course integrity.
2. **Enrollment & Progress Calculation**:
   - `Enrollment` stores an array of `completedLessons` (ObjectIds).
   - Whenever a student finishes a lesson, the percentage is dynamically recalculated:
     $$\text{Progress} = \min\left(100, \text{round}\left(\frac{\text{Completed Lessons}}{\text{Total Course Lessons}} \times 100\right)\right)$$
3. **Auto-Certificate Trigger**:
   When `progress == 100`, the enrollment controller automatically issues a unique `Certificate` record and sends an in-app celebration alert.

---

## 4. Authentication & Authorization Pipeline

Security is implemented using **JSON Web Tokens (JWT)** and **Bcrypt password hashing**:

```text
[ Client Login Request ]
       │ POST /api/auth/login (email, password)
       ▼
[ User.findOne({ email }).select('+password') ]
       │
       ▼
[ user.comparePassword(password) ] ── (bcrypt.compare)
       │
       ├──► If invalid: Return 401 Unauthorized
       │
       ▼ If valid:
[ user.generateAuthToken() ] ── (jwt.sign with role & id)
       │
       ▼
[ Return Token + User Profile JSON to Client ]
       │
       ▼ (Stored in localStorage on Frontend)
[ Subsequent Protected Requests ]
       │ Header: "Authorization: Bearer <token>"
       ▼
[ protect Middleware ] ── (jwt.verify)
       │
       ▼ (Decodes payload & attaches req.user)
[ authorize('instructor', 'admin') Middleware ]
       │
       ├──► If role doesn't match: Return 403 Forbidden
       ▼
[ Controller Executes Action ]
```

### Password Security:
Passwords are never stored in plaintext. In `backend/models/User.js`:
- A **Mongoose pre-save hook** checks `user.isModified('password')`.
- If modified, it generates a salt with `bcrypt.genSalt(10)` and hashes the password before persistence.
- The `password` field has `select: false` by default, preventing accidental leaks in API responses.

---

## 5. Core Business Logic & Controller Walkthrough

### 1. `authController.js`
- **`register`**: Validates required fields, checks for duplicate email addresses, assigns selected role (defaults to `student`), hashes password, and returns a signed token.
- **`login`**: Checks active status (`isActive`), compares passwords with `bcrypt`, and responds with JWT.
- **`updateProfile`** & **`changePassword`**: Allows users to customize bios or update credentials with old-password verification.

### 2. `courseController.js`
- **`getAllCourses`**: Powers the public catalog with regex search across titles/descriptions, category filtering, and sorting (`newest`, `popular`, `rating`).
- **`getCourseById`**: Executes a two-level join: finds the course, finds its modules, finds lessons belonging to those modules, and nests them into a unified JSON tree.
- **`createCourse` / `updateCourse` / `deleteCourse`**: Enforces that only the creator instructor or an admin can modify course content. Deleting a course cascades deletion to its modules and lessons.

### 3. `enrollmentController.js`
- **`enrollInCourse`**: Prevents duplicate enrollment, initializes student progress at 0%, increments the course's `enrollmentCount`, and notifies both student and instructor.
- **`updateProgress`**: Appends the completed lesson ID to a unique set, calculates completion percentage against total course lessons, and triggers certificate creation if 100% is reached.
- **`getMyCertificates` & `verifyCertificate`**: Allows students to view credentials and enables public verification by certificate number.
- **`getLeaderboard`**: Aggregates top students by combining completed courses and quiz scores.

### 4. `assessmentController.js` & `submissionController.js`
- **Assessment Privacy Protection**: When a student retrieves a quiz via `getAssessmentById`, the controller automatically strips the `isCorrect` booleans from options, preventing students from inspecting network requests to cheat.
- **Automated Grading Engine**:
  When a student submits answers to `/api/submissions`:
  1. The controller loads all questions and answer keys from MongoDB into an in-memory Map.
  2. For `mcq` questions, it compares the student's chosen option index against the question's `isCorrect` index.
  3. For `truefalse` questions, it performs case-insensitive equality checks.
  4. It sums the points, calculates the percentage, sets status to `'graded'`, and automatically creates a formal `Grade` record.
  5. The student receives immediate feedback and a notification.

### 5. `discussionController.js`
- Provides community forums. Instructors can pin announcements to the top of the course board, and students can post questions and threaded replies.

### 6. `adminController.js`
- Aggregates platform KPIs (total users, courses, enrollments, quizzes).
- Allows administrators to change user roles, activate or suspend accounts, and inspect draft/archived courses.

---

## 6. Commercial Monetization & Revenue Sharing Engine

### Controller: `orderController.js`

In modern commercial LMS platforms (such as Udemy, Coursera, Teachable, and 10 Minute School), instructors sell courses and receive an automated revenue split:

```text
[ Student Selects Paid Course ($49.99) ]
       │
       ▼
[ Opens Checkout Modal ]
       │ Selects Payment Method: Card / bKash / Nagad / Stripe
       ▼
[ POST /api/orders/checkout ]
       │
       ├──► 1. Generates Unique Transaction ID (TXN-...)
       ├──► 2. Calculates Revenue Split:
       │       - Instructor Share: $49.99 * 0.80 = $39.99 (80%)
       │       - Platform Commission: $49.99 * 0.20 = $10.00 (20%)
       ├──► 3. Creates Order Document in MongoDB
       ├──► 4. Auto-Enrolls Student into Course
       └──► 5. Sends Real-Time Sale Notifications to Student & Instructor
```

- **Instructor Earnings Dashboard** (`/instructor/earnings`): Instructors can inspect total gross revenue, their 80% net earnings, transaction logs, and request payouts.
- **Platform Ledger** (`/api/orders/admin/all`): System administrators can review platform-wide turnover and commission earnings.

---

## 7. The AI Integration Pipeline (Google Gemini)

All AI features are implemented in `backend/services/aiService.js` and exposed via `backend/controllers/aiController.js`.

### 1. Context-Aware AI Course Tutor (RAG Pattern)
```text
[ Student Question ]
       │
       ▼
[ Fetch Course Lessons from Database ]
       │ (Retrieves titles & lesson content)
       ▼
[ Build Augmented System Prompt ]
       │ Context: "You are an AI Tutor for [Course Name]..."
       │ Grounding Data: [Lesson 1 text + Lesson 2 text...]
       ▼
[ Send to Google Gemini 1.5 Flash API ]
       │
       ▼
[ Return Course-Specific Answer to Student ]
```

### 2. Automated Quiz Question Generator
- Instructors supply a course ID or lesson text.
- The AI prompt instructs Gemini to act as an educational assessment designer:
  ```text
  "Generate 5 multiple-choice questions (MCQs) of medium difficulty based on the content...
  Respond strictly with a valid JSON array matching the schema..."
  ```
- The controller cleans the response, parses the JSON, and creates `Question` records associated with the quiz in MongoDB.

### 3. Content Summarizer
- Students click **"AI Summarize Lesson"** inside any classroom.
- Gemini extracts a 2-3 sentence overview, 4 key takeaways, and a revision checklist.

### 4. AI-Assisted Essay & Assignment Auto-Grader
- Evaluates student essay submissions against assignment prompts and academic rubrics.
- Generates suggested scores, rubric criteria breakdown (understanding, clarity, technical accuracy), strengths, and areas for improvement.

### 5. AI Plagiarism & Originality Checker
- Scans student submissions for text similarity, originality percentage (0-100%), and AI-generation likelihood (Low, Moderate, High).

### 6. Built-in Heuristic Fallback Engine
To guarantee that the application remains **100% operational** during presentations and offline evaluation:
- If `GEMINI_API_KEY` is omitted, invalid, or reaches rate limits, the service catches the error and activates its internal heuristic engine.
- The chatbot, quiz generator, summarizer, essay grader, and plagiarism detector continue to return valid responses, ensuring no crashes during testing.

---

## 8. Gamification & Verifiable Certification

### 1. Cryptographically Verifiable Certificates (`/certificate/:certNumber`)
- Once a student completes all lessons in an enrolled course (`progress === 100`), the system automatically issues a Certificate record with an auto-generated unique identifier (`CERT-<timestamp>-<rand>`).
- Anyone can verify the credential by visiting the public link `/certificate/:certNumber`.
- The view is styled as a formal academic diploma, complete with institutional seal, honors designation, and print-to-PDF formatting.

### 2. Student Honor Roll & Leaderboard (`/leaderboard`)
- Dynamically ranks learners based on completed courses and assessment averages using an academic scoring formula:
  $$\text{Points} = (\text{Completed Courses} \times 100) + (\text{Average Grade} \times 2)$$
- The top 3 learners are celebrated on Gold, Silver, and Bronze podiums.

---

## 9. Frontend Architecture & State Management

The frontend is built using **React 18** with **Vite** and **Tailwind CSS**.

### 1. Centralized Session Management (`AuthContext.jsx`)
- `AuthContext` provides global authentication state: `user`, `token`, `isAuthenticated`, `isStudent`, `isInstructor`, `isAdmin`.
- On application mount, it inspects `localStorage` for an existing token and verifies it with `/api/auth/me`.
- If the token is valid, the session is restored seamlessly without re-login.

### 2. Network Layer with Interceptors (`api/axios.js`)
- An Axios instance with base URL `http://localhost:5000/api`.
- **Request Interceptor**: Automatically reads `smartlearn_token` from `localStorage` and injects the HTTP header:
  `Authorization: Bearer <token>`.
- **Response Interceptor**: Automatically catches `401 Unauthorized` responses and cleans up expired sessions, redirecting the user to `/login`.

### 3. Route Protection (`ProtectedRoute.jsx`)
Guards access to private pages based on authentication status and user roles:
```jsx
<Route
  path="/manage-courses"
  element={
    <ProtectedRoute allowedRoles={['instructor', 'admin']}>
      <ManageCourses />
    </ProtectedRoute>
  }
/>
```

---

## 10. End-to-End User Execution Scenarios

### Scenario A: Student Learning Journey
1. **Discovery**: Student visits `/courses`, searches by keyword or selects "Web Development" category.
2. **Checkout / Enrollment**: Clicks **"Enroll in Course"**. For paid courses, opens checkout modal, selects payment method (Card / bKash), and completes purchase.
3. **Classroom Study**:
   - Sidebar displays all modules and lessons.
   - Student clicks a lesson; video or markdown lecture loads.
   - Student clicks **"AI Summarize Lesson"**; Gemini condenses the notes into key bullet points.
   - Student clicks **"Mark Lesson as Complete"**; progress updates to 50%.
4. **Assessment**:
   - Student navigates to the quiz tab and opens `/course/:id/quiz/:assessmentId`.
   - Countdown timer activates.
   - Student selects answers and clicks **"Submit Assessment"**.
   - Backend auto-grades the answers, creates a `Grade` entry, and displays the score with correct answer explanations.
5. **Certification & Leaderboard**:
   - Upon completing the final lesson, progress hits 100%.
   - Student receives a verifiable certificate and rises up the `/leaderboard`.

### Scenario B: Instructor Course & AI Assessment Creation
1. **Course Authoring**: Instructor clicks **"Create Course"**, sets title, category, description, and price ($).
2. **Curriculum Design**: In `/edit-course/:id`, instructor adds Modules and text/video lessons.
3. **AI Assessment Generation**:
   - Instructor clicks **"AI Quiz Generator"**, selects difficulty, and Gemini automatically generates MCQs with answer keys.
4. **AI Evaluation Suite**:
   - In `/ai-grader`, instructor pastes student written answers to receive AI rubric evaluations and originality/plagiarism scans.
5. **Commercial Earnings**:
   - In `/instructor/earnings`, instructor reviews sales volume and 80% revenue share profits.

### Scenario C: Administrator Platform Management
1. **Oversight**: Admin logs in and opens `/admin` to review KPI metrics.
2. **User Administration**: Opens `/admin/users` to search accounts, promote users to instructors, or deactivate accounts.

---

## 11. Error Handling & Security Measures

| Security / Robustness Feature | Implementation Mechanism |
|---|---|
| **Input Validation** | Controllers check for required fields, lengths, and valid types before saving. |
| **Password Hashing** | Bcrypt with 10 salt rounds executed in Mongoose pre-save hooks. |
| **Token Authentication** | JWT tokens signed with HMAC SHA-256 and verified on every protected request. |
| **Route Protection (RBAC)** | `authorize` middleware blocks unauthorized users before controllers execute. |
| **API Parameter Pollution & XSS** | Body parsing limits (`10mb`) and Helmet HTTP security headers. |
| **CORS Policy** | Whitelist configured to allow only the React frontend origin. |
| **AI Resilience** | Automatic heuristic fallback engine prevents server errors if AI quotas are reached. |
| **404 & Global Error Middleware** | Standardized error response JSON schema ensuring no server crashes or stack trace leaks. |
