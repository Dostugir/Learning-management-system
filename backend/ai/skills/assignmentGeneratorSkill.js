/**
 * ============================================================
 * SmartLearn AI Skill - Automated Assignment Generator
 * ============================================================
 * Drafts complete structured assignments (title, instructions,
 * submission guidelines, grading rubric, and written/project tasks)
 * ready for manual editing before saving to a course.
 */

const { executeSkillWithFallback } = require('./runSkill');
const { extractJsonPayload } = require('../providers/baseProvider');

const VALID_STYLES = {
  written: 'Written / Analytical Essay',
  project: 'Practical Applied Project',
  case_study: 'Real-World Case Study Analysis',
  coding: 'Hands-On Coding / Technical Lab',
  research: 'Research & Literature Review',
};

const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);

const validateAndNormalizeAssignment = (raw, { topic = '', totalMarks = 50, taskCount = 3 } = {}) => {
  const extracted = extractJsonPayload(raw, 'object');
  const parsed = JSON.parse(extracted);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Assignment output must be a JSON object.');
  }

  const rawTasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
  if (rawTasks.length === 0) {
    throw new Error('Assignment output did not contain any tasks.');
  }

  const safeTotal = Math.max(5, Math.min(500, Math.round(Number(totalMarks) || 50)));
  const tasks = [];

  for (const item of rawTasks) {
    if (!item || typeof item !== 'object') continue;
    const questionText = String(item.questionText || item.prompt || item.task || '').trim();
    if (questionText.length < 10) continue;
    const rawType = String(item.type || 'essay').toLowerCase();
    const type = rawType === 'shortanswer' || rawType === 'short_answer' ? 'shortanswer' : 'essay';
    const marks = Math.max(1, Math.min(200, Math.round(Number(item.marks) || Math.round(safeTotal / Math.max(1, rawTasks.length)))));
    const explanation =
      String(item.explanation || item.rubricNote || item.modelAnswer || '').trim() ||
      'Award full marks for accurate concepts, clear reasoning, and concrete supporting examples.';

    tasks.push({ questionText, type, marks, explanation });
    if (tasks.length >= Math.min(10, Math.max(1, Number(taskCount) || 3))) break;
  }

  if (tasks.length === 0) {
    throw new Error('Zero valid tasks remained after validation.');
  }

  return {
    title: String(parsed.title || `Assignment: ${topic || 'Course Application'}`).trim().slice(0, 180),
    description: String(parsed.description || '').trim(),
    submissionInstructions: String(parsed.submissionInstructions || '').trim(),
    rubric: String(parsed.rubric || '').trim(),
    tasks,
  };
};

const buildAssignmentFallback = ({
  courseTitle = '',
  topic = '',
  assignmentStyle = 'written',
  taskCount = 3,
  totalMarks = 50,
}) => {
  const focus = topic || courseTitle || 'Core Course Concepts';
  const styleLabel = VALID_STYLES[assignmentStyle] || VALID_STYLES.written;
  const count = Math.min(10, Math.max(1, Math.round(Number(taskCount) || 3)));
  const safeTotal = Math.max(5, Math.round(Number(totalMarks) || 50));
  const baseMark = Math.floor(safeTotal / count);
  const remainder = safeTotal - baseMark * count;

  const prompts = [
    `Define and explain the foundational concepts behind "${focus}", highlighting why they matter in practical scenarios.`,
    `Apply "${focus}" to design or analyze a realistic workflow, documenting your key decisions and tradeoffs.`,
    `Identify two common challenges or failure modes related to "${focus}" and propose concrete mitigation strategies.`,
    `Evaluate an alternative approach to "${focus}" and compare its strengths and limitations using evidence.`,
    `Synthesize your findings into a concise action plan or recommendation memo grounded in course material.`,
  ];

  const tasks = Array.from({ length: count }, (_, idx) => ({
    questionText: prompts[idx % prompts.length],
    type: idx === count - 1 ? 'essay' : 'shortanswer',
    marks: baseMark + (idx === count - 1 ? remainder : 0),
    explanation: `Assess accuracy of terminology, logical justification, and relevance to "${focus}".`,
  }));

  return {
    title: `${styleLabel}: ${focus}`.slice(0, 160),
    description: `In this ${styleLabel.toLowerCase()}, you will demonstrate practical understanding of "${focus}"${
      courseTitle ? ` from ${courseTitle}` : ''
    }. Complete every task thoughtfully using clear structure and specific examples.`,
    submissionInstructions:
      'Submit written responses directly in the assignment form below. If your deliverable includes code, diagrams, or a slide deck, attach a shareable link (GitHub, Google Drive, or live preview URL).',
    rubric:
      'Conceptual Accuracy (40%): Uses course concepts accurately.\nApplication & Depth (35%): Provides realistic examples and justified decisions.\nClarity & Structure (25%): Well-organized, concise, and professional writing.',
    tasks,
  };
};

const runAssignmentGeneratorSkill = async ({
  courseTitle = '',
  topic = '',
  content = '',
  assignmentStyle = 'written',
  taskCount = 3,
  difficulty = 'medium',
  totalMarks = 50,
  customPrompt = '',
  overrideProviderId = null,
}) => {
  const safeStyle = VALID_STYLES[assignmentStyle] ? assignmentStyle : 'written';
  const safeDiff = VALID_DIFFICULTIES.has(String(difficulty).toLowerCase())
    ? String(difficulty).toLowerCase()
    : 'medium';
  const safeCount = Math.min(10, Math.max(1, Math.round(Number(taskCount) || 3)));
  const safeTotal = Math.max(5, Math.min(500, Math.round(Number(totalMarks) || 50)));
  const clippedContent = String(content || '').trim().slice(0, 10000);

  return executeSkillWithFallback({
    capabilityKey: 'skill:assignment',
    overrideProviderId,
    temperature: 0.45,
    responseFormat: 'json',
    defaultSystemInstruction: `You are SmartLearn Academy's Curriculum Assessment Designer.
Return ONLY a valid JSON object matching this exact schema (no markdown fences, no commentary):
{
  "title": "Concise assignment title",
  "description": "Student instructions, context, and learning goals (3-5 sentences)",
  "submissionInstructions": "Deliverable format and submission guidelines (2-3 sentences)",
  "rubric": "Multi-line grading rubric with percentage weights totaling 100%",
  "tasks": [
    {
      "questionText": "Clear, specific task prompt for the student",
      "type": "essay",
      "marks": 20,
      "explanation": "Model answer / marking guide for the grader and AI Essay Grader"
    }
  ]
}
Rules:
1. Create exactly ${safeCount} distinct tasks whose "marks" sum to approximately ${safeTotal}.
2. Each task "type" must be either "essay" or "shortanswer".
3. Match style: ${VALID_STYLES[safeStyle]}. Match difficulty: ${safeDiff}.
4. Ground tasks in the provided course context/topic whenever available.`,
    buildPrompt: () => {
      const lines = [];
      if (courseTitle) lines.push(`Course: ${courseTitle}`);
      if (topic) lines.push(`Topic / Focus: ${topic}`);
      lines.push(`Style: ${VALID_STYLES[safeStyle]} | Difficulty: ${safeDiff} | Tasks: ${safeCount} | Target Marks: ${safeTotal}`);
      if (customPrompt) lines.push(`Instructor Requirements:\n${String(customPrompt).slice(0, 800)}`);
      if (clippedContent) lines.push(`Course Material:\n${clippedContent}`);
      return lines.join('\n\n');
    },
    parseOutput: (raw) =>
      validateAndNormalizeAssignment(raw, {
        topic: topic || courseTitle,
        totalMarks: safeTotal,
        taskCount: safeCount,
      }),
    fallbackHandler: () =>
      buildAssignmentFallback({
        courseTitle,
        topic,
        assignmentStyle: safeStyle,
        taskCount: safeCount,
        totalMarks: safeTotal,
      }),
  });
};

module.exports = { runAssignmentGeneratorSkill, buildAssignmentFallback };
