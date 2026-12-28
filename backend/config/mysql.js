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
    walletBalance DECIMAL(10,2) DEFAULT 0.00,
    canCreateCourse TINYINT(1) DEFAULT 1,
    canUploadModule TINYINT(1) DEFAULT 1,
    canReceivePayment TINYINT(1) DEFAULT 1,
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
    impressionsCount INT DEFAULT 0,
    reachCount INT DEFAULT 0,
    viewsCount INT DEFAULT 0,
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
    approvalStatus ENUM('pending', 'approved', 'rejected') DEFAULT 'approved',
    approvalNote TEXT,
    approvedBy VARCHAR(36) NULL,
    approvedAt DATETIME NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_course_instructor (instructor),
    INDEX idx_course_status (status),
    INDEX idx_course_category (category),
    INDEX idx_course_approval (approvalStatus),
    CONSTRAINT fk_course_instructor FOREIGN KEY (instructor) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_course_approved_by FOREIGN KEY (approvedBy) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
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
    lessonInfo LONGTEXT,
    transcriptText LONGTEXT,
    transcriptCues LONGTEXT,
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
    rubric TEXT,
    submissionInstructions TEXT,
    allowFileSubmission TINYINT(1) DEFAULT 1,
    afterModule VARCHAR(36) NULL,
    unlocksNextModule TINYINT(1) DEFAULT 0,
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
    paymentMethod ENUM('card', 'bkash', 'nagad', 'stripe', 'shurjopay', 'wallet', 'free') DEFAULT 'card',
    status ENUM('completed', 'pending', 'failed', 'refunded') DEFAULT 'completed',
    gatewayOrderId VARCHAR(120) DEFAULT '',
    gatewayStatus VARCHAR(60) DEFAULT '',
    gatewayPayload LONGTEXT,
    collectedToAdmin TINYINT(1) DEFAULT 0,
    settledToInstructor TINYINT(1) DEFAULT 0,
    settledAt DATETIME NULL,
    expiresAt DATETIME NULL,
    approvalNote TEXT,
    approvedBy VARCHAR(36) NULL,
    approvedAt DATETIME NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_order_user (\`user\`),
    INDEX idx_order_course (course),
    INDEX idx_order_instructor (instructor),
    CONSTRAINT fk_order_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_order_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_order_instructor FOREIGN KEY (instructor) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_order_approved_by FOREIGN KEY (approvedBy) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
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

  // ───────────────────────── 21. PLATFORM_SETTINGS ─────────────────────────
  `CREATE TABLE IF NOT EXISTS platform_settings (
    _id VARCHAR(36) PRIMARY KEY,
    settingKey VARCHAR(60) NOT NULL UNIQUE,
    allowCourseCreation TINYINT(1) DEFAULT 1,
    requireAdminCourseApproval TINYINT(1) DEFAULT 1,
    allowModuleUpload TINYINT(1) DEFAULT 1,
    allowPaymentReceive TINYINT(1) DEFAULT 1,
    requireAdminPaymentApproval TINYINT(1) DEFAULT 0,
    allowStudentWithdrawals TINYINT(1) DEFAULT 1,
    requireTwoStepWithdrawalApproval TINYINT(1) DEFAULT 1,
    shurjopayEnabled TINYINT(1) DEFAULT 1,
    shurjopayMode VARCHAR(20) DEFAULT 'sandbox',
    shurjopayEndpoint VARCHAR(255) DEFAULT '',
    shurjopayUsername VARCHAR(120) DEFAULT '',
    shurjopayPassword TEXT,
    shurjopayPrefix VARCHAR(40) DEFAULT 'SP',
    shurjopayCurrency VARCHAR(10) DEFAULT 'BDT',
    shurjopayExchangeRate DECIMAL(10,2) DEFAULT 120.00,
    updatedBy VARCHAR(36) NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_settings_updated_by FOREIGN KEY (updatedBy) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 22. WITHDRAWAL_REQUESTS ─────────────────────────
  `CREATE TABLE IF NOT EXISTS withdrawal_requests (
    _id VARCHAR(36) PRIMARY KEY,
    student VARCHAR(36) NOT NULL,
    course VARCHAR(36) NOT NULL,
    instructor VARCHAR(36) NOT NULL,
    enrollment VARCHAR(36) NOT NULL,
    orderId VARCHAR(36) NULL,
    refundAmount DECIMAL(10,2) DEFAULT 0.00,
    instructorReturnedToAdmin TINYINT(1) DEFAULT 0,
    instructorReturnedAmount DECIMAL(10,2) DEFAULT 0.00,
    adminReturnedToStudent TINYINT(1) DEFAULT 0,
    reason TEXT NOT NULL,
    status ENUM('pending_instructor', 'pending_admin', 'approved', 'rejected_by_instructor', 'rejected_by_admin') DEFAULT 'pending_instructor',
    instructorNote TEXT,
    instructorDecidedBy VARCHAR(36) NULL,
    instructorDecidedAt DATETIME NULL,
    adminNote TEXT,
    adminDecidedBy VARCHAR(36) NULL,
    adminDecidedAt DATETIME NULL,
    refundedAt DATETIME NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_wr_student (student),
    INDEX idx_wr_instructor (instructor),
    INDEX idx_wr_course (course),
    INDEX idx_wr_status (status),
    CONSTRAINT fk_wr_student FOREIGN KEY (student) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_wr_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_wr_instructor FOREIGN KEY (instructor) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_wr_enrollment FOREIGN KEY (enrollment) REFERENCES enrollments(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_wr_order FOREIGN KEY (orderId) REFERENCES orders(_id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_wr_inst_decider FOREIGN KEY (instructorDecidedBy) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_wr_admin_decider FOREIGN KEY (adminDecidedBy) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 23. AI_PROVIDERS ─────────────────────────
  `CREATE TABLE IF NOT EXISTS ai_providers (
    _id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    providerType ENUM('gemini', 'openai', 'anthropic', 'openai_compatible') DEFAULT 'gemini',
    modelName VARCHAR(120) NOT NULL,
    apiKey TEXT,
    baseUrl VARCHAR(255) DEFAULT '',
    temperature DECIMAL(3,2) DEFAULT 0.70,
    maxTokens INT DEFAULT 2048,
    extraHeaders LONGTEXT,
    isActive TINYINT(1) DEFAULT 0,
    isEnabled TINYINT(1) DEFAULT 1,
    lastTestStatus VARCHAR(30) DEFAULT 'untested',
    lastTestMessage TEXT,
    lastTestedAt DATETIME NULL,
    createdBy VARCHAR(36) NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_ai_provider_active (isActive),
    INDEX idx_ai_provider_type (providerType),
    CONSTRAINT fk_ai_provider_creator FOREIGN KEY (createdBy) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 24. AI_CAPABILITIES (Skills & Agents) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS ai_capabilities (
    _id VARCHAR(36) PRIMARY KEY,
    capabilityKey VARCHAR(80) NOT NULL UNIQUE,
    kind ENUM('skill', 'agent') DEFAULT 'skill',
    name VARCHAR(120) NOT NULL,
    description TEXT,
    isEnabled TINYINT(1) DEFAULT 1,
    preferredProviderId VARCHAR(36) NULL,
    systemPromptOverride LONGTEXT,
    updatedBy VARCHAR(36) NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_ai_cap_kind (kind),
    CONSTRAINT fk_ai_cap_provider FOREIGN KEY (preferredProviderId) REFERENCES ai_providers(_id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_ai_cap_updater FOREIGN KEY (updatedBy) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 25. INSTRUCTOR_PAYOUTS ─────────────────────────
  `CREATE TABLE IF NOT EXISTS instructor_payouts (
    _id VARCHAR(36) PRIMARY KEY,
    instructor VARCHAR(36) NOT NULL,
    amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    method ENUM('bkash', 'nagad', 'bank') DEFAULT 'bkash',
    accountRef VARCHAR(120) NOT NULL,
    status ENUM('requested', 'approved', 'paid', 'rejected') DEFAULT 'requested',
    adminNote TEXT,
    payoutReference VARCHAR(120) DEFAULT '',
    processedBy VARCHAR(36) NULL,
    processedAt DATETIME NULL,
    paidAt DATETIME NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_payout_instructor (instructor),
    INDEX idx_payout_status (status),
    CONSTRAINT fk_payout_instructor FOREIGN KEY (instructor) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_payout_processor FOREIGN KEY (processedBy) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 26. PASSWORD_RESET_TOKENS ─────────────────────────
  `CREATE TABLE IF NOT EXISTS password_reset_tokens (
    _id VARCHAR(36) PRIMARY KEY,
    \`user\` VARCHAR(36) NOT NULL,
    tokenHash VARCHAR(255) NOT NULL UNIQUE,
    expiresAt DATETIME NOT NULL,
    usedAt DATETIME NULL,
    requestIp VARCHAR(45) DEFAULT '',
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_prt_user (\`user\`),
    CONSTRAINT fk_prt_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 27. AUDIT_LOGS ─────────────────────────
  `CREATE TABLE IF NOT EXISTS audit_logs (
    _id VARCHAR(36) PRIMARY KEY,
    actor VARCHAR(36) NULL,
    action VARCHAR(80) NOT NULL,
    entityType VARCHAR(60) DEFAULT '',
    entityId VARCHAR(36) DEFAULT '',
    summary VARCHAR(255) DEFAULT '',
    metadata LONGTEXT,
    ipAddress VARCHAR(45) DEFAULT '',
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_audit_actor (actor),
    INDEX idx_audit_action (action),
    INDEX idx_audit_created (createdAt),
    CONSTRAINT fk_audit_actor FOREIGN KEY (actor) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 28. AI_USAGE_LOGS ─────────────────────────
  `CREATE TABLE IF NOT EXISTS ai_usage_logs (
    _id VARCHAR(36) PRIMARY KEY,
    \`user\` VARCHAR(36) NULL,
    capabilityKey VARCHAR(80) NOT NULL,
    provider VARCHAR(36) NULL,
    providerName VARCHAR(120) DEFAULT '',
    modelName VARCHAR(120) DEFAULT '',
    promptChars INT DEFAULT 0,
    responseChars INT DEFAULT 0,
    latencyMs INT DEFAULT 0,
    usedFallback TINYINT(1) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'ok',
    errorMessage TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_aiu_user (\`user\`),
    INDEX idx_aiu_cap (capabilityKey),
    INDEX idx_aiu_created (createdAt),
    CONSTRAINT fk_aiu_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 29. LECTURE_SESSIONS (scheduled live / premiere lectures) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS lecture_sessions (
    _id VARCHAR(36) PRIMARY KEY,
    course VARCHAR(36) NOT NULL,
    lesson VARCHAR(36) NULL,
    instructor VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    sessionType ENUM('live', 'premiere', 'office_hours') DEFAULT 'live',
    startAt DATETIME NOT NULL,
    durationMinutes INT DEFAULT 60,
    meetingUrl VARCHAR(500) DEFAULT '',
    status ENUM('scheduled', 'live', 'completed', 'cancelled') DEFAULT 'scheduled',
    seriesId VARCHAR(36) NULL,
    recordingLesson VARCHAR(36) NULL,
    platform VARCHAR(40) DEFAULT 'zoom',
    meetingPasscode VARCHAR(80) DEFAULT '',
    roomLocation VARCHAR(160) DEFAULT '',
    agendaTopics TEXT,
    materialsUrl VARCHAR(500) DEFAULT '',
    recordingUrl VARCHAR(500) DEFAULT '',
    timezone VARCHAR(60) DEFAULT 'Asia/Dhaka',
    reminderMinutes INT DEFAULT 15,
    isMandatory TINYINT(1) DEFAULT 0,
    maxAttendees INT DEFAULT 0,
    reminderSentAt DATETIME NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_ls_course (course),
    INDEX idx_ls_start (startAt),
    INDEX idx_ls_instructor (instructor),
    CONSTRAINT fk_ls_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_ls_lesson FOREIGN KEY (lesson) REFERENCES lessons(_id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_ls_instructor FOREIGN KEY (instructor) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_ls_recording FOREIGN KEY (recordingLesson) REFERENCES lessons(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 30. ANNOUNCEMENTS (admin / instructor broadcasts) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS announcements (
    _id VARCHAR(36) PRIMARY KEY,
    author VARCHAR(36) NULL,
    course VARCHAR(36) NULL,
    audience ENUM('all', 'student', 'instructor', 'admin', 'course') DEFAULT 'all',
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    priority ENUM('info', 'success', 'warning', 'error') DEFAULT 'info',
    recipientCount INT DEFAULT 0,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_ann_created (createdAt),
    CONSTRAINT fk_ann_author FOREIGN KEY (author) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_ann_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 31. MEDIA_ACCESS_LOGS (video protection telemetry) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS media_access_logs (
    _id VARCHAR(36) PRIMARY KEY,
    \`user\` VARCHAR(36) NULL,
    lesson VARCHAR(36) NULL,
    event VARCHAR(40) NOT NULL DEFAULT 'token_issued',
    ipAddress VARCHAR(45) DEFAULT '',
    userAgent VARCHAR(255) DEFAULT '',
    detail VARCHAR(255) DEFAULT '',
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_mal_user (\`user\`),
    INDEX idx_mal_lesson (lesson),
    INDEX idx_mal_event (event),
    INDEX idx_mal_created (createdAt),
    CONSTRAINT fk_mal_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_mal_lesson FOREIGN KEY (lesson) REFERENCES lessons(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 32. MAIL_ACCOUNTS (admin-managed SMTP senders) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS mail_accounts (
    _id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    host VARCHAR(190) NOT NULL DEFAULT 'smtp.gmail.com',
    port INT DEFAULT 587,
    secure TINYINT(1) DEFAULT 0,
    username VARCHAR(190) NOT NULL,
    passwordEnc TEXT,
    fromName VARCHAR(120) DEFAULT 'SmartLearn LMS',
    fromEmail VARCHAR(190) DEFAULT '',
    replyTo VARCHAR(190) DEFAULT '',
    purposes LONGTEXT,
    isActive TINYINT(1) DEFAULT 1,
    isDefault TINYINT(1) DEFAULT 0,
    lastTestStatus VARCHAR(30) DEFAULT 'untested',
    lastTestMessage TEXT,
    lastTestedAt DATETIME NULL,
    sentCount INT DEFAULT 0,
    createdBy VARCHAR(36) NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_mail_acct_creator FOREIGN KEY (createdBy) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 33. EMAIL_TEMPLATES (admin-editable) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS email_templates (
    _id VARCHAR(36) PRIMARY KEY,
    templateKey VARCHAR(80) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    description TEXT,
    purpose ENUM('security', 'billing', 'general') DEFAULT 'general',
    subject VARCHAR(255) NOT NULL,
    bodyHtml LONGTEXT NOT NULL,
    variables LONGTEXT,
    isEnabled TINYINT(1) DEFAULT 1,
    mailAccount VARCHAR(36) NULL,
    updatedBy VARCHAR(36) NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_tpl_account FOREIGN KEY (mailAccount) REFERENCES mail_accounts(_id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_tpl_updater FOREIGN KEY (updatedBy) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 34. EMAIL_LOGS (delivery history) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS email_logs (
    _id VARCHAR(36) PRIMARY KEY,
    toEmail VARCHAR(190) NOT NULL,
    \`user\` VARCHAR(36) NULL,
    templateKey VARCHAR(80) DEFAULT '',
    purpose VARCHAR(20) DEFAULT 'general',
    subject VARCHAR(255) DEFAULT '',
    mailAccount VARCHAR(36) NULL,
    senderEmail VARCHAR(190) DEFAULT '',
    status VARCHAR(20) DEFAULT 'sent',
    errorMessage TEXT,
    messageId VARCHAR(255) DEFAULT '',
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email_created (createdAt),
    INDEX idx_email_status (status),
    CONSTRAINT fk_email_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_email_account FOREIGN KEY (mailAccount) REFERENCES mail_accounts(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 35. OTP_CODES (email one-time passwords) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS otp_codes (
    _id VARCHAR(36) PRIMARY KEY,
    \`user\` VARCHAR(36) NOT NULL,
    email VARCHAR(190) NOT NULL,
    purpose VARCHAR(40) NOT NULL DEFAULT 'password_reset',
    codeHash VARCHAR(128) NOT NULL,
    attempts INT DEFAULT 0,
    expiresAt DATETIME NOT NULL,
    usedAt DATETIME NULL,
    requestIp VARCHAR(45) DEFAULT '',
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_otp_lookup (email, purpose),
    CONSTRAINT fk_otp_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 36. PENDING_SIGNUPS (email verification before account creation) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS pending_signups (
    _id VARCHAR(36) PRIMARY KEY,
    email VARCHAR(191) NOT NULL UNIQUE,
    payload LONGTEXT NOT NULL,
    codeHash VARCHAR(128) NOT NULL,
    attempts INT DEFAULT 0,
    expiresAt DATETIME NOT NULL,
    lastSentAt DATETIME NULL,
    sendCount INT DEFAULT 1,
    requestIp VARCHAR(45) DEFAULT '',
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 37. COUPONS (Admin System-Wide & Instructor Course Coupons) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS coupons (
    _id VARCHAR(36) PRIMARY KEY,
    code VARCHAR(64) NOT NULL UNIQUE,
    title VARCHAR(180) DEFAULT '',
    description TEXT,
    scope ENUM('global', 'category', 'course') DEFAULT 'course',
    course VARCHAR(36) NULL,
    category VARCHAR(100) DEFAULT '',
    createdBy VARCHAR(36) NOT NULL,
    creatorRole ENUM('admin', 'instructor') DEFAULT 'instructor',
    discountType ENUM('percentage', 'fixed', 'free') DEFAULT 'percentage',
    discountValue DECIMAL(10,2) DEFAULT 0.00,
    maxDiscountAmount DECIMAL(10,2) DEFAULT 0.00,
    minOrderAmount DECIMAL(10,2) DEFAULT 0.00,
    stackableWithSale TINYINT(1) DEFAULT 0,
    maxUses INT DEFAULT 0,
    maxUsesPerUser INT DEFAULT 1,
    usedCount INT DEFAULT 0,
    totalDiscountGiven DECIMAL(10,2) DEFAULT 0.00,
    firstTimeBuyersOnly TINYINT(1) DEFAULT 0,
    autoApply TINYINT(1) DEFAULT 0,
    isPublic TINYINT(1) DEFAULT 0,
    isActive TINYINT(1) DEFAULT 1,
    startsAt DATETIME NULL,
    expiresAt DATETIME NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_coupon_code (code),
    INDEX idx_coupon_scope (scope, isActive),
    INDEX idx_coupon_course (course),
    INDEX idx_coupon_creator (createdBy),
    CONSTRAINT fk_coupon_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_coupon_creator FOREIGN KEY (createdBy) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 38. COUPON_REDEMPTIONS (Audit & Per-User Usage Caps) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS coupon_redemptions (
    _id VARCHAR(36) PRIMARY KEY,
    coupon VARCHAR(36) NOT NULL,
    \`user\` VARCHAR(36) NOT NULL,
    course VARCHAR(36) NOT NULL,
    \`order\` VARCHAR(36) NULL,
    couponCode VARCHAR(64) DEFAULT '',
    originalAmount DECIMAL(10,2) DEFAULT 0.00,
    discountAmount DECIMAL(10,2) DEFAULT 0.00,
    finalAmount DECIMAL(10,2) DEFAULT 0.00,
    redeemedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_redemption_coupon_user (coupon, \`user\`),
    INDEX idx_redemption_order (\`order\`),
    CONSTRAINT fk_redemption_coupon FOREIGN KEY (coupon) REFERENCES coupons(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_redemption_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_redemption_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_redemption_order FOREIGN KEY (\`order\`) REFERENCES orders(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 39. REWARD_SETTINGS (Admin-Managed Rewards & Study Milestones) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS reward_settings (
    _id VARCHAR(36) PRIMARY KEY,
    settingKey VARCHAR(40) NOT NULL UNIQUE DEFAULT 'global',
    enabled TINYINT(1) DEFAULT 1,
    allowRedemption TINYINT(1) DEFAULT 1,
    allowMergeWithRealMoney TINYINT(1) DEFAULT 1,
    pointsPerDollarSpent DECIMAL(10,2) DEFAULT 10.00,
    purchaseBonusPoints INT DEFAULT 50,
    dailyCheckInPoints INT DEFAULT 1,
    pointsPerDollar INT DEFAULT 100,
    minRedeemPoints INT DEFAULT 100,
    maxRewardCreditPercentPerOrder INT DEFAULT 100,
    dailyMilestones LONGTEXT,
    updatedBy VARCHAR(36) NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_reward_settings_updated_by FOREIGN KEY (updatedBy) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 40. REWARD_TRANSACTIONS (Points & Course-Credit Ledger) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS reward_transactions (
    _id VARCHAR(36) PRIMARY KEY,
    \`user\` VARCHAR(36) NOT NULL,
    \`type\` ENUM('purchase_earn', 'study_milestone', 'daily_checkin', 'redeem', 'credit_spend', 'credit_refund', 'points_clawback', 'admin_adjust') NOT NULL,
    pointsDelta INT DEFAULT 0,
    creditDelta DECIMAL(10,2) DEFAULT 0.00,
    pointsBalanceAfter INT DEFAULT 0,
    creditBalanceAfter DECIMAL(10,2) DEFAULT 0.00,
    course VARCHAR(36) NULL,
    \`order\` VARCHAR(36) NULL,
    referenceKey VARCHAR(120) NULL UNIQUE,
    description VARCHAR(255) DEFAULT '',
    meta LONGTEXT,
    createdBy VARCHAR(36) NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_reward_tx_user (\`user\`, createdAt),
    INDEX idx_reward_tx_order (\`order\`),
    INDEX idx_reward_tx_type (\`type\`),
    CONSTRAINT fk_reward_tx_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_reward_tx_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_reward_tx_order FOREIGN KEY (\`order\`) REFERENCES orders(_id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_reward_tx_created_by FOREIGN KEY (createdBy) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 41. STUDY_DAILY_LOGS (Daily Study-Hour Milestone Tracking) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS study_daily_logs (
    _id VARCHAR(36) PRIMARY KEY,
    \`user\` VARCHAR(36) NOT NULL,
    studyDate VARCHAR(10) NOT NULL,
    secondsStudied INT DEFAULT 0,
    milestonesClaimed LONGTEXT,
    lastPingAt DATETIME NULL,
    lastLesson VARCHAR(36) NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_study_user_date (\`user\`, studyDate),
    INDEX idx_study_date (studyDate),
    CONSTRAINT fk_study_log_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  // ───────────────────────── 42. COURSE_ANALYTICS_EVENTS (Impressions, Reach, Views & Funnel) ─────────────────────────
  `CREATE TABLE IF NOT EXISTS course_analytics_events (
    _id VARCHAR(36) PRIMARY KEY,
    course VARCHAR(36) NOT NULL,
    eventType ENUM('impression', 'view', 'preview_play', 'checkout_open') NOT NULL DEFAULT 'impression',
    visitorKey VARCHAR(96) NOT NULL,
    \`user\` VARCHAR(36) NULL,
    source VARCHAR(40) DEFAULT 'catalog',
    eventDate VARCHAR(10) NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_cae_course_type_date (course, eventType, eventDate),
    INDEX idx_cae_course_visitor (course, visitorKey),
    INDEX idx_cae_date (eventDate),
    CONSTRAINT fk_cae_course FOREIGN KEY (course) REFERENCES courses(_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_cae_user FOREIGN KEY (\`user\`) REFERENCES users(_id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
];

const columnPatches = [
  // v2: lecture release scheduling
  { table: 'lessons', column: 'releaseAt', sql: 'ALTER TABLE `lessons` ADD COLUMN `releaseAt` DATETIME NULL;' },
  { table: 'lessons', column: 'availableUntil', sql: 'ALTER TABLE `lessons` ADD COLUMN `availableUntil` DATETIME NULL;' },
  { table: 'lessons', column: 'releaseNotifiedAt', sql: 'ALTER TABLE `lessons` ADD COLUMN `releaseNotifiedAt` DATETIME NULL;' },
  // v3: signup details
  { table: 'users', column: 'emailVerifiedAt', sql: 'ALTER TABLE `users` ADD COLUMN `emailVerifiedAt` DATETIME NULL;' },
  { table: 'platform_settings', column: 'requireEmailVerification', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `requireEmailVerification` TINYINT(1) DEFAULT 1;' },
  { table: 'users', column: 'phone', sql: 'ALTER TABLE `users` ADD COLUMN `phone` VARCHAR(20) DEFAULT \'\';' },
  { table: 'users', column: 'termsAcceptedAt', sql: 'ALTER TABLE `users` ADD COLUMN `termsAcceptedAt` DATETIME NULL;' },
  // v2: account security
  { table: 'users', column: 'failedLoginAttempts', sql: 'ALTER TABLE `users` ADD COLUMN `failedLoginAttempts` INT DEFAULT 0;' },
  { table: 'users', column: 'lockedUntil', sql: 'ALTER TABLE `users` ADD COLUMN `lockedUntil` DATETIME NULL;' },
  { table: 'users', column: 'lastLoginAt', sql: 'ALTER TABLE `users` ADD COLUMN `lastLoginAt` DATETIME NULL;' },
  // v2: admin controls
  { table: 'platform_settings', column: 'allowRegistration', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `allowRegistration` TINYINT(1) DEFAULT 1;' },
  { table: 'platform_settings', column: 'maintenanceMode', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `maintenanceMode` TINYINT(1) DEFAULT 0;' },
  { table: 'platform_settings', column: 'maintenanceMessage', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `maintenanceMessage` VARCHAR(255) DEFAULT \'\';' },
  { table: 'platform_settings', column: 'enableVideoProtection', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `enableVideoProtection` TINYINT(1) DEFAULT 1;' },
  { table: 'platform_settings', column: 'enableVideoWatermark', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `enableVideoWatermark` TINYINT(1) DEFAULT 1;' },
  { table: 'platform_settings', column: 'pauseVideoOnTabSwitch', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `pauseVideoOnTabSwitch` TINYINT(1) DEFAULT 1;' },
  { table: 'platform_settings', column: 'streamTokenMinutes', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `streamTokenMinutes` INT DEFAULT 15;' },
  { table: 'platform_settings', column: 'maxLoginAttempts', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `maxLoginAttempts` INT DEFAULT 5;' },
  { table: 'platform_settings', column: 'minPayoutAmount', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `minPayoutAmount` DECIMAL(10,2) DEFAULT 10.00;' },
  { table: 'platform_settings', column: 'allowLectureScheduling', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `allowLectureScheduling` TINYINT(1) DEFAULT 1;' },
  { table: 'platform_settings', column: 'shurjopayEnabled', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `shurjopayEnabled` TINYINT(1) DEFAULT 1;' },
  { table: 'platform_settings', column: 'shurjopayMode', sql: "ALTER TABLE `platform_settings` ADD COLUMN `shurjopayMode` VARCHAR(20) DEFAULT 'sandbox';" },
  { table: 'platform_settings', column: 'shurjopayEndpoint', sql: "ALTER TABLE `platform_settings` ADD COLUMN `shurjopayEndpoint` VARCHAR(255) DEFAULT '';" },
  { table: 'platform_settings', column: 'shurjopayUsername', sql: "ALTER TABLE `platform_settings` ADD COLUMN `shurjopayUsername` VARCHAR(120) DEFAULT '';" },
  { table: 'platform_settings', column: 'shurjopayPassword', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `shurjopayPassword` TEXT;' },
  { table: 'platform_settings', column: 'shurjopayPrefix', sql: "ALTER TABLE `platform_settings` ADD COLUMN `shurjopayPrefix` VARCHAR(40) DEFAULT 'SP';" },
  { table: 'platform_settings', column: 'shurjopayCurrency', sql: "ALTER TABLE `platform_settings` ADD COLUMN `shurjopayCurrency` VARCHAR(10) DEFAULT 'BDT';" },
  { table: 'platform_settings', column: 'shurjopayExchangeRate', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `shurjopayExchangeRate` DECIMAL(10,2) DEFAULT 120.00;' },
  { table: 'orders', column: 'gatewayOrderId', sql: "ALTER TABLE `orders` ADD COLUMN `gatewayOrderId` VARCHAR(120) DEFAULT '', ADD COLUMN `gatewayStatus` VARCHAR(60) DEFAULT '', ADD COLUMN `gatewayPayload` LONGTEXT, MODIFY COLUMN `paymentMethod` ENUM('card', 'bkash', 'nagad', 'stripe', 'shurjopay', 'wallet', 'free') DEFAULT 'card';" },
  { table: 'orders', column: 'collectedToAdmin', sql: 'ALTER TABLE `orders` ADD COLUMN `collectedToAdmin` TINYINT(1) DEFAULT 0, ADD COLUMN `settledToInstructor` TINYINT(1) DEFAULT 0, ADD COLUMN `settledAt` DATETIME NULL;' },
  { table: 'orders', column: 'gatewayAmount', sql: 'ALTER TABLE `orders` ADD COLUMN `gatewayAmount` DECIMAL(12,2) DEFAULT 0, ADD COLUMN `gatewayCurrency` VARCHAR(8) DEFAULT \'\';' },
  { table: 'orders', column: 'expiresAt', sql: 'ALTER TABLE `orders` ADD COLUMN `expiresAt` DATETIME NULL;' },
  { table: 'withdrawal_requests', column: 'instructorReturnedToAdmin', sql: 'ALTER TABLE `withdrawal_requests` ADD COLUMN `instructorReturnedToAdmin` TINYINT(1) DEFAULT 0, ADD COLUMN `instructorReturnedAmount` DECIMAL(10,2) DEFAULT 0.00, ADD COLUMN `adminReturnedToStudent` TINYINT(1) DEFAULT 0;' },
  { table: 'modules', column: 'description', sql: 'ALTER TABLE \`modules\` ADD COLUMN \`description\` TEXT;' },
  { table: 'users', column: 'walletBalance', sql: 'ALTER TABLE \`users\` ADD COLUMN \`walletBalance\` DECIMAL(10,2) DEFAULT 0.00;' },
  { table: 'users', column: 'canCreateCourse', sql: 'ALTER TABLE \`users\` ADD COLUMN \`canCreateCourse\` TINYINT(1) DEFAULT 1;' },
  { table: 'users', column: 'canUploadModule', sql: 'ALTER TABLE \`users\` ADD COLUMN \`canUploadModule\` TINYINT(1) DEFAULT 1;' },
  { table: 'users', column: 'canReceivePayment', sql: 'ALTER TABLE \`users\` ADD COLUMN \`canReceivePayment\` TINYINT(1) DEFAULT 1;' },
  { table: 'courses', column: 'approvalStatus', sql: "ALTER TABLE \`courses\` ADD COLUMN \`approvalStatus\` ENUM('pending', 'approved', 'rejected') DEFAULT 'approved';" },
  { table: 'courses', column: 'approvalNote', sql: 'ALTER TABLE \`courses\` ADD COLUMN \`approvalNote\` TEXT;' },
  { table: 'courses', column: 'approvedBy', sql: 'ALTER TABLE \`courses\` ADD COLUMN \`approvedBy\` VARCHAR(36) NULL;' },
  { table: 'courses', column: 'approvedAt', sql: 'ALTER TABLE \`courses\` ADD COLUMN \`approvedAt\` DATETIME NULL;' },
  { table: 'orders', column: 'approvalNote', sql: "ALTER TABLE \`orders\` ADD COLUMN \`approvalNote\` TEXT, MODIFY COLUMN \`paymentMethod\` ENUM('card', 'bkash', 'nagad', 'stripe', 'wallet', 'free') DEFAULT 'card';" },
  { table: 'orders', column: 'approvedBy', sql: 'ALTER TABLE \`orders\` ADD COLUMN \`approvedBy\` VARCHAR(36) NULL;' },
  { table: 'orders', column: 'approvedAt', sql: 'ALTER TABLE \`orders\` ADD COLUMN \`approvedAt\` DATETIME NULL;' },
  { table: 'lessons', column: 'contentType', sql: 'ALTER TABLE `lessons` ADD COLUMN `contentType` VARCHAR(50) DEFAULT "text";' },
  { table: 'lessons', column: 'contentUrl', sql: 'ALTER TABLE `lessons` ADD COLUMN `contentUrl` TEXT;' },
  { table: 'lessons', column: 'lessonInfo', sql: 'ALTER TABLE `lessons` ADD COLUMN `lessonInfo` LONGTEXT;' },
  { table: 'lessons', column: 'transcriptText', sql: 'ALTER TABLE `lessons` ADD COLUMN `transcriptText` LONGTEXT;' },
  { table: 'lessons', column: 'transcriptCues', sql: 'ALTER TABLE `lessons` ADD COLUMN `transcriptCues` LONGTEXT;' },

  // Course metadata extensions
  { table: 'courses', column: 'level', sql: 'ALTER TABLE `courses` ADD COLUMN `level` VARCHAR(40) DEFAULT "Introductory";' },
  { table: 'courses', column: 'durationWeeks', sql: 'ALTER TABLE `courses` ADD COLUMN `durationWeeks` INT DEFAULT 4;' },
  { table: 'courses', column: 'effortHours', sql: 'ALTER TABLE `courses` ADD COLUMN `effortHours` INT DEFAULT 5;' },
  { table: 'courses', column: 'language', sql: 'ALTER TABLE `courses` ADD COLUMN `language` VARCHAR(60) DEFAULT "English";' },
  { table: 'courses', column: 'institutionName', sql: 'ALTER TABLE `courses` ADD COLUMN `institutionName` VARCHAR(150) DEFAULT "SmartLearn Faculty";' },
  { table: 'courses', column: 'credentialType', sql: 'ALTER TABLE `courses` ADD COLUMN `credentialType` VARCHAR(50) DEFAULT "Course";' },
  { table: 'courses', column: 'learningOutcomes', sql: 'ALTER TABLE `courses` ADD COLUMN `learningOutcomes` LONGTEXT;' },
  { table: 'courses', column: 'skills', sql: 'ALTER TABLE `courses` ADD COLUMN `skills` LONGTEXT;' },
  { table: 'courses', column: 'auditAvailable', sql: 'ALTER TABLE `courses` ADD COLUMN `auditAvailable` TINYINT(1) DEFAULT 1;' },

  // Enrollment extensions
  { table: 'enrollments', column: 'trackType', sql: 'ALTER TABLE `enrollments` ADD COLUMN `trackType` VARCHAR(30) DEFAULT "verified";' },
  { table: 'enrollments', column: 'weeklyGoalLessons', sql: 'ALTER TABLE `enrollments` ADD COLUMN `weeklyGoalLessons` INT DEFAULT 3;' },
  { table: 'enrollments', column: 'lastAccessedLesson', sql: 'ALTER TABLE `enrollments` ADD COLUMN `lastAccessedLesson` VARCHAR(36) NULL;' },

  // Course Pricing & Scheduled / Early-Bird Discounts
  { table: 'courses', column: 'discountType', sql: "ALTER TABLE `courses` ADD COLUMN `discountType` ENUM('none', 'percentage', 'fixed') DEFAULT 'none';" },
  { table: 'courses', column: 'discountValue', sql: 'ALTER TABLE `courses` ADD COLUMN `discountValue` DECIMAL(10,2) DEFAULT 0.00;' },
  { table: 'courses', column: 'discountLabel', sql: "ALTER TABLE `courses` ADD COLUMN `discountLabel` VARCHAR(120) DEFAULT '';" },
  { table: 'courses', column: 'discountStartsAt', sql: 'ALTER TABLE `courses` ADD COLUMN `discountStartsAt` DATETIME NULL;' },
  { table: 'courses', column: 'discountEndsAt', sql: 'ALTER TABLE `courses` ADD COLUMN `discountEndsAt` DATETIME NULL;' },
  { table: 'courses', column: 'earlyBirdLimit', sql: 'ALTER TABLE `courses` ADD COLUMN `earlyBirdLimit` INT DEFAULT 0;' },
  { table: 'courses', column: 'minPriceFloor', sql: 'ALTER TABLE `courses` ADD COLUMN `minPriceFloor` DECIMAL(10,2) DEFAULT 0.00;' },
  { table: 'courses', column: 'allowCoupons', sql: 'ALTER TABLE `courses` ADD COLUMN `allowCoupons` TINYINT(1) DEFAULT 1;' },
  { table: 'courses', column: 'allowPlatformCoupons', sql: 'ALTER TABLE `courses` ADD COLUMN `allowPlatformCoupons` TINYINT(1) DEFAULT 1;' },

  // Order Discount & Coupon Breakdown
  { table: 'orders', column: 'originalAmount', sql: 'ALTER TABLE `orders` ADD COLUMN `originalAmount` DECIMAL(10,2) DEFAULT 0.00;' },
  { table: 'orders', column: 'courseDiscountAmount', sql: 'ALTER TABLE `orders` ADD COLUMN `courseDiscountAmount` DECIMAL(10,2) DEFAULT 0.00;' },
  { table: 'orders', column: 'couponDiscountAmount', sql: 'ALTER TABLE `orders` ADD COLUMN `couponDiscountAmount` DECIMAL(10,2) DEFAULT 0.00;' },
  { table: 'orders', column: 'couponId', sql: 'ALTER TABLE `orders` ADD COLUMN `couponId` VARCHAR(36) NULL;' },
  { table: 'orders', column: 'couponCode', sql: "ALTER TABLE `orders` ADD COLUMN `couponCode` VARCHAR(64) DEFAULT '';" },

  // Platform Governance Toggle for Instructor Coupons
  { table: 'platform_settings', column: 'allowInstructorCoupons', sql: 'ALTER TABLE `platform_settings` ADD COLUMN `allowInstructorCoupons` TINYINT(1) DEFAULT 1;' },

  // Reward Points & Course-Only Reward Dollars (Hybrid Checkout)
  { table: 'users', column: 'rewardPoints', sql: 'ALTER TABLE `users` ADD COLUMN `rewardPoints` INT DEFAULT 0;' },
  { table: 'users', column: 'lifetimeRewardPoints', sql: 'ALTER TABLE `users` ADD COLUMN `lifetimeRewardPoints` INT DEFAULT 0;' },
  { table: 'users', column: 'rewardCreditBalance', sql: 'ALTER TABLE `users` ADD COLUMN `rewardCreditBalance` DECIMAL(10,2) DEFAULT 0.00;' },
  { table: 'orders', column: 'rewardCreditUsed', sql: 'ALTER TABLE `orders` ADD COLUMN `rewardCreditUsed` DECIMAL(10,2) DEFAULT 0.00;' },
  { table: 'orders', column: 'rewardCreditDeducted', sql: 'ALTER TABLE `orders` ADD COLUMN `rewardCreditDeducted` TINYINT(1) DEFAULT 0;' },
  { table: 'orders', column: 'rewardPointsEarned', sql: 'ALTER TABLE `orders` ADD COLUMN `rewardPointsEarned` INT DEFAULT 0;' },
  { table: 'reward_settings', column: 'dailyCheckInPoints', sql: 'ALTER TABLE `reward_settings` ADD COLUMN `dailyCheckInPoints` INT DEFAULT 1;' },

  // v4: extended lecture session fields for lecturers
  { table: 'lecture_sessions', column: 'platform', sql: "ALTER TABLE `lecture_sessions` ADD COLUMN `platform` VARCHAR(40) DEFAULT 'zoom';" },
  { table: 'lecture_sessions', column: 'meetingPasscode', sql: "ALTER TABLE `lecture_sessions` ADD COLUMN `meetingPasscode` VARCHAR(80) DEFAULT '';" },
  { table: 'lecture_sessions', column: 'roomLocation', sql: "ALTER TABLE `lecture_sessions` ADD COLUMN `roomLocation` VARCHAR(160) DEFAULT '';" },
  { table: 'lecture_sessions', column: 'agendaTopics', sql: 'ALTER TABLE `lecture_sessions` ADD COLUMN `agendaTopics` TEXT;' },
  { table: 'lecture_sessions', column: 'materialsUrl', sql: "ALTER TABLE `lecture_sessions` ADD COLUMN `materialsUrl` VARCHAR(500) DEFAULT '';" },
  { table: 'lecture_sessions', column: 'recordingUrl', sql: "ALTER TABLE `lecture_sessions` ADD COLUMN `recordingUrl` VARCHAR(500) DEFAULT '';" },
  { table: 'lecture_sessions', column: 'timezone', sql: "ALTER TABLE `lecture_sessions` ADD COLUMN `timezone` VARCHAR(60) DEFAULT 'Asia/Dhaka';" },
  { table: 'lecture_sessions', column: 'reminderMinutes', sql: 'ALTER TABLE `lecture_sessions` ADD COLUMN `reminderMinutes` INT DEFAULT 15;' },
  { table: 'lecture_sessions', column: 'isMandatory', sql: 'ALTER TABLE `lecture_sessions` ADD COLUMN `isMandatory` TINYINT(1) DEFAULT 0;' },
  { table: 'lecture_sessions', column: 'maxAttendees', sql: 'ALTER TABLE `lecture_sessions` ADD COLUMN `maxAttendees` INT DEFAULT 0;' },

  // v5: course impressions, unique reach & detail views counters
  { table: 'courses', column: 'impressionsCount', sql: 'ALTER TABLE `courses` ADD COLUMN `impressionsCount` INT DEFAULT 0;' },
  { table: 'courses', column: 'reachCount', sql: 'ALTER TABLE `courses` ADD COLUMN `reachCount` INT DEFAULT 0;' },
  { table: 'courses', column: 'viewsCount', sql: 'ALTER TABLE `courses` ADD COLUMN `viewsCount` INT DEFAULT 0;' },

  // v6: rich assignment fields (rubric, submission instructions, file submission toggle)
  { table: 'assessments', column: 'rubric', sql: 'ALTER TABLE `assessments` ADD COLUMN `rubric` TEXT;' },
  { table: 'assessments', column: 'submissionInstructions', sql: 'ALTER TABLE `assessments` ADD COLUMN `submissionInstructions` TEXT;' },
  { table: 'assessments', column: 'allowFileSubmission', sql: 'ALTER TABLE `assessments` ADD COLUMN `allowFileSubmission` TINYINT(1) DEFAULT 1;' },

  // v7: assignment module placement & sequential unlock gating
  { table: 'assessments', column: 'afterModule', sql: 'ALTER TABLE `assessments` ADD COLUMN `afterModule` VARCHAR(36) NULL;' },
  { table: 'assessments', column: 'unlocksNextModule', sql: 'ALTER TABLE `assessments` ADD COLUMN `unlocksNextModule` TINYINT(1) DEFAULT 0;' },
];

const constraintPatches = [
  { table: 'courses', name: 'fk_course_instructor', sql: 'ALTER TABLE `courses` ADD CONSTRAINT `fk_course_instructor` FOREIGN KEY (`instructor`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'modules', name: 'fk_module_course', sql: 'ALTER TABLE `modules` ADD CONSTRAINT `fk_module_course` FOREIGN KEY (`course`) REFERENCES `courses`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'lessons', name: 'fk_lesson_module', sql: 'ALTER TABLE `lessons` ADD CONSTRAINT `fk_lesson_module` FOREIGN KEY (`module`) REFERENCES `modules`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'assessments', name: 'fk_assessment_course', sql: 'ALTER TABLE `assessments` ADD CONSTRAINT `fk_assessment_course` FOREIGN KEY (`course`) REFERENCES `courses`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'questions', name: 'fk_question_assessment', sql: 'ALTER TABLE `questions` ADD CONSTRAINT `fk_question_assessment` FOREIGN KEY (`assessment`) REFERENCES `assessments`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'submissions', name: 'fk_sub_assessment', sql: 'ALTER TABLE `submissions` ADD CONSTRAINT `fk_sub_assessment` FOREIGN KEY (`assessment`) REFERENCES `assessments`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'submissions', name: 'fk_sub_user', sql: 'ALTER TABLE `submissions` ADD CONSTRAINT `fk_sub_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'grades', name: 'fk_grade_submission', sql: 'ALTER TABLE `grades` ADD CONSTRAINT `fk_grade_submission` FOREIGN KEY (`submission`) REFERENCES `submissions`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'grades', name: 'fk_grade_user', sql: 'ALTER TABLE `grades` ADD CONSTRAINT `fk_grade_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'grades', name: 'fk_grade_course', sql: 'ALTER TABLE `grades` ADD CONSTRAINT `fk_grade_course` FOREIGN KEY (`course`) REFERENCES `courses`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'grades', name: 'fk_grade_gradedBy', sql: 'ALTER TABLE `grades` ADD CONSTRAINT `fk_grade_gradedBy` FOREIGN KEY (`gradedBy`) REFERENCES `users`(`_id`) ON DELETE SET NULL ON UPDATE CASCADE;' },
  { table: 'enrollments', name: 'fk_enroll_user', sql: 'ALTER TABLE `enrollments` ADD CONSTRAINT `fk_enroll_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'enrollments', name: 'fk_enroll_course', sql: 'ALTER TABLE `enrollments` ADD CONSTRAINT `fk_enroll_course` FOREIGN KEY (`course`) REFERENCES `courses`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'orders', name: 'fk_order_user', sql: 'ALTER TABLE `orders` ADD CONSTRAINT `fk_order_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'orders', name: 'fk_order_course', sql: 'ALTER TABLE `orders` ADD CONSTRAINT `fk_order_course` FOREIGN KEY (`course`) REFERENCES `courses`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'orders', name: 'fk_order_instructor', sql: 'ALTER TABLE `orders` ADD CONSTRAINT `fk_order_instructor` FOREIGN KEY (`instructor`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'certificates', name: 'fk_cert_user', sql: 'ALTER TABLE `certificates` ADD CONSTRAINT `fk_cert_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'certificates', name: 'fk_cert_course', sql: 'ALTER TABLE `certificates` ADD CONSTRAINT `fk_cert_course` FOREIGN KEY (`course`) REFERENCES `courses`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'discussions', name: 'fk_disc_course', sql: 'ALTER TABLE `discussions` ADD CONSTRAINT `fk_disc_course` FOREIGN KEY (`course`) REFERENCES `courses`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'discussions', name: 'fk_disc_user', sql: 'ALTER TABLE `discussions` ADD CONSTRAINT `fk_disc_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'replies', name: 'fk_reply_discussion', sql: 'ALTER TABLE `replies` ADD CONSTRAINT `fk_reply_discussion` FOREIGN KEY (`discussion`) REFERENCES `discussions`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'replies', name: 'fk_reply_user', sql: 'ALTER TABLE `replies` ADD CONSTRAINT `fk_reply_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'notifications', name: 'fk_notif_user', sql: 'ALTER TABLE `notifications` ADD CONSTRAINT `fk_notif_user` FOREIGN KEY (`user`) REFERENCES `users`(`_id`) ON DELETE CASCADE ON UPDATE CASCADE;' },
  { table: 'enrollments', name: 'uq_enrollment_user_course', sql: 'ALTER TABLE `enrollments` ADD UNIQUE KEY `uq_enrollment_user_course` (`user`, `course`);' },
  { table: 'certificates', name: 'uq_certificate_user_course', sql: 'ALTER TABLE `certificates` ADD UNIQUE KEY `uq_certificate_user_course` (`user`, `course`);' },
];

const indexPatches = [
  { table: 'grades', name: 'idx_grade_submission', sql: 'ALTER TABLE `grades` ADD INDEX `idx_grade_submission` (`submission`);' },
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
      // Store and read every DATETIME as UTC so scheduled lectures, token expiry
      // and release times compare correctly regardless of the server's local zone.
      timezone: 'Z',
    });

    // Make CURRENT_TIMESTAMP defaults UTC as well (matches the ORM's UTC writes).
    pool.pool.on('connection', (rawConn) => {
      rawConn.query("SET time_zone = '+00:00'");
    });

    const conn = await pool.getConnection();
    console.log(`✅ MySQL Connected: ${host}:${port}/${database} (XAMPP MariaDB)`);
    conn.release();

    for (const sql of tableSchemas) {
      await pool.query(sql);
    }

    // Apply only genuinely missing columns (avoid unnecessary table rebuilds on every boot)
    const [existingCols] = await pool.query(
      `SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ?`,
      [database]
    );
    const colSet = new Set(existingCols.map((r) => `${r.TABLE_NAME}.${r.COLUMN_NAME}`));

    for (const patch of columnPatches) {
      if (!colSet.has(`${patch.table}.${patch.column}`)) {
        try {
          await pool.query(patch.sql);
          if (
            patch.table === 'withdrawal_requests' &&
            patch.column === 'instructorReturnedToAdmin'
          ) {
            await pool.query(
              'UPDATE `platform_settings` SET `requireAdminPaymentApproval` = 0 WHERE `settingKey` = ?',
              ['global']
            );
          }
        } catch {
          // Ignore if concurrently added
        }
      }
    }

    // Ensure reward_transactions.type ENUM includes 'daily_checkin' on existing databases
    const [txTypeRows] = await pool.query(
      `SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'reward_transactions' AND COLUMN_NAME = 'type'`,
      [database]
    );
    if (
      txTypeRows.length > 0 &&
      !String(txTypeRows[0].COLUMN_TYPE || '').includes("'daily_checkin'")
    ) {
      await pool.query(
        "ALTER TABLE `reward_transactions` MODIFY COLUMN `type` ENUM('purchase_earn', 'study_milestone', 'daily_checkin', 'redeem', 'credit_spend', 'credit_refund', 'points_clawback', 'admin_adjust') NOT NULL;"
      );
    }

    // Apply only genuinely missing constraints
    const [existingConstraints] = await pool.query(
      `SELECT TABLE_NAME, CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = ?`,
      [database]
    );
    const constraintSet = new Set(
      existingConstraints.map((r) => `${r.TABLE_NAME}.${r.CONSTRAINT_NAME}`)
    );

    for (const patch of constraintPatches) {
      if (!constraintSet.has(`${patch.table}.${patch.name}`)) {
        try {
          await pool.query(patch.sql);
        } catch {
          // Ignore if incompatible existing data or index exists
        }
      }
    }

    // Apply only genuinely missing indexes
    const [existingIndexes] = await pool.query(
      `SELECT TABLE_NAME, INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = ?`,
      [database]
    );
    const indexSet = new Set(existingIndexes.map((r) => `${r.TABLE_NAME}.${r.INDEX_NAME}`));

    for (const patch of indexPatches) {
      if (!indexSet.has(`${patch.table}.${patch.name}`)) {
        try {
          await pool.query(patch.sql);
        } catch {
          // Ignore if already exists
        }
      }
    }

    console.log(`📗 All ${tableSchemas.length} MySQL tables with FK/PK constraints verified/initialized.`);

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
