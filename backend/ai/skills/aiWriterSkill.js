/**
 * ============================================================
 * SmartLearn AI Skill - Inline Context-Aware AI Writer
 * ============================================================
 *
 * Helps any user (Student, Instructor, or Admin) draft, polish,
 * condense, expand, or formalize text directly inside form fields
 * such as reasons, announcements, feedback, descriptions, notes,
 * reviews, agendas, and bios.
 */

const { executeSkillWithFallback } = require('./runSkill');

const VALID_ACTIONS = new Set(['draft', 'improve', 'concise', 'expand', 'formal']);

const FIELD_GUIDE = {
  reward_adjustment_reason:
    'Write a concise, audit-ready reward ledger reason (1-2 sentences) clearly explaining the points or course-credit adjustment.',
  withdrawal_reason:
    'Write a polite, clear course withdrawal and refund request reason (1-2 sentences) from a student.',
  admin_contact_message:
    'Write a clear, respectful, professional message from a platform administrator to a user or instructor (2-4 sentences).',
  announcement:
    'Write an engaging, clear LMS announcement with key action items for learners (2-4 short sentences).',
  coupon_description:
    'Write a crisp, persuasive promotional coupon description (1-2 sentences) highlighting the discount value.',
  course_description:
    'Write a compelling, structured course description (3-5 sentences) covering scope, hands-on value, and target learners.',
  learning_outcomes:
    'Write 4-5 concrete, action-verb learning outcomes, ONE per line with NO bullet symbols or numbers.',
  module_description:
    'Write a clear 1-2 sentence overview of what learners cover in this module.',
  lesson_summary:
    'Write a crisp 2-sentence lesson summary highlighting objectives and key takeaways.',
  lesson_notes:
    'Write structured, readable lecture notes with short section headings or concise bullet points.',
  lecture_agenda:
    'Write a numbered 3-4 step live lecture agenda covering recap, core topic, practical demo, and Q&A.',
  lecture_notes:
    'Write brief, helpful preparation notes for students attending this scheduled session (1-2 sentences).',
  grading_feedback:
    'Write constructive, encouraging academic grading feedback referencing strengths and concrete next steps (2-3 sentences).',
  discussion_post:
    'Write a clear, thoughtful discussion question or topic description inviting peer replies (2-3 sentences).',
  course_review:
    'Write an authentic, balanced course review comment matching the given star rating (2-3 sentences).',
  study_notes:
    'Write concise personal study notes organized as crisp bullets for quick revision.',
  profile_bio:
    'Write a friendly, concise academic/professional profile bio (2-3 sentences).',
  general:
    'Write clear, natural, ready-to-use text suited for the given form field.',
};

const ACTION_GUIDE = {
  draft: 'Write fresh, ready-to-submit text based on the field purpose, context, and optional user hint.',
  improve: 'Polish grammar, clarity, and natural flow while preserving the user’s core meaning.',
  concise: 'Shorten the existing text to the clearest, punchiest 1-2 sentences without losing key facts.',
  expand: 'Expand the existing text with relevant, helpful detail while staying grounded and concise.',
  formal: 'Rewrite the existing text in a polished, institutional, professional tone.',
};

const stripWrappingQuotes = (value) => {
  const s = String(value || '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1).trim();
  }
  return s;
};

const formatContextSummary = (context = {}) => {
  if (!context || typeof context !== 'object') return '';
  return Object.entries(context)
    .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
    .slice(0, 12)
    .map(([k, v]) => `- ${k}: ${String(v).slice(0, 220)}`)
    .join('\n');
};

/** Smart context-aware fallback when no live LLM key is configured or reachable. */
const buildWriterFallback = ({
  fieldType = 'general',
  action = 'draft',
  currentText = '',
  instruction = '',
  context = {},
}) => {
  const cleanCurrent = String(currentText || '').trim();
  const hint = String(instruction || '').trim();

  // Basic text transformations for polish/concise/expand/formal when user already typed text
  if (cleanCurrent && action === 'concise') {
    const firstSentence = cleanCurrent.split(/(?<=[.!?])\s+/)[0] || cleanCurrent;
    return firstSentence.length <= 200 ? firstSentence : `${firstSentence.slice(0, 197).trim()}...`;
  }
  if (cleanCurrent && action === 'improve') {
    const normalized = cleanCurrent.replace(/\s+/g, ' ').trim();
    const capitalized = normalized.charAt(0).toUpperCase() + normalized.slice(1);
    return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
  }

  switch (fieldType) {
    case 'reward_adjustment_reason': {
      const pDelta = Number(context.pointsDelta || 0);
      const cDelta = Number(context.creditDelta || 0);
      const parts = [];
      if (pDelta !== 0) parts.push(`${pDelta > 0 ? '+' : ''}${pDelta} reward points`);
      if (cDelta !== 0) parts.push(`${cDelta > 0 ? '+' : '-'}$${Math.abs(cDelta).toFixed(2)} course credit`);
      const summary = parts.length ? parts.join(' and ') : 'reward balance adjustment';
      const student = context.studentName ? ` for ${context.studentName}` : '';
      return hint
        ? `Manual adjustment (${summary})${student}: ${hint.replace(/\.$/, '')}.`
        : `Manual ${summary}${student} verified by administrator for account reconciliation.`;
    }
    case 'withdrawal_reason': {
      const course = context.courseTitle ? ` from "${context.courseTitle}"` : '';
      return hint
        ? `I am requesting a withdrawal and refund${course} due to ${hint.replace(/\.$/, '')}. Thank you for your review.`
        : `I am requesting a withdrawal and refund${course} due to a scheduling conflict that prevents me from completing the course at this time.`;
    }
    case 'admin_contact_message': {
      const subj = context.subject ? ` regarding "${context.subject}"` : '';
      return `Hello,\n\nWe are reaching out from SmartLearn Academy Administration${subj}. ${
        hint || 'Please review this update in your dashboard and reply if you need any assistance.'
      }\n\nBest regards,\nSmartLearn Academy Team`;
    }
    case 'announcement': {
      const title = context.title ? `"${context.title}" — ` : '';
      return `${title}${
        hint || 'Please check the latest course updates, upcoming sessions, and deadlines in your dashboard.'
      } Reach out in the discussion forum if you have any questions.`;
    }
    case 'coupon_description': {
      const code = context.code ? `Use code ${context.code}` : 'Apply this promo code';
      const val =
        context.discountType === 'free'
          ? 'for 100% off'
          : context.discountType === 'fixed'
          ? `to save $${Number(context.discountValue || 0).toFixed(2)}`
          : context.discountValue
          ? `to save ${context.discountValue}%`
          : 'for a limited-time discount';
      return `${code} at checkout ${val}${hint ? ` — ${hint}` : ''}.`;
    }
    case 'course_description': {
      const title = context.title || 'this course';
      const cat = context.category ? ` in ${context.category}` : '';
      const level = context.level ? `${context.level.toLowerCase()}-level ` : '';
      return `Master ${title} with this ${level}program${cat}. Designed around structured modules, practical projects, and guided assessments, learners build job-ready skills step by step.${
        hint ? ` ${hint}` : ''
      }`;
    }
    case 'learning_outcomes':
      return [
        `Explain core concepts and principles of ${context.title || 'the subject'}`,
        'Apply practical workflows to solve realistic case studies',
        'Analyze tradeoffs and evaluate solutions using structured criteria',
        'Build and present a complete project demonstrating mastery',
      ].join('\n');
    case 'module_description':
      return `Covers core concepts, guided examples, and practical exercises for ${
        context.title || 'this module'
      }.${hint ? ` ${hint}` : ''}`;
    case 'lesson_summary':
      return `In "${context.title || 'this lesson'}", learners explore essential concepts, walkthrough examples, and practical takeaways.${
        hint ? ` ${hint}` : ''
      }`;
    case 'lesson_notes':
      return `## Key Concepts\n- Core principles introduced in ${context.title || 'this unit'}\n- Practical steps and best practices\n\n## Review Checklist\n- Summarize the main takeaway in your own words\n- Practice applying the workflow to an example`;
    case 'lecture_agenda':
      return `1. Quick recap of previous unit (${context.title || 'key concepts'})\n2. Live walkthrough & practical demonstration\n3. Common pitfalls and problem-solving tips\n4. Open Q&A and next-week preview`;
    case 'lecture_notes':
      return `Please join a few minutes early and review prior lesson materials so you can follow along during ${
        context.title || 'this session'
      }. Bring any questions for the live Q&A.`;
    case 'grading_feedback': {
      const pct = context.percentage !== undefined ? Number(context.percentage) : null;
      const opening =
        pct !== null && pct >= 80
          ? 'Excellent work demonstrating strong understanding of the core material.'
          : pct !== null && pct >= 50
          ? 'Good effort overall with solid progress on the main concepts.'
          : 'Thank you for submitting your work.';
      return `${opening} ${
        hint || 'Review the rubric comments for each question and focus on strengthening explanations and supporting examples in your next attempt.'
      }`;
    }
    case 'discussion_post':
      return `I would love to hear everyone's thoughts on ${context.title || 'this topic'}. ${
        hint || 'What approach or example worked best for you, and are there any common edge cases to watch out for?'
      }`;
    case 'course_review': {
      const course = context.courseTitle || 'this course';
      const rating = Number(context.rating || 5);
      return rating >= 4
        ? `I really enjoyed ${course}. The lessons were clearly structured, practical, and easy to follow from start to finish.${
            hint ? ` ${hint}` : ''
          }`
        : `${course} covers useful foundational ideas, though adding more worked examples would make it even clearer.${
            hint ? ` ${hint}` : ''
          }`;
    }
    case 'study_notes':
      return `- Unit: ${context.lessonTitle || context.courseTitle || 'Current Lesson'}\n- Key idea: ${
        hint || 'Summarize the main definition or concept in one line'
      }\n- Follow-up: Practice one example before moving on`;
    case 'profile_bio': {
      const role = context.role ? `${context.role} at SmartLearn Academy` : 'Member of SmartLearn Academy';
      return `${context.name || 'Learner'} is a ${role}, focused on continuous skill building and applied learning.${
        hint ? ` ${hint}` : ''
      }`;
    }
    default:
      if (cleanCurrent) {
        return hint ? `${cleanCurrent} ${hint}` : cleanCurrent;
      }
      return hint || 'Drafted note ready for review and submission.';
  }
};

const runAiWriterSkill = async ({
  fieldType = 'general',
  fieldLabel = '',
  action = 'draft',
  currentText = '',
  instruction = '',
  context = {},
  userRole = 'student',
  maxLength = 1200,
  overrideProviderId = null,
}) => {
  const safeAction = VALID_ACTIONS.has(String(action)) ? String(action) : 'draft';
  const safeFieldType = FIELD_GUIDE[fieldType] ? fieldType : 'general';
  const safeCurrent = String(currentText || '').trim().slice(0, 4000);
  const safeInstruction = String(instruction || '').trim().slice(0, 500);
  const safeMax = Math.min(3000, Math.max(80, Math.round(Number(maxLength) || 1200)));
  const contextText = formatContextSummary(context);

  return executeSkillWithFallback({
    capabilityKey: 'skill:write',
    overrideProviderId,
    temperature: safeAction === 'concise' || safeAction === 'formal' ? 0.25 : 0.45,
    responseFormat: 'text',
    defaultSystemInstruction: `You are SmartLearn Academy's inline AI Writing Assistant helping a ${userRole}.
Output Rules:
1. Return ONLY the clean, ready-to-insert text for the requested form field.
2. Do NOT include any conversational intro ("Sure!", "Here is..."), markdown code fences, or wrapping quotation marks.
3. Keep the output concise, authentic, and under ${safeMax} characters.
4. Field guidance: ${FIELD_GUIDE[safeFieldType]}
5. Requested action (${safeAction}): ${ACTION_GUIDE[safeAction]}`,
    buildPrompt: () => {
      const sections = [`Target field: ${fieldLabel || safeFieldType} (${safeFieldType})`];
      if (contextText) sections.push(`Context:\n${contextText}`);
      if (safeCurrent) sections.push(`Current draft:\n${safeCurrent}`);
      if (safeInstruction) sections.push(`User instruction / hint:\n${safeInstruction}`);
      return sections.join('\n\n');
    },
    parseOutput: (raw) => stripWrappingQuotes(raw).slice(0, safeMax),
    fallbackHandler: () =>
      buildWriterFallback({
        fieldType: safeFieldType,
        action: safeAction,
        currentText: safeCurrent,
        instruction: safeInstruction,
        context,
      }).slice(0, safeMax),
  });
};

module.exports = { runAiWriterSkill, buildWriterFallback };
