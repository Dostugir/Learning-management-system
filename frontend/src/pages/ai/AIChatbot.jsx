/**
 * ============================================================
 * SmartLearn LMS - AI Chatbot Page
 * ============================================================
 * 
 * Context-aware AI Teaching Assistant powered by Google Gemini.
 * Students select an enrolled course to ground the conversation
 * in that course's syllabus and lesson materials.
 * 
 * @page
 */

import React, { useState, useEffect, useRef } from 'react';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import {
  HiOutlineSparkles,
  HiOutlinePaperAirplane,
  HiOutlineBookOpen,
  HiOutlineLightBulb,
} from 'react-icons/hi';
import toast from 'react-hot-toast';

const AIChatbot = () => {
  const { user } = useAuth();

  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [aiStatus, setAiStatus] = useState(null);
  const [useTutorAgent, setUseTutorAgent] = useState(true);
  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: `Hello ${user?.firstName || 'there'}! 👋 I am your SmartLearn AI Course Tutor. Select one of your courses above and ask me anything about the topics, lessons, or concepts!`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputPrompt, setInputPrompt] = useState('');
  const [loading, setLoading] = useState(false);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    const fetchCoursesAndAI = async () => {
      try {
        const [crsRes, capRes] = await Promise.all([
          API.get('/courses'),
          API.get('/ai/capabilities').catch(() => ({ data: null })),
        ]);
        setCourses(crsRes.data.courses || []);
        if (crsRes.data.courses?.length > 0) {
          setSelectedCourseId(crsRes.data.courses[0]._id);
        }
        if (capRes.data) {
          setAiStatus(capRes.data);
        }
      } catch (err) {
        console.error('Failed to load courses for AI chat:', err);
      }
    };

    fetchCoursesAndAI();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSendMessage = async (customText = null) => {
    const textToSend = customText || inputPrompt;
    if (!textToSend.trim() || loading) return;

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
              courseId: selectedCourseId,
              message: textToSend,
              includeStudyTips: false,
            },
          }
        : {
            courseId: selectedCourseId,
            message: textToSend,
          };

      const { data } = await API.post(endpoint, payload);

      const aiReply = {
        sender: 'ai',
        text: data.reply,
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
          text: errMsg,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = [
    'Explain the core concept in simple terms',
    'Generate 3 practice review questions with answers',
    'Summarize the most important takeaways from this course',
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
            <p className="text-xs text-dark-500">Context-grounded academic explanations &amp; Q&amp;A</p>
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
            title="Switch between Tutor Agent and RAG Skill"
          >
            {useTutorAgent ? 'Agent: Tutor' : 'Skill: Chat'}
          </button>
          <HiOutlineBookOpen className="w-5 h-5 text-primary-600" />
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="w-full sm:w-64 px-3 py-2 border border-surface-border rounded-lg text-xs font-semibold focus:border-primary-600 outline-none bg-surface-canvas"
          >
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.title}
              </option>
            ))}
          </select>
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
                  ? 'bg-primary-900 text-white rounded-br-none shadow-sm'
                  : 'bg-surface-canvas border border-surface-border text-dark-900 rounded-bl-none whitespace-pre-wrap'
              }`}
            >
              {m.text}
            </div>
            <span className="text-[10px] text-dark-400 mt-1 px-1">{m.time}</span>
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
