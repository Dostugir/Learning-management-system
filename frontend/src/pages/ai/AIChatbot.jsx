/**
 * ============================================================
 * SmartLearn LMS - AI Chatbot Page
 * ============================================================
 *
 * Context-aware multi-turn AI Teaching Assistant.
 * Students select an enrolled or catalog course to ground explanations
 * in that course's lecture notes, summaries, and transcripts.
 *
 * @page
 */

import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import {
  HiOutlineSparkles,
  HiOutlinePaperAirplane,
  HiOutlineBookOpen,
  HiOutlineLightBulb,
  HiOutlineTrash,
} from 'react-icons/hi';
import toast from 'react-hot-toast';

const MARKDOWN_PROSE_CLS =
  'space-y-2 [&_h1]:text-base [&_h1]:font-bold [&_h2]:text-sm [&_h2]:font-bold [&_h3]:text-sm [&_h3]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_code]:bg-black/5 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:font-mono [&_code]:text-xs [&_pre]:bg-slate-900 [&_pre]:text-slate-100 [&_pre]:p-3 [&_pre]:rounded-lg [&_pre]:overflow-x-auto [&_pre_code]:bg-transparent [&_pre_code]:p-0';

const AIChatbot = () => {
  const { user } = useAuth();

  const createGreeting = () => ({
    sender: 'ai',
    isGreeting: true,
    text: `Hello ${user?.firstName || 'there'}! I am your SmartLearn AI Course Tutor. Select a course above and ask me anything about its lessons, transcripts, or core concepts.`,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });

  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [aiStatus, setAiStatus] = useState(null);
  const [useTutorAgent, setUseTutorAgent] = useState(true);
  const [includeStudyTips, setIncludeStudyTips] = useState(false);
  const [messages, setMessages] = useState(() => [createGreeting()]);
  const [inputPrompt, setInputPrompt] = useState('');
  const [loading, setLoading] = useState(false);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    const fetchCoursesAndAI = async () => {
      try {
        const [enrRes, crsRes, capRes] = await Promise.all([
          user?.role === 'student'
            ? API.get('/enrollments/my-enrollments').catch(() => ({ data: { enrollments: [] } }))
            : Promise.resolve({ data: { enrollments: [] } }),
          API.get('/courses'),
          API.get('/ai/capabilities').catch(() => ({ data: null })),
        ]);

        const enrolledCourses = (enrRes.data.enrollments || [])
          .filter((e) => e.status !== 'dropped' && e.course?._id)
          .map((e) => ({ ...e.course, _isEnrolled: true }));
        const catalogCourses = crsRes.data.courses || [];

        const seen = new Set();
        const merged = [];
        for (const c of [...enrolledCourses, ...catalogCourses]) {
          if (!c?._id || seen.has(c._id)) continue;
          seen.add(c._id);
          merged.push(c);
        }

        setCourses(merged);
        if (merged.length > 0) {
          setSelectedCourseId(merged[0]._id);
        }
        if (capRes.data) {
          setAiStatus(capRes.data);
        }
      } catch (err) {
        console.error('Failed to load courses for AI chat:', err);
      }
    };

    fetchCoursesAndAI();
  }, [user?.role]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSendMessage = async (customText = null) => {
    const textToSend = (customText || inputPrompt).trim();
    if (!textToSend || loading) return;

    const history = messages
      .filter((m) => !m.isGreeting && !m.isError && m.text)
      .slice(-10)
      .map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text,
      }));

    const userMessage = {
      sender: 'user',
      text: textToSend,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!customText) setInputPrompt('');
    setLoading(true);

    try {
      const endpoint = useTutorAgent ? '/ai/agents/run' : '/ai/chat';
      const payload = useTutorAgent
        ? {
            agentKey: 'tutor',
            input: {
              courseId: selectedCourseId || undefined,
              message: textToSend,
              history,
              includeStudyTips,
            },
          }
        : {
            courseId: selectedCourseId || undefined,
            message: textToSend,
            history,
          };

      const { data } = await API.post(endpoint, payload);

      const aiReply = {
        sender: 'ai',
        text: data.reply,
        studyTip: data.studyTip || null,
        meta: data.meta,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiReply]);
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to get answer from AI tutor.';
      toast.error(errMsg);
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          isError: true,
          text: errMsg,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = [
    'Explain the core concepts from this course in clear steps',
    'Give me 3 practice self-check questions with brief answers',
    'Summarize the key takeaways across the lessons in this course',
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col h-[calc(100vh-140px)]">
      {/* Header and Course Selector */}
      <div className="bg-white p-5 rounded-2xl border border-surface-border shadow-card mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-ai-600 text-white flex items-center justify-center shadow-sm">
            <HiOutlineSparkles className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-semibold text-dark-900">SmartLearn AI Course Tutor</h1>
              {aiStatus?.activeModel && (
                <span className="px-2 py-0.5 rounded-full bg-ai-50 text-ai-700 border border-ai-200 text-[10px] font-mono font-bold">
                  {aiStatus.activeModel.modelName}
                </span>
              )}
            </div>
            <p className="text-xs text-dark-500">Multi-turn course-grounded academic tutor with lesson citations</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setUseTutorAgent((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
              useTutorAgent
                ? 'bg-ai-50 text-ai-700 border-ai-200'
                : 'bg-surface-canvas text-dark-600 border-surface-border'
            }`}
            title="Switch between Tutor Agent and RAG Chat Skill"
          >
            {useTutorAgent ? 'Agent: Tutor' : 'Skill: Chat'}
          </button>

          {useTutorAgent && (
            <button
              type="button"
              onClick={() => setIncludeStudyTips((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                includeStudyTips
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-surface-canvas text-dark-600 border-surface-border'
              }`}
              title="Also attach personalized study tips based on your course progress"
            >
              {includeStudyTips ? 'Study Tips: ON' : 'Study Tips: OFF'}
            </button>
          )}

          <HiOutlineBookOpen className="w-5 h-5 text-primary-600" />
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="w-full sm:w-60 px-3 py-2 border border-surface-border rounded-lg text-xs font-semibold focus:border-primary-600 outline-none bg-surface-canvas"
          >
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c._isEnrolled ? `[Enrolled] ${c.title}` : c.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setMessages([createGreeting()])}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-surface-border text-xs font-semibold text-dark-600 hover:bg-surface-canvas"
            title="Clear chat history"
          >
            <HiOutlineTrash className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Clear</span>
          </button>
        </div>
      </div>

      <div className="flex-1 bg-white rounded-2xl border border-surface-border shadow-card p-6 overflow-y-auto space-y-4 mb-4">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-2xl px-5 py-3.5 rounded-2xl text-sm leading-relaxed ${
                m.sender === 'user'
                  ? 'bg-primary-900 text-white rounded-br-none shadow-sm whitespace-pre-wrap'
                  : 'bg-surface-canvas border border-surface-border text-dark-900 rounded-bl-none'
              }`}
            >
              {m.sender === 'user' ? (
                m.text
              ) : (
                <div className={MARKDOWN_PROSE_CLS}>
                  <ReactMarkdown>{m.text}</ReactMarkdown>
                </div>
              )}

              {m.studyTip?.recommendation && (
                <div className="mt-3 pt-3 border-t border-surface-border text-xs space-y-1.5">
                  <p className="font-bold text-ai-700">Personalized Study Tip</p>
                  <p className="text-dark-700">{m.studyTip.recommendation}</p>
                  {Array.isArray(m.studyTip.focusAreas) && m.studyTip.focusAreas.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {m.studyTip.focusAreas.map((fa, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded bg-ai-50 text-ai-700 border border-ai-200 text-[11px] font-semibold"
                        >
                          {fa}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 mt-1 px-1">
              <span className="text-[10px] text-dark-400">{m.time}</span>
              {m.meta && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                    m.meta.usedFallback
                      ? 'bg-amber-50 text-amber-700 border border-amber-200'
                      : 'bg-ai-50 text-ai-700 border border-ai-200'
                  }`}
                >
                  {m.meta.usedFallback ? 'Offline course match' : m.meta.modelUsed || 'Live AI'}
                </span>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-ai-600 font-semibold bg-ai-50 px-4 py-2.5 rounded-xl w-fit border border-ai-200">
            <HiOutlineSparkles className="w-4 h-4 animate-spin" />
            <span>AI Tutor is reviewing course syllabus...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 mb-2">
        {quickPrompts.map((qp, i) => (
          <button
            key={i}
            onClick={() => handleSendMessage(qp)}
            className="flex-shrink-0 text-xs px-3 py-1.5 bg-white border border-surface-border hover:bg-ai-50 hover:text-ai-600 text-dark-700 rounded-lg transition font-semibold flex items-center gap-1.5"
          >
            <HiOutlineLightBulb className="w-3.5 h-3.5 text-ai-600" />
            <span>{qp}</span>
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={inputPrompt}
          onChange={(e) => setInputPrompt(e.target.value)}
          placeholder="Ask a question about this course or topic..."
          className="flex-1 px-4 py-3 bg-white border border-surface-border rounded-xl text-sm focus:border-ai-600 outline-none shadow-card"
        />
        <button
          type="submit"
          disabled={loading || !inputPrompt.trim()}
          className="px-6 py-3 bg-ai-600 hover:bg-ai-700 text-white rounded-xl font-bold shadow-sm transition disabled:opacity-50 flex items-center gap-2"
        >
          <span>Send</span>
          <HiOutlinePaperAirplane className="w-4 h-4 rotate-90" />
        </button>
      </form>
    </div>
  );
};

export default AIChatbot;
