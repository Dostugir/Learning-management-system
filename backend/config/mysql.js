/**
 * ============================================================
 * SmartLearn LMS - MySQL Database Connection & Schema Setup
 * ============================================================
 * 
 * Manages the connection pool for MySQL (XAMPP / MariaDB) and
 * automatically initializes the database and all 14 relational tables.
 * 
 * @module config/mysql
 */

const mysql = require('mysql2/promise');

let pool = null;

const tableSchemas = [
  `CREATE TABLE IF NOT EXISTS users (
    _id VARCHAR(36) PRIMARY KEY,
    firstName VARCHAR(100) NOT NULL,
    lastName VARCHAR(100) NOT NULL,
    email VARCHAR(191) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('student', 'instructor', 'admin') DEFAULT 'student',
    avatar TEXT,
    bio TEXT,
    isActive TINYINT(1) DEFAULT 1,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_user_role (role),
    INDEX idx_user_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  `CREATE TABLE IF NOT EXISTS courses (
    _id VARCHAR(36) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE,
    description LONGTEXT NOT NULL,
    category VARCHAR(100) NOT NULL,
    thumbnail TEXT,
    instructor VARCHAR(36) NOT NULL,
    status ENUM('draft', 'published', 'archived') DEFAULT 'draft',
    price DECIMAL(10,2) DEFAULT 0.00,
    enrollmentCount INT DEFAULT 0,
    rating DECIMAL(3,2) DEFAULT 0.00,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_course_instructor (instructor),
    INDEX idx_course_status (status),
    INDEX idx_course_category (category)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  `CREATE TABLE IF NOT EXISTS modules (
    _id VARCHAR(36) PRIMARY KEY,
    course VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    \`order\` INT DEFAULT 0,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_module_course (course)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  `CREATE TABLE IF NOT EXISTS lessons (
    _id VARCHAR(36) PRIMARY KEY,
    module VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    contentType VARCHAR(50) DEFAULT 'text',
    content LONGTEXT,
    videoUrl TEXT,
    duration INT DEFAULT 0,
    \`order\` INT DEFAULT 0,
    isFreePreview TINYINT(1) DEFAULT 0,
    attachments LONGTEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_lesson_module (module)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  `CREATE TABLE IF NOT EXISTS assessments (
    _id VARCHAR(36) PRIMARY KEY,
    course VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description LONGTEXT,
    \`type\` ENUM('quiz', 'assignment', 'exam') DEFAULT 'quiz',
    totalMarks INT NOT NULL DEFAULT 100,
    passingMarks INT NOT NULL DEFAULT 50,
    duration INT DEFAULT 0,
    dueDate DATETIME NULL,
    isPublished TINYINT(1) DEFAULT 0,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_assessment_course (course)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  `CREATE TABLE IF NOT EXISTS questions (
    _id VARCHAR(36) PRIMARY KEY,
    assessment VARCHAR(36) NOT NULL,
    questionText LONGTEXT NOT NULL,
    \`type\` ENUM('mcq', 'truefalse', 'shortanswer', 'essay') DEFAULT 'mcq',
    options LONGTEXT,
    correctAnswer TEXT,
    marks INT DEFAULT 1,
    explanation TEXT,
    \`order\` INT DEFAULT 0,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_question_assessment (assessment)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  `CREATE TABLE IF NOT EXISTS submissions (
    _id VARCHAR(36) PRIMARY KEY,
    assessment VARCHAR(36) NOT NULL,
    \`user\` VARCHAR(36) NOT NULL,
    answers LONGTEXT,
    fileUrl TEXT,
    score DECIMAL(6,2) DEFAULT 0.00,
    totalMarks DECIMAL(6,2) DEFAULT 0.00,
    status ENUM('submitted', 'graded', 'returned') DEFAULT 'submitted',
    submittedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    gradedAt DATETIME NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_sub_assessment (assessment),
    INDEX idx_sub_user (\`user\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  `CREATE TABLE IF NOT EXISTS grades (
    _id VARCHAR(36) PRIMARY KEY,
    submission VARCHAR(36) NOT NULL,
    \`user\` VARCHAR(36) NOT NULL,
    course VARCHAR(36) NOT NULL,
    score DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    totalMarks DECIMAL(6,2) NOT NULL DEFAULT 100.00,
    percentage DECIMAL(5,2) DEFAULT 0.00,
    letterGrade VARCHAR(10) DEFAULT '',
    feedback TEXT,
    gradedBy VARCHAR(36) NULL,
    gradedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_grade_user (\`user\`),
    INDEX idx_grade_course (course)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  `CREATE TABLE IF NOT EXISTS enrollments (
    _id VARCHAR(36) PRIMARY KEY,
    \`user\` VARCHAR(36) NOT NULL,
    course VARCHAR(36) NOT NULL,
    status ENUM('active', 'completed', 'dropped') DEFAULT 'active',
    progress DECIMAL(5,2) DEFAULT 0.00,
    completedLessons LONGTEXT,
    enrolledAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_enroll_user (\`user\`),
    INDEX idx_enroll_course (course)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  `CREATE TABLE IF NOT EXISTS orders (
    _id VARCHAR(36) PRIMARY KEY,
    \`user\` VARCHAR(36) NOT NULL,
    course VARCHAR(36) NOT NULL,
    instructor VARCHAR(36) NOT NULL,
    transactionId VARCHAR(100) NOT NULL UNIQUE,
    amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    instructorEarnings DECIMAL(10,2) DEFAULT 0.00,
    platformFee DECIMAL(10,2) DEFAULT 0.00,
    paymentMethod ENUM('card', 'bkash', 'nagad', 'stripe', 'free') DEFAULT 'card',
    status ENUM('completed', 'pending', 'failed', 'refunded') DEFAULT 'completed',
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_order_user (\`user\`),
    INDEX idx_order_course (course),
    INDEX idx_order_instructor (instructor)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  `CREATE TABLE IF NOT EXISTS certificates (
    _id VARCHAR(36) PRIMARY KEY,
    \`user\` VARCHAR(36) NOT NULL,
    course VARCHAR(36) NOT NULL,
    certificateNumber VARCHAR(100) NOT NULL UNIQUE,
    issueDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    grade VARCHAR(10) DEFAULT '',
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_cert_user (\`user\`),
    INDEX idx_cert_course (course)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  `CREATE TABLE IF NOT EXISTS discussions (
    _id VARCHAR(36) PRIMARY KEY,
    course VARCHAR(36) NOT NULL,
    \`user\` VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    content LONGTEXT NOT NULL,
    isPinned TINYINT(1) DEFAULT 0,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_disc_course (course),
    INDEX idx_disc_user (\`user\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  `CREATE TABLE IF NOT EXISTS replies (
    _id VARCHAR(36) PRIMARY KEY,
    discussion VARCHAR(36) NOT NULL,
    \`user\` VARCHAR(36) NOT NULL,
    content LONGTEXT NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_reply_discussion (discussion),
    INDEX idx_reply_user (\`user\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  `CREATE TABLE IF NOT EXISTS notifications (
    _id VARCHAR(36) PRIMARY KEY,
    \`user\` VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    \`type\` ENUM('info', 'success', 'warning', 'error') DEFAULT 'info',
    isRead TINYINT(1) DEFAULT 0,
    link VARCHAR(255) DEFAULT '',
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_notif_user (\`user\`),
    INDEX idx_notif_isread (isRead)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`
];

const columnPatches = [
  'ALTER TABLE `modules` ADD COLUMN IF NOT EXISTS `description` TEXT;',
  'ALTER TABLE `lessons` ADD COLUMN IF NOT EXISTS `contentType` VARCHAR(50) DEFAULT "text";',
];

/**
 * Initializes MySQL Database and creates tables if they do not exist
 */
const initMySQL = async () => {
  const host = process.env.MYSQL_HOST || 'localhost';
  const port = Number(process.env.MYSQL_PORT) || 3306;
  const user = process.env.MYSQL_USER || 'root';
  const password = process.env.MYSQL_PASSWORD || '';
  const database = process.env.MYSQL_DATABASE || 'smartlearn_lms';

  try {
    // 1. Connect without selecting database to ensure it exists
    const rootConnection = await mysql.createConnection({
      host,
      port,
      user,
      password,
    });

    await rootConnection.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
    );
    await rootConnection.end();

    // 2. Create connection pool with database selected
    pool = mysql.createPool({
      host,
      port,
      user,
      password,
      database,
      waitForConnections: true,
      connectionLimit: 15,
      queueLimit: 0,
      decimalNumbers: true,
    });

    // Test connection
    const conn = await pool.getConnection();
    console.log(`✅ MySQL Connected: ${host}:${port}/${database} (XAMPP MariaDB)`);
    conn.release();

    // 3. Ensure all 14 tables exist
    for (const sql of tableSchemas) {
      await pool.query(sql);
    }

    // 4. Ensure any added columns exist
    for (const patch of columnPatches) {
      try {
        await pool.query(patch);
      } catch {
        // Ignored if column already exists
      }
    }

    console.log('📗 All 14 MySQL tables verified/initialized in XAMPP phpMyAdmin.');

    return pool;
  } catch (error) {
    console.error(`❌ MySQL Connection Failed: ${error.message}`);
    throw error;
  }
};

const getPool = () => {
  if (!pool) {
    throw new Error('MySQL pool has not been initialized. Call initMySQL() first.');
  }
  return pool;
};

module.exports = {
  initMySQL,
  getPool,
};
