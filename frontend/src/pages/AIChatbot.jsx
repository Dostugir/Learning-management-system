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
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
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
    const fetchCourses = async () => {
      try {
        const { data } = await API.get('/courses');
        setCourses(data.courses || []);
        if (data.courses?.length > 0) {
          setSelectedCourseId(data.courses[0]._id);
        }
      } catch (err) {
        console.error('Failed to load courses for AI chat:', err);
      }
    };

    fetchCourses();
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
      const { data } = await API.post('/ai/chat', {
        courseId: selectedCourseId,
        message: textToSend,
      });

      const aiReply = {
        sender: 'ai',
        text: data.reply,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiReply]);
    } catch (err) {
      toast.error('Failed to get answer from AI tutor.');
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: 'I encountered an issue connecting to the learning model. Please verify your connection or try again shortly.',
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
      <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md">
            <HiOutlineSparkles className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">SmartLearn AI Course Tutor</h1>
            <p className="text-xs text-gray-500">Context-aware academic explanations & Q&A</p>
          </div>
        </div>

        {/* Selected Course Context */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <HiOutlineBookOpen className="w-5 h-5 text-gray-400" />
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="w-full sm:w-64 px-3 py-2 border border-gray-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none bg-white"
          >
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Messages Stream Box */}
      <div className="flex-1 bg-white rounded-2xl border border-gray-100 shadow-sm p-6 overflow-y-auto space-y-4 mb-4">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-2xl px-5 py-3.5 rounded-2xl text-sm leading-relaxed ${
                m.sender === 'user'
                  ? 'bg-blue-600 text-white rounded-br-none shadow-sm'
                  : 'bg-gray-50 border border-gray-100 text-gray-800 rounded-bl-none shadow-sm whitespace-pre-wrap'
              }`}
            >
              {m.text}
            </div>
            <span className="text-[10px] text-gray-400 mt-1 px-1">{m.time}</span>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-amber-600 font-semibold bg-amber-50 px-4 py-2.5 rounded-2xl w-fit animate-pulse border border-amber-200">
            <HiOutlineSparkles className="w-4 h-4 animate-spin" />
            <span>AI Tutor is thinking and reviewing course notes...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts Bar */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-2">
        {quickPrompts.map((qp, i) => (
          <button
            key={i}
            onClick={() => handleSendMessage(qp)}
            className="flex-shrink-0 text-xs px-3 py-1.5 bg-gray-100 hover:bg-blue-50 hover:text-blue-600 text-gray-600 rounded-lg transition font-medium flex items-center gap-1.5"
          >
            <HiOutlineLightBulb className="w-3.5 h-3.5 text-amber-500" />
            <span>{qp}</span>
          </button>
        ))}
      </div>

      {/* Input Form */}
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
          className="flex-1 px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none shadow-sm"
        />
        <button
          type="submit"
          disabled={loading || !inputPrompt.trim()}
          className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md transition disabled:opacity-50 flex items-center gap-2"
        >
          <span>Send</span>
          <HiOutlinePaperAirplane className="w-4 h-4 rotate-90" />
        </button>
      </form>
    </div>
  );
};

export default AIChatbot;
