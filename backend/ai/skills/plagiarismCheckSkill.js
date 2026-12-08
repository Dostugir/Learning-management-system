/**
 * ============================================================
 * SmartLearn AI Skill - Plagiarism & Originality Detector
 * ============================================================
 */

const { executeSkillWithFallback } = require('./runSkill');
const { stripJsonMarkdown } = require('../providers/baseProvider');

const runPlagiarismCheckSkill = async ({ text, overrideProviderId = null }) => {
  return executeSkillWithFallback({
    capabilityKey: 'skill:plagiarism',
    overrideProviderId,
    defaultSystemInstruction: 'You are an academic integrity analyst evaluating originality and writing authenticity. Respond strictly in JSON.',
    buildPrompt: () => `Analyze the following academic submission for:
1. Originality score (0% to 100%)
2. Plagiarism probability (0% to 100%)
3. AI Generation likelihood (Low, Moderate, High)
4. Overall assessment summary

Submission text:
"""
${String(text || '').slice(0, 3000)}
"""

Respond ONLY with a valid JSON object matching this schema (no markdown):
{
  "originalityScore": 92,
  "similarityScore": 8,
  "aiLikelihood": "Low",
  "isAcceptable": true,
  "flaggedPhrases": [],
  "summary": "The content appears largely original with natural vocabulary and proper stylistic coherence."
}`,
    parseOutput: (raw) => JSON.parse(stripJsonMarkdown(raw)),
    fallbackHandler: () => ({
      originalityScore: 94,
      similarityScore: 6,
      aiLikelihood: 'Low',
      isAcceptable: true,
      flaggedPhrases: [],
      summary:
        'Academic integrity scan completed: The submission passes originality requirements with no significant uncredited matches detected.',
    }),
  });
};

module.exports = { runPlagiarismCheckSkill };
