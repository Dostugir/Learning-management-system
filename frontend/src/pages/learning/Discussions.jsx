/**
 * ============================================================
 * SmartLearn LMS - Discussions Page
 * ============================================================
 * 
 * Course Discussion Forum and collaborative Q&A threads.
 * 
 * @page
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import API from '../../api/axios';
import AIWriterButton from '../../components/common/AIWriterButton';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Modal from '../../components/common/Modal';
import toast from 'react-hot-toast';
import {
  HiOutlinePlus,
  HiOutlineArrowLeft,
  HiOutlineChat,
} from 'react-icons/hi';

const Discussions = () => {
  const { courseId } = useParams();
  const { user } = useAuth();

  const [discussions, setDiscussions] = useState([]);
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);

  // Active thread view
  const [activeDiscussion, setActiveDiscussion] = useState(null);
  const [replies, setReplies] = useState([]);
  const [newReply, setNewReply] = useState('');

  // Create discussion modal
  const [modalOpen, setModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');

  const fetchDiscussions = async () => {
    try {
      setLoading(true);
      const cRes = await API.get(`/courses/${courseId}`);
      setCourse(cRes.data.course);

      const dRes = await API.get(`/discussions/course/${courseId}`);
      setDiscussions(dRes.data.discussions || []);
    } catch (err) {
      console.error('Failed to load discussions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDiscussions();
  }, [courseId]);

  const handleOpenThread = async (disc) => {
    try {
      const { data } = await API.get(`/discussions/${disc._id}`);
      setActiveDiscussion(data.discussion);
      setReplies(data.replies || []);
    } catch (err) {
      toast.error('Failed to load discussion thread.');
    }
  };

  const handleCreateDiscussion = async (e) => {
    e.preventDefault();
    if (!newTitle || !newContent) return;

    try {
      await API.post('/discussions', {
        courseId,
        title: newTitle,
        content: newContent,
      });

      toast.success('Discussion topic created!');
      setModalOpen(false);
      setNewTitle('');
      setNewContent('');
      fetchDiscussions();
    } catch (err) {
      toast.error('Failed to create discussion.');
    }
  };

  const handlePostReply = async (e) => {
    e.preventDefault();
    if (!newReply.trim() || !activeDiscussion) return;

    try {
      const { data } = await API.post(`/discussions/${activeDiscussion._id}/replies`, {
        content: newReply,
      });

      setReplies((prev) => [...prev, data.reply]);
      setNewReply('');
      toast.success('Reply posted.');
    } catch (err) {
      toast.error('Failed to post reply.');
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading discussions..." />;
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-gray-200 gap-4 mb-8">
        <div>
          <Link
            to={`/courses/${courseId}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-800 mb-2"
          >
            <HiOutlineArrowLeft className="w-4 h-4" />
            <span>Back to Course</span>
          </Link>
          <h1 className="text-2xl font-black text-gray-900">Course Discussions: {course?.title}</h1>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow transition"
        >
          <HiOutlinePlus className="w-4 h-4" />
          <span>New Discussion Thread</span>
        </button>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Thread List */}
        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase text-gray-500 tracking-wider">All Threads</h3>
          {discussions.length > 0 ? (
            discussions.map((d) => (
              <div
                key={d._id}
                onClick={() => handleOpenThread(d)}
                className={`p-4 rounded-2xl border cursor-pointer transition ${
                  activeDiscussion?._id === d._id
                    ? 'border-blue-600 bg-blue-50/60 shadow-sm'
                    : 'border-gray-100 bg-white hover:border-gray-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
                  <span>{d.user?.firstName} {d.user?.lastName}</span>
                  <span className="flex items-center gap-1">
                    <HiOutlineChat className="w-4 h-4" />
                    {d.replyCount || 0}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-gray-900 line-clamp-2">{d.title}</h4>
              </div>
            ))
          ) : (
            <div className="p-8 text-center bg-white rounded-2xl border border-gray-100 text-xs text-gray-500">
              No discussions yet. Start the first topic!
            </div>
          )}
        </div>

        {/* Right Column: Selected Thread and Replies */}
        <div className="lg:col-span-2">
          {activeDiscussion ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
              {/* Thread Header */}
              <div className="border-b border-gray-100 pb-4 mb-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
                    {activeDiscussion.user?.firstName?.[0]}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-gray-900">{activeDiscussion.title}</h3>
                    <p className="text-xs text-gray-400">
                      Posted by {activeDiscussion.user?.firstName} {activeDiscussion.user?.lastName} ({activeDiscussion.user?.role})
                    </p>
                  </div>
                </div>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{activeDiscussion.content}</p>
              </div>

              {/* Replies Stream */}
              <div className="space-y-4 mb-6">
                <h4 className="text-xs font-bold uppercase text-gray-500 tracking-wider">
                  Replies ({replies.length})
                </h4>
                {replies.map((r) => (
                  <div key={r._id} className="p-4 bg-gray-50 rounded-xl text-xs">
                    <div className="flex justify-between items-center text-gray-500 font-bold mb-1">
                      <span>{r.user?.firstName} {r.user?.lastName} ({r.user?.role})</span>
                      <span className="text-[10px] text-gray-400">{new Date(r.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="text-gray-800 text-sm whitespace-pre-wrap">{r.content}</p>
                  </div>
                ))}
              </div>

              {/* Reply Form */}
              <form onSubmit={handlePostReply} className="flex gap-2">
                <input
                  type="text"
                  value={newReply}
                  onChange={(e) => setNewReply(e.target.value)}
                  placeholder="Write a constructive reply..."
                  className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition"
                >
                  Reply
                </button>
              </form>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400 text-sm">
              Select a discussion thread from the left or start a new topic.
            </div>
          )}
        </div>
      </div>

      {/* New Thread Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Start New Discussion Topic"
      >
        <form onSubmit={handleCreateDiscussion} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Topic Title</label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Question on Lecture 2 State Management"
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block text-xs font-bold text-gray-700 uppercase">Details / Question</label>
              <AIWriterButton
                size="xs"
                value={newContent}
                onChange={setNewContent}
                fieldType="discussion_post"
                fieldLabel="Discussion Post"
                context={{ title: newTitle }}
              />
            </div>
            <textarea
              rows={4}
              required
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="Describe your inquiry or discussion point in detail..."
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-blue-600 text-white font-bold rounded-xl text-xs hover:bg-blue-700"
          >
            Publish Topic
          </button>
        </form>
      </Modal>
    </div>
  );
};

export default Discussions;
