/**
 * ============================================================
 * SmartLearn LMS - Database Seeder
 * ============================================================
 * 
 * Populates MongoDB with initial mock demonstration data:
 * - 1 Admin: admin@smartlearn.com (password: admin123)
 * - 2 Instructors: instructor1@smartlearn.com, instructor2@smartlearn.com (password: instructor123)
 * - 3 Students: student1@smartlearn.com, student2@smartlearn.com (password: student123)
 * - 3 Complete Courses with Modules, Lessons, Assessments, and Questions
 * 
 * Usage:
 *   node seed/seedData.js
 * 
 * @module seed/seedData
 */

const mongoose = require('mongoose');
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

const seedDatabase = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/smartlearn_lms';
    console.log(`Connecting to database at ${mongoUri}...`);
    await mongoose.connect(mongoUri);
    console.log('✅ Connected to MongoDB for seeding.');

    // Clear existing collections
    console.log('🧹 Clearing old collections...');
    await Promise.all([
      User.deleteMany(),
      Course.deleteMany(),
      Module.deleteMany(),
      Lesson.deleteMany(),
      Assessment.deleteMany(),
      Question.deleteMany(),
      Enrollment.deleteMany(),
      Grade.deleteMany(),
      Submission.deleteMany(),
      Discussion.deleteMany(),
      Reply.deleteMany(),
      Notification.deleteMany(),
      Certificate.deleteMany(),
      Order.deleteMany(),
    ]);

    console.log('🌱 Seeding Users...');
    // Create Users (Password hashing will occur via User schema pre-save hook)
    const admin = await User.create({
      firstName: 'System',
      lastName: 'Administrator',
      email: 'admin@smartlearn.com',
      password: 'admin123',
      role: 'admin',
      bio: 'Lead System Administrator at SmartLearn LMS.',
    });

    const instructor1 = await User.create({
      firstName: 'Dr. Sarah',
      lastName: 'Hasan',
      email: 'instructor1@smartlearn.com',
      password: 'instructor123',
      role: 'instructor',
      bio: 'Senior Lecturer in Computer Science & AI researcher.',
    });

    const instructor2 = await User.create({
      firstName: 'Prof. Tariq',
      lastName: 'Rahman',
      email: 'instructor2@smartlearn.com',
      password: 'instructor123',
      role: 'instructor',
      bio: 'Full-stack software architect & cloud computing specialist.',
    });

    const student1 = await User.create({
      firstName: 'Nahid',
      lastName: 'Islam',
      email: 'student1@smartlearn.com',
      password: 'student123',
      role: 'student',
      bio: 'CSE Undergrad passionate about web apps & AI.',
    });

    const student2 = await User.create({
      firstName: 'Ayesha',
      lastName: 'Siddiqua',
      email: 'student2@smartlearn.com',
      password: 'student123',
      role: 'student',
      bio: 'Software Engineering student at IUBAT.',
    });

    const student3 = await User.create({
      firstName: 'Tanvir',
      lastName: 'Ahmed',
      email: 'student3@smartlearn.com',
      password: 'student123',
      role: 'student',
      bio: 'Passionate about full-stack web and cloud systems.',
    });

    console.log('🌱 Seeding Courses, Modules, Lessons, Assessments & Questions...');

    // COURSE 1: Full-Stack Web Development with React & Node.js
    const course1 = await Course.create({
      title: 'Full-Stack Web Development with React & Node.js',
      description: 'Master modern full-stack development. Learn React, Express, MongoDB, RESTful API design, authentication, and deployment.',
      category: 'Web Development',
      price: 0,
      thumbnail: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80',
      status: 'published',
      instructor: instructor2._id,
      rating: 4.9,
      enrollmentCount: 2,
    });

    const c1_mod1 = await Module.create({
      course: course1._id,
      title: 'Module 1: Introduction to Modern Web Architecture',
      description: 'Understand client-server architecture, HTTP protocols, and REST fundamentals.',
      order: 1,
    });

    await Lesson.create([
      {
        module: c1_mod1._id,
        title: 'Lesson 1.1: Client-Server Model and HTTP Basics',
        contentType: 'text',
        content: `### Client-Server Architecture Overview\n\nThe client-server model is a distributed application structure that partitions tasks or workloads between service providers (servers) and service requesters (clients).\n\nKey Concepts:\n1. **HTTP Methods**: GET, POST, PUT, DELETE\n2. **Status Codes**: 200 OK, 201 Created, 400 Bad Request, 401 Unauthorized, 404 Not Found, 500 Internal Error.\n3. **Statelessness**: Every HTTP request happens in isolation without knowledge of previous requests.`,
        duration: 15,
        order: 1,
      },
      {
        module: c1_mod1._id,
        title: 'Lesson 1.2: Node.js and Express Framework Setup',
        contentType: 'text',
        content: `### Getting Started with Express.js\n\nExpress is a minimal and flexible Node.js web application framework providing a robust set of features for web and mobile applications.\n\nKey Topics Covered:\n- Express routing\n- Middleware pipelines\n- JSON body parsing\n- Error handling middleware`,
        duration: 25,
        order: 2,
      },
    ]);

    const c1_mod2 = await Module.create({
      course: course1._id,
      title: 'Module 2: Database Design & MongoDB',
      description: 'Schema modeling, Mongoose ODM, and CRUD operations.',
      order: 2,
    });

    await Lesson.create({
      module: c1_mod2._id,
      title: 'Lesson 2.1: Designing Relational vs Document Schemas',
      contentType: 'text',
      content: `### Document Database Design with MongoDB\n\nUnlike relational SQL databases, MongoDB stores data in flexible JSON-like BSON documents.\n\nKey Best Practices:\n- When to embed documents vs when to reference by ObjectId\n- Indexing frequently queried fields for high performance\n- Pre-save hooks for password hashing and slug generation`,
      duration: 30,
      order: 1,
    });

    // Assessment for Course 1
    const c1_quiz = await Assessment.create({
      course: course1._id,
      title: 'Web Architecture & Express Fundamentals Quiz',
      description: 'Test your understanding of HTTP protocols, Express middleware, and MongoDB.',
      type: 'quiz',
      totalMarks: 20,
      passingMarks: 10,
      duration: 15,
      isPublished: true,
    });

    await Question.create([
      {
        assessment: c1_quiz._id,
        questionText: 'Which HTTP status code signifies that a resource was successfully created on the server?',
        type: 'mcq',
        options: [
          { text: '200 OK', isCorrect: false },
          { text: '201 Created', isCorrect: true },
          { text: '204 No Content', isCorrect: false },
          { text: '304 Not Modified', isCorrect: false },
        ],
        marks: 5,
        explanation: '201 Created indicates the request has succeeded and led to the creation of a resource.',
        order: 1,
      },
      {
        assessment: c1_quiz._id,
        questionText: 'Which middleware is used in Express.js to parse incoming JSON payloads?',
        type: 'mcq',
        options: [
          { text: 'express.static()', isCorrect: false },
          { text: 'express.json()', isCorrect: true },
          { text: 'express.router()', isCorrect: false },
          { text: 'express.urlencoded()', isCorrect: false },
        ],
        marks: 5,
        explanation: 'express.json() parses incoming requests with JSON payloads and populates req.body.',
        order: 2,
      },
      {
        assessment: c1_quiz._id,
        questionText: 'True or False: HTTP is inherently a stateful protocol.',
        type: 'truefalse',
        options: [
          { text: 'True', isCorrect: false },
          { text: 'False', isCorrect: true },
        ],
        marks: 5,
        correctAnswer: 'false',
        explanation: 'HTTP is stateless; cookies and JWT tokens are used to maintain session state.',
        order: 3,
      },
      {
        assessment: c1_quiz._id,
        questionText: 'What is the primary role of Mongoose in a Node.js and MongoDB application?',
        type: 'mcq',
        options: [
          { text: 'Managing CSS styling', isCorrect: false },
          { text: 'Object Data Modeling (ODM) with validation & hooks', isCorrect: true },
          { text: 'Encrypting network sockets', isCorrect: false },
          { text: 'Serving frontend React components', isCorrect: false },
        ],
        marks: 5,
        explanation: 'Mongoose provides schema validation, middleware hooks, and type casting for MongoDB.',
        order: 4,
      },
    ]);

    // COURSE 2: Artificial Intelligence & Machine Learning Essentials
    const course2 = await Course.create({
      title: 'Artificial Intelligence & Machine Learning Essentials',
      description: 'Explore fundamental AI concepts, neural networks, Natural Language Processing, and LLM applications using modern APIs.',
      category: 'Artificial Intelligence',
      price: 0,
      thumbnail: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=800&q=80',
      status: 'published',
      instructor: instructor1._id,
      rating: 4.8,
      enrollmentCount: 1,
    });

    const c2_mod1 = await Module.create({
      course: course2._id,
      title: 'Module 1: Foundations of Machine Learning',
      description: 'Supervised vs Unsupervised learning, loss functions, and evaluation metrics.',
      order: 1,
    });

    await Lesson.create([
      {
        module: c2_mod1._id,
        title: 'Lesson 1.1: Supervised vs Unsupervised Learning',
        contentType: 'text',
        content: `### Machine Learning Paradigms\n\n1. **Supervised Learning**: Training on labeled data (e.g., classification, regression).\n2. **Unsupervised Learning**: Discovering patterns without labels (e.g., clustering, PCA).\n3. **Reinforcement Learning**: Learning through trial and error rewards.`,
        duration: 20,
        order: 1,
      },
      {
        module: c2_mod1._id,
        title: 'Lesson 1.2: Retrieval-Augmented Generation (RAG) Architecture',
        contentType: 'text',
        content: `### RAG in Modern LLM Systems\n\nRAG combines retrieval from a dedicated knowledge base with generative Large Language Models (like Google Gemini).\n\nWorkflow:\n1. Ingest documents & create embeddings\n2. User queries the system\n3. Semantic vector search finds relevant passages\n4. Pass passages + query to LLM prompt\n5. Generate grounded response`,
        duration: 35,
        order: 2,
      },
    ]);

    // Enroll student1 in Course 1
    await Enrollment.create({
      user: student1._id,
      course: course1._id,
      status: 'active',
      progress: 50,
      completedLessons: [c1_mod1._id],
    });

    // Enroll student2 in Course 1
    await Enrollment.create({
      user: student2._id,
      course: course1._id,
      status: 'active',
      progress: 25,
      completedLessons: [],
    });

    // Enroll student1 in Course 2
    await Enrollment.create({
      user: student1._id,
      course: course2._id,
      status: 'active',
      progress: 10,
      completedLessons: [],
    });

    // Create a verifiable Certificate for student1
    await Certificate.create({
      user: student1._id,
      course: course1._id,
      certificateNumber: 'CERT-2026-IUBAT-1001',
      grade: 'Distinction (95%)',
    });

    // Create a sample commercial course order with 80/20 revenue split
    await Order.create({
      user: student1._id,
      course: course1._id,
      instructor: instructor2._id,
      transactionId: 'TXN-2026-9921',
      amount: 49.99,
      instructorEarnings: 39.99,
      platformFee: 10.00,
      paymentMethod: 'card',
      status: 'completed',
    });

    // Create a sample discussion thread
    await Discussion.create({
      course: course1._id,
      user: student1._id,
      title: 'Question regarding JWT token expiration best practices',
      content: 'Hello everyone! What is the recommended expiration time for JWT access tokens versus refresh tokens in high-traffic applications?',
      isPinned: false,
    });

    console.log(`
  ==============================================================
  🎉 Database Seeded Successfully!
  ==============================================================
  Default Accounts for Testing:
  
  👑 ADMIN:
     Email:    admin@smartlearn.com
     Password: admin123
  
  👨‍🏫 INSTRUCTOR:
     Email:    instructor1@smartlearn.com (or instructor2@smartlearn.com)
     Password: instructor123
  
  👨‍🎓 STUDENTS:
     Email:    student1@smartlearn.com (or student2@smartlearn.com)
     Password: student123
  ==============================================================
    `);

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during seeding:', error);
    process.exit(1);
  }
};

seedDatabase();
