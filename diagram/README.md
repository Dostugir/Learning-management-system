# SmartLearn LMS — Design Diagrams (v2, Dec 2026)

Open any `.drawio` file with [draw.io / diagrams.net](https://app.diagrams.net) (desktop app or the VS Code
"Draw.io Integration" extension). Multi-sheet files have tabs at the bottom of the editor.

| # | File | Sheets |
|---|------|--------|
| 1 | `01_ERD_SmartLearn_LMS.drawio` | Physical ERD (31 MySQL tables, crow's-foot; v2 tables marked) · Complete conceptual ERD (Chen) — all 31 entities, every attribute (keys, unique, foreign-key, multivalued, derived) and every relationship |
| 2 | `02_Class_Diagram.drawio` | Domain model (entities incl. LectureSession, Announcement, MediaAccessLog, InstructorPayout) · AI subsystem & request pipeline with usage logging |
| 3 | `03_Data_Flow_Diagram.drawio` | Level 0 context · Level 1 (8 processes, 15 stores) · Level 2 for 3.0 Payments & Enrollment · Level 2 for 6.0 AI Services |
| 4 | `04_Activity_Diagrams.drawio` | Registration & login (lockout, reset) · Enrollment & checkout · Learning & certification · Quiz attempt & grading · AI tutor · AI provider configuration · **Protected video playback** · **Lecture scheduling & release** |
| 5 | `05_Swimlane_Diagrams.drawio` | Course publishing & approval · Paid enrollment & payment approval · Withdrawal & refund · Assignment grading with AI · Instructor payout |
| 6 | `06_Use_Case_Diagram.drawio` | Actors, system boundary, include / extend relationships (incl. scheduling, protected streaming, admin oversight) |
| 7 | `07_Sequence_Diagrams.drawio` | Login · Paid checkout with admin approval · AI tutor chat with fallback · **Protected video stream** |
| 8 | `08_State_Machine_Diagrams.drawio` | Course, Order, Enrollment, WithdrawalRequest, Submission, AIProvider, **LectureSession** lifecycles |
| 9 | `09_System_Architecture.drawio` | Logical layers & components · Deployment (dev environment + proposed production) |

## Conventions

- Colours mean the same thing on every sheet: **blue** identity / user actions, **green** content / system
  actions, **yellow** learning progress / decisions, **orange** assessment / admin actions,
  **purple** commerce / external entities, **red** community / errors, **slate** AI.
- **Dashed grey** now marks only things outside the codebase: the simulated payment gateway and the proposed
  production deployment.
- Each sheet has a title block (bottom-right) with revision, date and sheet number.

## Gaps found in review — all resolved in v2

| Gap | Resolution |
|-----|------------|
| Instructor payouts | `instructor_payouts` table, `/api/payouts` API, Earnings → Payout panel, Admin → Payouts tab |
| Forgot / reset password | Hashed 30-minute single-use tokens, email via nodemailer (dev link when SMTP is not set), new pages |
| Live notifications | Socket.io with JWT handshake, private user rooms, toast + badge update in the navbar |
| AI usage / cost logging | `ai_usage_logs` written by every skill call; Admin → AI Usage dashboard |
| Audit log | `audit_logs` + route-level audit middleware; Admin → Audit Trail with CSV export |
| Rate limiting & input validation | `express-rate-limit` (API / auth / reset / AI / media) and `express-validator` rules |
| Instructor grading screen | `/instructor/grading` queue with AI score suggestions; ownership checks added to the API |
| Manual question authoring | Question bank modal in the course editor (MCQ, true/false, short answer, essay) |
| Letter grade | Bangladesh UGC scale (A+ … F) computed on every grade |
| Submission "returned" status | Instructors can grade and return work for revision |

Still outside the codebase: a real payment gateway (needs merchant credentials) and DRM-level video protection
(needs a Widevine / FairPlay licence server).
