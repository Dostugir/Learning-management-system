/**
 * ============================================================
 * SmartLearn AI System - Capability & Feature Toggle Manager
 * ============================================================
 *
 * Manages per-skill and per-agent ON/OFF toggles, custom system instructions,
 * and optional per-capability AI model overrides stored in `ai_capabilities`.
 */

const AICapability = require('./models/AICapability');

const DEFAULT_CAPABILITIES = [
  // ── Skills ──
  {
    capabilityKey: 'skill:chat',
    kind: 'skill',
    name: 'RAG Course Tutor Skill',
    description: 'Answers student course questions grounded in syllabus and lesson materials.',
    isEnabled: true,
    requiredRoles: ['student', 'instructor', 'admin'],
  },
  {
    capabilityKey: 'skill:summarize',
    kind: 'skill',
    name: 'Lesson Summarizer Skill',
    description: 'Synthesizes structured summaries, key takeaways, and review checklists.',
    isEnabled: true,
    requiredRoles: ['student', 'instructor', 'admin'],
  },
  {
    capabilityKey: 'skill:quiz',
    kind: 'skill',
    name: 'Quiz Generator Skill',
    description: 'Generates structured MCQs and explanations from lesson text.',
    isEnabled: true,
    requiredRoles: ['instructor', 'admin'],
  },
  {
    capabilityKey: 'skill:recommendations',
    kind: 'skill',
    name: 'Study Path Recommender Skill',
    description: 'Produces personalized study recommendations from student progress and grades.',
    isEnabled: true,
    requiredRoles: ['student', 'instructor', 'admin'],
  },
  {
    capabilityKey: 'skill:grade_essay',
    kind: 'skill',
    name: 'Essay Auto-Grader Skill',
    description: 'Evaluates written responses against rubric criteria with suggested marks.',
    isEnabled: true,
    requiredRoles: ['instructor', 'admin'],
  },
  {
    capabilityKey: 'skill:plagiarism',
    kind: 'skill',
    name: 'Plagiarism & Originality Skill',
    description: 'Scans student writing for originality score, similarity, and integrity notes.',
    isEnabled: true,
    requiredRoles: ['student', 'instructor', 'admin'],
  },
  {
    capabilityKey: 'skill:write',
    kind: 'skill',
    name: 'Inline AI Writer Skill',
    description: 'Drafts, polishes, condenses, or expands text directly inside form fields for all users.',
    isEnabled: true,
    requiredRoles: ['student', 'instructor', 'admin'],
  },
  {
    capabilityKey: 'skill:assignment',
    kind: 'skill',
    name: 'AI Assignment Generator Skill',
    description: 'Designs complete assignments with instructions, rubrics, submission guides, and graded tasks.',
    isEnabled: true,
    requiredRoles: ['instructor', 'admin'],
  },

  // ── Multi-Step Agents ──
  {
    capabilityKey: 'agent:tutor',
    kind: 'agent',
    name: 'Academic Tutor Agent',
    description: 'Combines course RAG context, concept simplification, and study coaching.',
    isEnabled: true,
    requiredRoles: ['student', 'instructor', 'admin'],
  },
  {
    capabilityKey: 'agent:curriculum',
    kind: 'agent',
    name: 'Curriculum Architect Agent',
    description: 'Drafts a structured teaching summary and aligned MCQ quiz items from course topics.',
    isEnabled: true,
    requiredRoles: ['instructor', 'admin'],
  },
  {
    capabilityKey: 'agent:evaluator',
    kind: 'agent',
    name: 'Submission Evaluator Agent',
    description: 'Runs Rubric Grading + Plagiarism Check together to produce a unified grading verdict.',
    isEnabled: true,
    requiredRoles: ['instructor', 'admin'],
  },
];

const CAPABILITY_MAP = Object.fromEntries(
  DEFAULT_CAPABILITIES.map((c) => [c.capabilityKey, c])
);

const ensureDefaultCapabilities = async () => {
  try {
    const existing = await AICapability.find();
    const existingKeys = new Set(existing.map((c) => c.capabilityKey));

    for (const def of DEFAULT_CAPABILITIES) {
      if (!existingKeys.has(def.capabilityKey)) {
        await AICapability.create({
          capabilityKey: def.capabilityKey,
          kind: def.kind,
          name: def.name,
          description: def.description,
          isEnabled: def.isEnabled,
          preferredProviderId: null,
          systemPromptOverride: '',
        });
      }
    }
  } catch (err) {
    console.warn('[AI Capabilities] Auto-seed check skipped:', err.message);
  }
};

const getAllCapabilities = async () => {
  await ensureDefaultCapabilities();
  const docs = await AICapability.find().populate('preferredProviderId', 'name providerType modelName isActive isEnabled');
  return docs.map((d) => ({
    _id: d._id,
    capabilityKey: d.capabilityKey,
    kind: d.kind,
    name: d.name,
    description: d.description,
    isEnabled: Boolean(d.isEnabled),
    preferredProviderId: d.preferredProviderId?._id || d.preferredProviderId || null,
    preferredProvider: d.preferredProviderId && typeof d.preferredProviderId === 'object'
      ? {
          _id: d.preferredProviderId._id,
          name: d.preferredProviderId.name,
          providerType: d.preferredProviderId.providerType,
          modelName: d.preferredProviderId.modelName,
        }
      : null,
    systemPromptOverride: d.systemPromptOverride || '',
    requiredRoles: CAPABILITY_MAP[d.capabilityKey]?.requiredRoles || ['student', 'instructor', 'admin'],
    updatedAt: d.updatedAt,
  }));
};

const getCapabilityConfig = async (capabilityKey) => {
  await ensureDefaultCapabilities();
  const doc = await AICapability.findOne({ capabilityKey });
  const def = CAPABILITY_MAP[capabilityKey];
  if (!doc && !def) {
    const err = new Error(`Unknown AI capability: ${capabilityKey}`);
    err.statusCode = 404;
    throw err;
  }

  return {
    capabilityKey,
    kind: doc?.kind || def?.kind || 'skill',
    name: doc?.name || def?.name || capabilityKey,
    description: doc?.description || def?.description || '',
    isEnabled: doc ? Boolean(doc.isEnabled) : true,
    preferredProviderId: doc?.preferredProviderId || null,
    systemPromptOverride: doc?.systemPromptOverride || '',
    requiredRoles: def?.requiredRoles || ['student', 'instructor', 'admin'],
  };
};

const assertCapabilityEnabled = async (capabilityKey) => {
  const cap = await getCapabilityConfig(capabilityKey);
  if (!cap.isEnabled) {
    const err = new Error(`"${cap.name}" is currently disabled by the Admin.`);
    err.statusCode = 403;
    throw err;
  }
  return cap;
};

module.exports = {
  getAllCapabilities,
  getCapabilityConfig,
  assertCapabilityEnabled,
};
