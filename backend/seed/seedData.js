/**
 * ============================================================
 * SmartLearn Academy - Database Seeder
 * ============================================================
 *
 * Populates MySQL database with rich multi-level courses,
 * stacked credential programs, preview lessons, learner reviews,
 * enrollments, certificates, orders, and discussion threads.
 *
 * Usage:
 *   npm run seed
 */

const connectDB = require('../config/db');
const dotenv = require('dotenv');

dotenv.config();

const User = require('../models/User');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Assessment = require('../models/Assessment');
const Question = require('../models/Question');
const Enrollment = require('../models/Enrollment');
const Grade = require('../models/Grade');
const Submission = require('../models/Submission');
const Discussion = require('../models/Discussion');
const Reply = require('../models/Reply');
const Notification = require('../models/Notification');
const Certificate = require('../models/Certificate');
const Order = require('../models/Order');
const Program = require('../models/Program');
const ProgramCourse = require('../models/ProgramCourse');
const Review = require('../models/Review');
const Bookmark = require('../models/Bookmark');
const LessonNote = require('../models/LessonNote');
const EnterpriseInquiry = require('../models/EnterpriseInquiry');

const seedDatabase = async () => {
  try {
    console.log('Connecting to MySQL XAMPP database...');
    await connectDB();
    console.log('✅ Connected to MySQL XAMPP for seeding.');

    console.log('🧹 Clearing old collections...');
    await Promise.all([
      EnterpriseInquiry.deleteMany(),
      LessonNote.deleteMany(),
      Bookmark.deleteMany(),
      Review.deleteMany(),
      ProgramCourse.deleteMany(),
      Program.deleteMany(),
      Notification.deleteMany(),
      Reply.deleteMany(),
      Discussion.deleteMany(),
      Certificate.deleteMany(),
      Order.deleteMany(),
      Grade.deleteMany(),
      Submission.deleteMany(),
      Question.deleteMany(),
      Assessment.deleteMany(),
      Enrollment.deleteMany(),
      Lesson.deleteMany(),
      Module.deleteMany(),
      Course.deleteMany(),
      User.deleteMany(),
    ]);

    console.log('🌱 Seeding Users...');
    await User.create({
      firstName: 'System',
      lastName: 'Administrator',
      email: 'admin@smartlearn.com',
      password: 'admin123',
      role: 'admin',
      bio: 'Lead Academic Platform Administrator at SmartLearn Academy.',
    });

    const instructor1 = await User.create({
      firstName: 'Dr. Sarah',
      lastName: 'Hasan',
      email: 'instructor1@smartlearn.com',
      password: 'instructor123',
      role: 'instructor',
      bio: 'Director of Applied AI Research & Senior Faculty in Machine Learning Systems.',
    });

    const instructor2 = await User.create({
      firstName: 'Prof. Tariq',
      lastName: 'Rahman',
      email: 'instructor2@smartlearn.com',
      password: 'instructor123',
      role: 'instructor',
      bio: 'Principal Systems Architect & Professor of Distributed Web Engineering.',
    });

    const student1 = await User.create({
      firstName: 'Nahid',
      lastName: 'Islam',
      email: 'student1@smartlearn.com',
      password: 'student123',
      role: 'student',
      bio: 'Software engineering learner specializing in Full-Stack Systems & Applied AI.',
    });

    const student2 = await User.create({
      firstName: 'Ayesha',
      lastName: 'Siddiqua',
      email: 'student2@smartlearn.com',
      password: 'student123',
      role: 'student',
      bio: 'Data analytics & software architecture fellow.',
    });

    await User.create({
      firstName: 'Tanvir',
      lastName: 'Ahmed',
      email: 'student3@smartlearn.com',
      password: 'student123',
      role: 'student',
      bio: 'Cloud security and backend developer.',
    });

    console.log('🌱 Seeding Courses, Modules, Lessons & Assessments...');

    // COURSE 1
    const course1 = await Course.create({
      title: 'Full-Stack Web Engineering with React & Node.js',
      description:
        'Design production-grade REST APIs, relational MySQL schemas, JWT security pipelines, and responsive React interfaces deployed to the cloud.',
      category: 'Web Development',
      price: 0,
      thumbnail:
        'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=80',
      status: 'published',
      instructor: instructor2._id,
      rating: 4.9,
      enrollmentCount: 1240,
      level: 'Intermediate',
      durationWeeks: 8,
      effortHours: 6,
      language: 'English',
      institutionName: 'Institute of Software Architecture',
      credentialType: 'Course',
      auditAvailable: true,
      learningOutcomes: [
        'Architect modular REST APIs with Express middleware and RBAC protection',
        'Model normalized MySQL relational schemas with foreign keys and indexes',
        'Build stateful React 18 applications with Tailwind design tokens',
        'Deploy real-time Socket.io notification channels and secure JWT sessions',
      ],
      skills: ['React 18', 'Node.js', 'Express', 'MySQL', 'REST APIs', 'JWT Security'],
    });

    const c1_mod1 = await Module.create({
      course: course1._id,
      title: 'Client-Server Systems & HTTP Design',
      description: 'Understand stateless protocols, REST semantics, and Express request lifecycles.',
      order: 1,
    });

    const c1_lessons = await Lesson.create([
      {
        module: c1_mod1._id,
        title: 'Client-Server Architecture and HTTP Semantics',
        contentType: 'text',
        isFreePreview: true,
        content: `### Client-Server Architecture Overview\n\nModern web platforms partition responsibilities between client interfaces and stateless application servers.\n\nKey Concepts:\n1. **HTTP Verbs**: GET (idempotent reads), POST (creation), PUT/PATCH (updates), DELETE (removal).\n2. **Status Semantics**: 200 OK, 201 Created, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found.\n3. **Statelessness**: Every API call carries explicit authentication context (such as JWT Bearer headers).`,
        duration: 18,
        order: 1,
      },
      {
        module: c1_mod1._id,
        title: 'Node.js and Express Middleware Pipelines',
        contentType: 'text',
        isFreePreview: false,
        content: `### Building Resilient Express Pipelines\n\nExpress structures request processing into composable middleware functions.\n\n- Security headers via Helmet & CORS configuration\n- JSON payload parsing and size limits\n- Route-level JWT authentication and role guards\n- Centralized error formatting middleware`,
        duration: 25,
        order: 2,
      },
    ]);

    const c1_mod2 = await Module.create({
      course: course1._id,
      title: 'Relational Schema Modeling & MySQL',
      description: 'Master primary/foreign key integrity, connection pooling, and indexing.',
      order: 2,
    });

    await Lesson.create({
      module: c1_mod2._id,
      title: 'Designing Normalized SQL Tables in MySQL',
      contentType: 'text',
      isFreePreview: false,
      content: `### Relational Database Engineering\n\nRelational databases guarantee data consistency across users, enrollments, orders, and certificates.\n\nBest Practices:\n- Enforce foreign keys with explicit ON DELETE / ON UPDATE rules\n- Index lookup columns such as email, category, and course IDs\n- Reuse pooled database connections for high concurrency`,
      duration: 30,
      order: 1,
    });

    const c1_quiz = await Assessment.create({
      course: course1._id,
      title: 'Web Architecture & Express Mastery Check',
      description: 'Evaluate your mastery of HTTP protocols, Express middleware, and MySQL pooling.',
      type: 'quiz',
      totalMarks: 20,
      passingMarks: 10,
      duration: 15,
      isPublished: true,
    });

    await Question.create([
      {
        assessment: c1_quiz._id,
        questionText: 'Which HTTP status code indicates a resource was successfully created?',
        type: 'mcq',
        options: [
          { text: '200 OK', isCorrect: false },
          { text: '201 Created', isCorrect: true },
          { text: '204 No Content', isCorrect: false },
          { text: '304 Not Modified', isCorrect: false },
        ],
        marks: 5,
        explanation: '201 Created signals that the request succeeded and created a new server resource.',
        order: 1,
      },
      {
        assessment: c1_quiz._id,
        questionText: 'Which Express middleware parses incoming JSON request bodies?',
        type: 'mcq',
        options: [
          { text: 'express.static()', isCorrect: false },
          { text: 'express.json()', isCorrect: true },
          { text: 'express.router()', isCorrect: false },
          { text: 'express.urlencoded()', isCorrect: false },
        ],
        marks: 5,
        explanation: 'express.json() parses JSON payloads into req.body.',
        order: 2,
      },
      {
        assessment: c1_quiz._id,
        questionText: 'True or False: Standard HTTP is inherently a stateful protocol.',
        type: 'truefalse',
        options: [
          { text: 'True', isCorrect: false },
          { text: 'False', isCorrect: true },
        ],
        marks: 5,
        correctAnswer: 'false',
        explanation: 'HTTP is stateless; sessions rely on tokens or cookies.',
        order: 3,
      },
      {
        assessment: c1_quiz._id,
        questionText: 'Why do production Node.js backends use MySQL connection pooling?',
        type: 'mcq',
        options: [
          { text: 'To render frontend CSS', isCorrect: false },
          { text: 'To reuse open database connections across concurrent requests', isCorrect: true },
          { text: 'To bypass password hashing', isCorrect: false },
          { text: 'To compress video streams', isCorrect: false },
        ],
        marks: 5,
        explanation: 'Pooling eliminates handshake overhead per query.',
        order: 4,
      },
    ]);

    // COURSE 2
    const course2 = await Course.create({
      title: 'Artificial Intelligence & Applied RAG Systems',
      description:
        'Build practical AI tutors, automated evaluators, semantic retrieval pipelines, and prompt-engineered workflows powered by modern LLMs.',
      category: 'Artificial Intelligence',
      price: 49,
      thumbnail:
        'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=900&q=80',
      status: 'published',
      instructor: instructor1._id,
      rating: 4.8,
      enrollmentCount: 980,
      level: 'Intermediate',
      durationWeeks: 6,
      effortHours: 5,
      language: 'English',
      institutionName: 'Center for Machine Intelligence',
      credentialType: 'Certificate',
      auditAvailable: true,
      learningOutcomes: [
        'Differentiate supervised, unsupervised, and reinforcement learning paradigms',
        'Architect Retrieval-Augmented Generation (RAG) workflows grounded in course corpora',
        'Design rubric-aligned automated grading prompts with structured JSON output',
        'Evaluate LLM hallucinations, latency, and safety guardrails',
      ],
      skills: ['Machine Learning', 'RAG Architecture', 'Google Gemini', 'Prompt Engineering', 'NLP'],
    });

    const c2_mod1 = await Module.create({
      course: course2._id,
      title: 'Machine Learning & Neural Foundations',
      description: 'Supervised vs unsupervised learning, loss landscapes, and evaluation metrics.',
      order: 1,
    });

    await Lesson.create([
      {
        module: c2_mod1._id,
        title: 'Supervised, Unsupervised & Reinforcement Paradigms',
        contentType: 'text',
        isFreePreview: true,
        content: `### Core Learning Paradigms\n\n1. **Supervised Learning**: Learns mappings from labeled examples (classification, regression).\n2. **Unsupervised Learning**: Discovers latent structure without labels (clustering, dimensionality reduction).\n3. **Reinforcement Learning**: Optimizes sequential policies from environmental feedback.`,
        duration: 20,
        order: 1,
      },
      {
        module: c2_mod1._id,
        title: 'Retrieval-Augmented Generation (RAG) Architecture',
        contentType: 'text',
        isFreePreview: false,
        content: `### Grounding LLMs with RAG\n\nRAG pairs deterministic document retrieval with generative reasoning:\n1. Chunk and index domain documents\n2. Retrieve top relevant curriculum passages\n3. Inject passages + student query into structured prompt\n4. Return grounded, verifiable explanations.`,
        duration: 35,
        order: 2,
      },
    ]);

    // COURSE 3
    const course3 = await Course.create({
      title: 'Data Science & Statistical Decision Modeling',
      description:
        'Turn raw organizational datasets into executive-ready insights using exploratory analysis, hypothesis testing, and predictive modeling.',
      category: 'Data Science',
      price: 39,
      thumbnail:
        'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80',
      status: 'published',
      instructor: instructor1._id,
      rating: 4.7,
      enrollmentCount: 715,
      level: 'Introductory',
      durationWeeks: 6,
      effortHours: 4,
      language: 'English',
      institutionName: 'School of Quantitative Analytics',
      credentialType: 'Course',
      auditAvailable: true,
      learningOutcomes: [
        'Clean, normalize, and profile tabular datasets for statistical validity',
        'Perform A/B hypothesis tests and interpret confidence intervals accurately',
        'Communicate insights clearly using analytical charts and executive memos',
      ],
      skills: ['Statistics', 'Data Visualization', 'Hypothesis Testing', 'SQL Analytics'],
    });

    const c3_mod1 = await Module.create({
      course: course3._id,
      title: 'Exploratory Analysis & Probability Intuition',
      description: 'Distributions, variance, sampling error, and visual diagnostics.',
      order: 1,
    });

    await Lesson.create({
      module: c3_mod1._id,
      title: 'From Raw Telemetry to Clean Analytical Signals',
      contentType: 'text',
      isFreePreview: true,
      content: `### Exploratory Data Analysis (EDA)\n\nBefore fitting any predictive model, analysts inspect distributions, missingness patterns, and outliers.\n\nKey checklist:\n- Verify data types and units\n- Separate structural zeros from missing records\n- Quantify skew before choosing mean vs median.`,
      duration: 22,
      order: 1,
    });

    // COURSE 4
    const course4 = await Course.create({
      title: 'Executive Technology Strategy & AI Governance',
      description:
        'Equip engineering leaders, product directors, and decision-makers with frameworks for AI adoption, risk governance, and workforce transformation.',
      category: 'Business & Leadership',
      price: 129,
      thumbnail:
        'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=900&q=80',
      status: 'published',
      instructor: instructor2._id,
      rating: 4.9,
      enrollmentCount: 410,
      level: 'Advanced',
      durationWeeks: 4,
      effortHours: 3,
      language: 'English',
      institutionName: 'Graduate School of Executive Strategy',
      credentialType: 'Executive',
      auditAvailable: false,
      learningOutcomes: [
        'Evaluate build-vs-buy AI platform economics and ROI milestones',
        'Establish enterprise AI governance, privacy, and audit controls',
        'Lead cross-functional upskilling roadmaps across engineering and product teams',
      ],
      skills: ['AI Governance', 'Tech Strategy', 'Enterprise Architecture', 'Executive Leadership'],
    });

    const c4_mod1 = await Module.create({
      course: course4._id,
      title: 'Strategic AI Portfolios & Risk Frameworks',
      description: 'Evaluating high-leverage enterprise AI workflows and compliance boundaries.',
      order: 1,
    });

    await Lesson.create({
      module: c4_mod1._id,
      title: 'Designing Measurable Enterprise AI Roadmaps',
      contentType: 'text',
      isFreePreview: true,
      content: `### Executive AI Strategy\n\nSuccessful organizations align AI initiatives with measurable operational bottlenecks rather than hype.\n\n1. Define clear accuracy and human-in-the-loop thresholds\n2. Audit data lineage and RBAC exposure\n3. Track adoption and cycle-time reduction weekly.`,
      duration: 25,
      order: 1,
    });

    // COURSE 5
    const course5 = await Course.create({
      title: 'Application Security & Cloud Defense Engineering',
      description:
        'Identify OWASP Top 10 vulnerabilities, harden API authentication, secure cloud deployments, and perform threat modeling on live systems.',
      category: 'Cyber Security',
      price: 59,
      thumbnail:
        'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=900&q=80',
      status: 'published',
      instructor: instructor2._id,
      rating: 4.8,
      enrollmentCount: 540,
      level: 'Intermediate',
      durationWeeks: 6,
      effortHours: 5,
      language: 'English',
      institutionName: 'Institute of Cyber Resilience',
      credentialType: 'Micro-Program',
      auditAvailable: true,
      learningOutcomes: [
        'Prevent SQL injection, XSS, CSRF, and broken access control in web backends',
        'Design zero-trust token validation and least-privilege RBAC policies',
        'Conduct structured STRIDE threat modeling before production launches',
      ],
      skills: ['OWASP Top 10', 'Threat Modeling', 'API Hardening', 'Zero Trust'],
    });

    const c5_mod1 = await Module.create({
      course: course5._id,
      title: 'Threat Modeling & Authentication Hardening',
      description: 'Defending web APIs against injection, privilege escalation, and token abuse.',
      order: 1,
    });

    await Lesson.create({
      module: c5_mod1._id,
      title: 'Securing JWT Flows and Parameterized SQL Queries',
      contentType: 'text',
      isFreePreview: true,
      content: `### Defensive Engineering Essentials\n\nNever concatenate untrusted user input into SQL statements. Always use parameterized queries, strict CORS allowlists, and short-lived signed tokens.`,
      duration: 24,
      order: 1,
    });

    console.log('🌱 Seeding Stacked Credential Programs...');
    const prog1 = await Program.create({
      title: 'Full-Stack AI Systems Architect',
      subtitle: 'From relational backends to grounded Retrieval-Augmented Generation',
      description:
        'A two-course career credential combining production web architecture with applied LLM and RAG systems engineering.',
      category: 'Artificial Intelligence',
      programType: 'Professional Certificate',
      institutionName: 'SmartLearn School of Engineering',
      level: 'Intermediate',
      durationMonths: 3,
      price: 49,
      thumbnail:
        'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80',
      skills: ['React 18', 'Node.js', 'MySQL', 'RAG Architecture', 'Google Gemini'],
      outcomes: [
        'Ship end-to-end web applications backed by relational MySQL schemas',
        'Integrate context-grounded AI tutors and automated assessment grading',
        'Earn a unified Professional Certificate verified on the public registry',
      ],
      status: 'published',
    });

    await ProgramCourse.create([
      { program: prog1._id, course: course1._id, order: 1 },
      { program: prog1._id, course: course2._id, order: 2 },
    ]);

    const prog2 = await Program.create({
      title: 'Enterprise Data & Security Leadership',
      subtitle: 'Lead analytics-driven teams with resilient security governance',
      description:
        'Built for technical leads and analysts transitioning into strategic decision-making across data science, security, and AI governance.',
      category: 'Business & Leadership',
      programType: 'Micro-Program',
      institutionName: 'Graduate School of Executive Strategy',
      level: 'Advanced',
      durationMonths: 4,
      price: 169,
      thumbnail:
        'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=80',
      skills: ['Data Analytics', 'AppSec', 'AI Governance', 'Executive Strategy'],
      outcomes: [
        'Translate statistical evidence into product and executive strategy',
        'Enforce OWASP & zero-trust controls across modern cloud workloads',
        'Design compliant AI adoption roadmaps for enterprise teams',
      ],
      status: 'published',
    });

    await ProgramCourse.create([
      { program: prog2._id, course: course3._id, order: 1 },
      { program: prog2._id, course: course5._id, order: 2 },
      { program: prog2._id, course: course4._id, order: 3 },
    ]);

    console.log('🌱 Seeding Enrollments, Reviews, Certificates & Orders...');
    await Enrollment.create({
      user: student1._id,
      course: course1._id,
      status: 'completed',
      progress: 100,
      completedLessons: [c1_lessons[0]._id, c1_lessons[1]._id],
      trackType: 'verified',
      weeklyGoalLessons: 4,
    });

    await Enrollment.create({
      user: student2._id,
      course: course1._id,
      status: 'active',
      progress: 33,
      completedLessons: [c1_lessons[0]._id],
      trackType: 'audit',
      weeklyGoalLessons: 3,
    });

    await Enrollment.create({
      user: student1._id,
      course: course2._id,
      status: 'active',
      progress: 25,
      completedLessons: [],
      trackType: 'verified',
      weeklyGoalLessons: 4,
    });

    await Certificate.create({
      user: student1._id,
      course: course1._id,
      certificateNumber: 'CERT-2026-IUBAT-1001',
      grade: 'Distinction (95%)',
    });

    await Order.create({
      user: student1._id,
      course: course2._id,
      instructor: instructor1._id,
      transactionId: 'TXN-2026-9921',
      amount: 49.0,
      instructorEarnings: 39.2,
      platformFee: 9.8,
      paymentMethod: 'card',
      status: 'completed',
    });

    await Review.create([
      {
        course: course1._id,
        user: student1._id,
        rating: 5,
        title: 'Clear, structured, and immediately applicable',
        comment:
          'The progression from HTTP basics to relational MySQL schemas and React architecture felt just like an elite university seminar.',
      },
      {
        course: course1._id,
        user: student2._id,
        rating: 5,
        title: 'Inline AI summaries saved hours of revision',
        comment:
          'Having the AI tutor grounded directly in each lesson helped me debug Express middleware concepts quickly.',
      },
      {
        course: course2._id,
        user: student1._id,
        rating: 5,
        title: 'Best practical RAG breakdown I have taken',
        comment:
          'Moves past theory into real retrieval pipelines and rubric-based LLM evaluation.',
      },
    ]);

    await Bookmark.create({
      user: student1._id,
      course: course4._id,
    });

    await Discussion.create({
      course: course1._id,
      user: student1._id,
      title: 'Best practices for JWT refresh token rotation in Express?',
      content:
        'How should we handle short-lived access tokens alongside HTTP-only refresh tokens when scaling across multiple API instances?',
      isPinned: true,
    });

    console.log('🎉 Database Seeded Successfully with Programs, Reviews, and Multi-Track Courses!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during seeding:', error);
    process.exit(1);
  }
};

seedDatabase();
