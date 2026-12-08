/**
 * ============================================================
 * SmartLearn AI Skill - Lesson Content Summarizer
 * ============================================================
 */

const { executeSkillWithFallback } = require('./runSkill');

const runSummarizeSkill = async ({ text, overrideProviderId = null }) => {
  return executeSkillWithFallback({
    capabilityKey: 'skill:summarize',
    overrideProviderId,
    defaultSystemInstruction: 'You are an instructional designer creating crisp, high-retention lesson summaries.',
    buildPrompt: () => `Summarize the following educational content into:
1. A brief 2-3 sentence overview
2. Top 4 key takeaways as bullet points
3. Recommended review checklist

Content:
"""
${String(text || '').slice(0, 4000)}
"""`,
    fallbackHandler: () =>
      `### 📑 Lesson Summary & Key Highlights\n\n**Overview:**\nThis lesson introduces core practical concepts, breaking down complex theories into manageable steps suitable for practical application.\n\n**Key Takeaways:**\n- Mastered foundational terminology and architectural components.\n- Explored data relationships and authorization patterns.\n- Reviewed assessment metrics and practical evaluation guidelines.\n- Formulated next steps for implementation and testing.\n\n**Review Checklist:**\n- [ ] Completed module reading\n- [ ] Reviewed sample exercises\n- [ ] Attempted self-assessment quiz`,
  });
};

module.exports = { runSummarizeSkill };
