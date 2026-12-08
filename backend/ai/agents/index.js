/**
 * ============================================================
 * SmartLearn AI System - Agents Orchestrator & Registry
 * ============================================================
 */

const { getCapabilityConfig } = require('../capabilityManager');
const { runTutorAgent } = require('./tutorAgent');
const { runCurriculumAgent } = require('./curriculumAgent');
const { runEvaluatorAgent } = require('./evaluatorAgent');

const AGENT_MAP = {
  'agent:tutor': runTutorAgent,
  tutor: runTutorAgent,
  'agent:curriculum': runCurriculumAgent,
  curriculum: runCurriculumAgent,
  'agent:evaluator': runEvaluatorAgent,
  evaluator: runEvaluatorAgent,
};

const normalizeAgentKey = (key) => {
  const clean = String(key || '').trim().toLowerCase();
  return clean.startsWith('agent:') ? clean : `agent:${clean}`;
};

const executeAgent = async ({ agentKey, input = {}, user }) => {
  const normalizedKey = normalizeAgentKey(agentKey);
  const runner = AGENT_MAP[normalizedKey];

  if (!runner) {
    const err = new Error(`Unknown AI agent "${agentKey}".`);
    err.statusCode = 404;
    throw err;
  }

  const cap = await getCapabilityConfig(normalizedKey);
  if (!cap.isEnabled) {
    const err = new Error(`"${cap.name}" is currently disabled by the Admin.`);
    err.statusCode = 403;
    throw err;
  }

  if (user && cap.requiredRoles && !cap.requiredRoles.includes(user.role)) {
    const err = new Error(
      `Role "${user.role}" is not permitted to invoke "${cap.name}".`
    );
    err.statusCode = 403;
    throw err;
  }

  return runner(input, user);
};

module.exports = {
  AGENT_MAP,
  normalizeAgentKey,
  executeAgent,
};
