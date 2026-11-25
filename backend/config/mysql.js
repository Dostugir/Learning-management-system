/**
 * ============================================================
 * SmartLearn Academy - MySQL Database Connection & Schema Setup
 * ============================================================
 *
 * Manages the connection pool for MySQL (XAMPP / MariaDB) and
 * automatically initializes the database and all 20 relational tables.
 *
 * @module config/mysql
 */

const mysql = require('mysql2/promise');

let pool = null;

const tableSchemas = [
  // ───────────────────────── 1. USERS ─────────────────────────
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

  // ───────────────────────── 2. COURSES ─────────────────────────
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
    level VARCHAR(40) DEFAULT 'Introductory',
    durationWeeks INT DEFAULT 4,
    effortHours INT DEFAULT 5,
    language VARCHAR(60) DEFAULT 'English',
    institutionName VARCHAR(150) DEFAULT 'SmartLearn Faculty',
    credentialType VARCHAR(50) DEFAULT 'Course',
    learningOutcomes LONGTEXT,
    skills LONGTEXT,
    auditAvailable TINYINT(1) DEFAULT 1,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_course_instructor (instructor),
    INDEX idx_course_status (status),
    INDEX idx_course_category (category),
    CONSTRAINT fk_course_instructor FOREIGN KEY (instructor) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 3. MODULES ─────────────────────────
  `CREATE TABLE IF NOT EXISTS modules (
    _id VARCHAR(36) PRIMARY KEY,
    course VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    \`order\` INT DEFAULT 0,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_module_course (course),
    CONSTRAINT fk_module_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 4. LESSONS ─────────────────────────
  `CREATE TABLE IF NOT EXISTS lessons (
    _id VARCHAR(36) PRIMARY KEY,
    module VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    contentType VARCHAR(50) DEFAULT 'text',
    content LONGTEXT,
    videoUrl TEXT,
    contentUrl TEXT,
    duration INT DEFAULT 0,
    \`order\` INT DEFAULT 0,
    isFreePreview TINYINT(1) DEFAULT 0,
    attachments LONGTEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_lesson_module (module),
    CONSTRAINT fk_lesson_module FOREIGN KEY (module) REFERENCES modules(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 5. ASSESSMENTS ─────────────────────────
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
    INDEX idx_assessment_course (course),
    CONSTRAINT fk_assessment_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 6. QUESTIONS ─────────────────────────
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
    INDEX idx_question_assessment (assessment),
    CONSTRAINT fk_question_assessment FOREIGN KEY (assessment) REFERENCES assessments(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 7. SUBMISSIONS ─────────────────────────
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
    INDEX idx_sub_user (\`user\`),
    CONSTRAINT fk_sub_assessment FOREIGN KEY (assessment) REFERENCES assessments(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_sub_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 8. GRADES ─────────────────────────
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
    INDEX idx_grade_course (course),
    INDEX idx_grade_submission (submission),
    CONSTRAINT fk_grade_submission FOREIGN KEY (submission) REFERENCES submissions(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_grade_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_grade_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_grade_gradedBy FOREIGN KEY (gradedBy) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 9. ENROLLMENTS ─────────────────────────
  `CREATE TABLE IF NOT EXISTS enrollments (
    _id VARCHAR(36) PRIMARY KEY,
    \`user\` VARCHAR(36) NOT NULL,
    course VARCHAR(36) NOT NULL,
    status ENUM('active', 'completed', 'dropped') DEFAULT 'active',
    progress DECIMAL(5,2) DEFAULT 0.00,
    completedLessons LONGTEXT,
    trackType VARCHAR(30) DEFAULT 'verified',
    weeklyGoalLessons INT DEFAULT 3,
    lastAccessedLesson VARCHAR(36) NULL,
    enrolledAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_enroll_user (\`user\`),
    INDEX idx_enroll_course (course),
    UNIQUE KEY uq_enrollment_user_course (\`user\`, course),
    CONSTRAINT fk_enroll_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_enroll_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 10. ORDERS ─────────────────────────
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
    INDEX idx_order_instructor (instructor),
    CONSTRAINT fk_order_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_order_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_order_instructor FOREIGN KEY (instructor) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 11. CERTIFICATES ─────────────────────────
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
    INDEX idx_cert_course (course),
    UNIQUE KEY uq_certificate_user_course (\`user\`, course),
    CONSTRAINT fk_cert_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_cert_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 12. DISCUSSIONS ─────────────────────────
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
    INDEX idx_disc_user (\`user\`),
    CONSTRAINT fk_disc_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_disc_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 13. REPLIES ─────────────────────────
  `CREATE TABLE IF NOT EXISTS replies (
    _id VARCHAR(36) PRIMARY KEY,
    discussion VARCHAR(36) NOT NULL,
    \`user\` VARCHAR(36) NOT NULL,
    content LONGTEXT NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_reply_discussion (discussion),
    INDEX idx_reply_user (\`user\`),
    CONSTRAINT fk_reply_discussion FOREIGN KEY (discussion) REFERENCES discussions(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_reply_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 14. NOTIFICATIONS ─────────────────────────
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
    INDEX idx_notif_isread (isRead),
    CONSTRAINT fk_notif_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 15. PROGRAMS (Stacked Credentials) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS programs (
    _id VARCHAR(36) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE,
    subtitle VARCHAR(255) DEFAULT '',
    description LONGTEXT NOT NULL,
    category VARCHAR(100) NOT NULL,
    programType VARCHAR(60) DEFAULT 'Professional Certificate',
    institutionName VARCHAR(150) DEFAULT 'SmartLearn Academy',
    level VARCHAR(40) DEFAULT 'Introductory',
    durationMonths INT DEFAULT 3,
    price DECIMAL(10,2) DEFAULT 0.00,
    thumbnail TEXT,
    skills LONGTEXT,
    outcomes LONGTEXT,
    status ENUM('draft', 'published', 'archived') DEFAULT 'published',
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_program_category (category),
    INDEX idx_program_status (status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 16. PROGRAM_COURSES ─────────────────────────
  `CREATE TABLE IF NOT EXISTS program_courses (
    _id VARCHAR(36) PRIMARY KEY,
    program VARCHAR(36) NOT NULL,
    course VARCHAR(36) NOT NULL,
    \`order\` INT DEFAULT 0,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_pc_program (program),
    INDEX idx_pc_course (course),
    UNIQUE KEY uq_program_course (program, course),
    CONSTRAINT fk_pc_program FOREIGN KEY (program) REFERENCES programs(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_pc_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 17. REVIEWS ─────────────────────────
  `CREATE TABLE IF NOT EXISTS reviews (
    _id VARCHAR(36) PRIMARY KEY,
    course VARCHAR(36) NOT NULL,
    \`user\` VARCHAR(36) NOT NULL,
    rating INT NOT NULL DEFAULT 5,
    title VARCHAR(200) DEFAULT '',
    comment TEXT NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_review_course (course),
    INDEX idx_review_user (\`user\`),
    UNIQUE KEY uq_review_course_user (course, \`user\`),
    CONSTRAINT fk_review_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_review_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 18. BOOKMARKS ─────────────────────────
  `CREATE TABLE IF NOT EXISTS bookmarks (
    _id VARCHAR(36) PRIMARY KEY,
    \`user\` VARCHAR(36) NOT NULL,
    course VARCHAR(36) NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_bookmark_user (\`user\`),
    UNIQUE KEY uq_bookmark_user_course (\`user\`, course),
    CONSTRAINT fk_bookmark_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_bookmark_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 19. LESSON_NOTES ─────────────────────────
  `CREATE TABLE IF NOT EXISTS lesson_notes (
    _id VARCHAR(36) PRIMARY KEY,
    \`user\` VARCHAR(36) NOT NULL,
    course VARCHAR(36) NOT NULL,
    lesson VARCHAR(36) NOT NULL,
    content LONGTEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_note_user (\`user\`),
    INDEX idx_note_lesson (lesson),
    UNIQUE KEY uq_note_user_lesson (\`user\`, lesson),
    CONSTRAINT fk_note_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_note_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_note_lesson FOREIGN KEY (lesson) REFERENCES lessons(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 20. ENTERPRISE_INQUIRIES ─────────────────────────
  `CREATE TABLE IF NOT EXISTS enterprise_inquiries (
    _id VARCHAR(36) PRIMARY KEY,
    fullName VARCHAR(150) NOT NULL,
    workEmail VARCHAR(191) NOT NULL,
    organization VARCHAR(180) NOT NULL,
    teamSize VARCHAR(60) DEFAULT '10-50',
    focusAreas LONGTEXT,
    message TEXT,
    status ENUM('new', 'contacted', 'archived') DEFAULT 'new',
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_ent_status (status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
];

const columnPatches = [
  // Existing patches
  'ALTER TABLE `modules` ADD COLUMN IF NOT EXISTS `description` TEXT;',
  'ALTER TABLE `lessons` ADD COLUMN IF NOT EXISTS `contentType` VARCHAR(50) DEFAULT "text";',
  'ALTER TABLE `lessons` ADD COLUMN IF NOT EXISTS `contentUrl` TEXT;',

  // Course metadata extensions
  'ALTER TABLE `courses` ADD COLUMN IF NOT EXISTS `level` VARCHAR(40) DEFAULT "Introductory";',
  'ALTER TABLE `courses` ADD COLUMN IF NOT EXISTS `durationWeeks` INT DEFAULT 4;',
  'ALTER TABLE `courses` ADD COLUMN IF NOT EXISTS `effortHours` INT DEFAULT 5;',
  'ALTER TABLE `courses` ADD COLUMN IF NOT EXISTS `language` VARCHAR(60) DEFAULT "English";',
  'ALTER TABLE `courses` ADD COLUMN IF NOT EXISTS `institutionName` VARCHAR(150) DEFAULT "SmartLearn Faculty";',
  'ALTER TABLE `courses` ADD COLUMN IF NOT EXISTS `credentialType` VARCHAR(50) DEFAULT "Course";',
  'ALTER TABLE `courses` ADD COLUMN IF NOT EXISTS `learningOutcomes` LONGTEXT;',
  'ALTER TABLE `courses` ADD COLUMN IF NOT EXISTS `skills` LONGTEXT;',
  'ALTER TABLE `courses` ADD COLUMN IF NOT EXISTS `auditAvailable` TINYINT(1) DEFAULT 1;',

  // Enrollment extensions
  'ALTER TABLE `enrollments` ADD COLUMN IF NOT EXISTS `trackType` VARCHAR(30) DEFAULT "verified";',
  'ALTER TABLE `enrollments` ADD COLUMN IF NOT EXISTS `weeklyGoalLessons` INT DEFAULT 3;',
  'ALTER TABLE `enrollments` ADD COLUMN IF NOT EXISTS `lastAccessedLesson` VARCHAR(36) NULL;',

  // Foreign key safety patches
  'ALTER TABLE `courses` ADD CONSTRAINT `fk_course_instructor` FOREIGN KEY (`instructor`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `modules` ADD CONSTRAINT `fk_module_course` FOREIGN KEY (`course`) REFERENCES `courses`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `lessons` ADD CONSTRAINT `fk_lesson_module` FOREIGN KEY (`module`) REFERENCES `modules`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `assessments` ADD CONSTRAINT `fk_assessment_course` FOREIGN KEY (`course`) REFERENCES `courses`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `questions` ADD CONSTRAINT `fk_question_assessment` FOREIGN KEY (`assessment`) REFERENCES `assessments`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `submissions` ADD CONSTRAINT `fk_sub_assessment` FOREIGN KEY (`assessment`) REFERENCES `assessments`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `submissions` ADD CONSTRAINT `fk_sub_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `grades` ADD CONSTRAINT `fk_grade_submission` FOREIGN KEY (`submission`) REFERENCES `submissions`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `grades` ADD CONSTRAINT `fk_grade_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `grades` ADD CONSTRAINT `fk_grade_course` FOREIGN KEY (`course`) REFERENCES `courses`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `grades` ADD CONSTRAINT `fk_grade_gradedBy` FOREIGN KEY (`gradedBy`) REFERENCES `users`(`_id`) ON DELETE SET NULL ON UPDATE CASCADE;',
  'ALTER TABLE `enrollments` ADD CONSTRAINT `fk_enroll_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `enrollments` ADD CONSTRAINT `fk_enroll_course` FOREIGN KEY (`course`) REFERENCES `courses`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `orders` ADD CONSTRAINT `fk_order_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `orders` ADD CONSTRAINT `fk_order_course` FOREIGN KEY (`course`) REFERENCES `courses`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `orders` ADD CONSTRAINT `fk_order_instructor` FOREIGN KEY (`instructor`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `certificates` ADD CONSTRAINT `fk_cert_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `certificates` ADD CONSTRAINT `fk_cert_course` FOREIGN KEY (`course`) REFERENCES `courses`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `discussions` ADD CONSTRAINT `fk_disc_course` FOREIGN KEY (`course`) REFERENCES `courses`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `discussions` ADD CONSTRAINT `fk_disc_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `replies` ADD CONSTRAINT `fk_reply_discussion` FOREIGN KEY (`discussion`) REFERENCES `discussions`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `replies` ADD CONSTRAINT `fk_reply_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `notifications` ADD CONSTRAINT `fk_notif_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;',
  'ALTER TABLE `enrollments` ADD UNIQUE KEY `uq_enrollment_user_course` (`user`, `course`);',
  'ALTER TABLE `certificates` ADD UNIQUE KEY `uq_certificate_user_course` (`user`, `course`);',
  'ALTER TABLE `grades` ADD INDEX `idx_grade_submission` (`submission`);',
];

const initMySQL = async () => {
  const host = process.env.MYSQL_HOST || 'localhost';
  const port = Number(process.env.MYSQL_PORT) || 3306;
  const user = process.env.MYSQL_USER || 'root';
  const password = process.env.MYSQL_PASSWORD || '';
  const database = process.env.MYSQL_DATABASE || 'smartlearn_lms';

  try {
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

    const conn = await pool.getConnection();
    console.log(`✅ MySQL Connected: ${host}:${port}/${database} (XAMPP MariaDB)`);
    conn.release();

    for (const sql of tableSchemas) {
      await pool.query(sql);
    }

    for (const patch of columnPatches) {
      try {
        await pool.query(patch);
      } catch {
        // Ignored if column/constraint already exists
      }
    }

    console.log('📗 All 20 MySQL tables with FK/PK constraints verified/initialized.');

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
