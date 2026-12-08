/**
 * ============================================================
 * SmartLearn Academy - Shared Add / Edit Lesson & Media Modal
 * ============================================================
 *
 * Used by both EditCourse (Studio) and LearningPage (Classroom in-place edit)
 * so Lecturers and Admins can upload/replace raw videos in `backend/media/`,
 * attach line-synced transcripts (.srt/.vtt/.txt), and edit Lesson Info & Notes.
 */

import React, { useState, useEffect } from 'react';
import API from '../api/axios';
import Modal from './Modal';
import {
  parseTranscriptClient,
  resolveMediaUrl,
  isYouTubeUrl,
} from '../utils/mediaTranscript';
import toast from 'react-hot-toast';
import { HiOutlineUpload, HiOutlineFilm } from 'react-icons/hi';

const EMPTY_FORM = {
  title: '',
  contentType: 'text',
  content: '',
  lessonInfo: '',
  transcriptText: '',
  contentUrl: '',
  duration: 15,
  durationSeconds: 0,
  isFreePreview: false,
};

const probeVideoDuration = (file) =>
  new Promise((resolve) => {
    try {
      const tempUrl = URL.createObjectURL(file);
      const vid = document.createElement('video');
      vid.preload = 'metadata';
      vid.onloadedmetadata = () => {
        const sec = Number.isFinite(vid.duration) ? Math.round(vid.duration) : 0;
        URL.revokeObjectURL(tempUrl);
        resolve(sec);
      };
      vid.onerror = () => {
        URL.revokeObjectURL(tempUrl);
        resolve(0);
      };
      vid.src = tempUrl;
    } catch {
      resolve(0);
    }
  });

const LessonEditorModal = ({
  isOpen,
  onClose,
  courseId,
  moduleId,
  lesson = null,
  onSaved,
}) => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [saving, setSaving] = useState(false);

  const isEditing = Boolean(lesson?._id);

  useEffect(() => {
    if (!isOpen) return;
    if (lesson) {
      setForm({
        title: lesson.title || '',
        contentType: lesson.contentType || 'text',
        content: lesson.content || '',
        lessonInfo: lesson.lessonInfo || '',
        transcriptText: lesson.transcriptText || '',
        contentUrl: lesson.contentUrl || lesson.videoUrl || '',
        duration: lesson.duration || 15,
        durationSeconds: (lesson.duration || 0) * 60,
        isFreePreview: Boolean(lesson.isFreePreview),
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setUploadProgress(0);
    setUploadedFileName('');
  }, [isOpen, lesson]);

  const handleRawVideoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const detectedSec = await probeVideoDuration(file);
    const body = new FormData();
    body.append('video', file);

    try {
      setUploadingVideo(true);
      setUploadProgress(5);
      const query = courseId ? `?courseId=${courseId}` : '';
      const { data } = await API.post(`/courses/media/upload-video${query}`, body, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setUploadProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
          }
        },
      });
      setForm((prev) => ({
        ...prev,
        contentType: 'video',
        contentUrl: data.videoUrl,
        durationSeconds: detectedSec || prev.durationSeconds,
        duration: detectedSec > 0 ? Math.max(1, Math.round(detectedSec / 60)) : prev.duration,
      }));
      setUploadedFileName(file.name);
      toast.success(data.message || 'Raw video uploaded to media folder!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Raw video upload failed.');
      setUploadProgress(0);
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleTranscriptFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const cues = parseTranscriptClient(
        text,
        form.durationSeconds || Number(form.duration || 10) * 60
      );
      setForm((prev) => ({ ...prev, transcriptText: text }));
      toast.success(`Loaded "${file.name}" (${cues.length} transcript lines detected).`);
    } catch {
      toast.error('Could not read transcript file.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || uploadingVideo) return;

    try {
      setSaving(true);
      let savedLesson = null;
      if (isEditing) {
        const { data } = await API.put(`/courses/lessons/${lesson._id}`, form);
        savedLesson = data.lesson;
        toast.success('Lesson updated!');
      } else {
        const { data } = await API.post(`/courses/modules/${moduleId}/lessons`, form);
        savedLesson = data.lesson;
        toast.success('Lesson created!');
      }
      onClose();
      onSaved?.(savedLesson);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save lesson.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Lesson, Raw Video & Transcript' : 'Add Lesson to Module'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
            Lesson Title
          </label>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. 01. Getting Started"
            className="w-full px-3 py-2 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
              Content Type
            </label>
            <select
              value={form.contentType}
              onChange={(e) => setForm({ ...form, contentType: e.target.value })}
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none bg-white"
            >
              <option value="text">Text / Notes</option>
              <option value="video">Video Lecture</option>
              <option value="pdf">PDF Document</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
              Estimated Mins
            </label>
            <input
              type="number"
              value={form.duration}
              onChange={(e) => setForm({ ...form, duration: e.target.value })}
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
            />
          </div>
        </div>

        {form.contentType === 'video' && (
          <div className="space-y-3 p-3.5 rounded-xl bg-gray-50 border border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-gray-700 uppercase flex items-center gap-1.5">
                <HiOutlineFilm className="w-4 h-4 text-primary-600" />
                <span>Upload Raw Video (Saved in Media Folder)</span>
              </label>

              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold cursor-pointer transition">
                <HiOutlineUpload className="w-3.5 h-3.5" />
                <span>{uploadingVideo ? `Uploading ${uploadProgress}%...` : 'Choose Raw Video'}</span>
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/x-matroska,video/x-msvideo,video/*"
                  onChange={handleRawVideoUpload}
                  disabled={uploadingVideo}
                  className="hidden"
                />
              </label>
            </div>

            {uploadingVideo && (
              <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-primary-600 h-2 transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}

            {uploadedFileName && (
              <p className="text-[11px] font-semibold text-emerald-700">
                Saved to media folder: {uploadedFileName} → <span className="font-mono">{form.contentUrl}</span>
              </p>
            )}

            <div>
              <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                Video URL (Auto-filled on upload, or paste YouTube / MP4 link)
              </label>
              <input
                type="text"
                value={form.contentUrl}
                onChange={(e) => setForm({ ...form, contentUrl: e.target.value })}
                placeholder="/media/video-...mp4 or https://www.youtube.com/watch?v=..."
                className="w-full px-3 py-2 border bg-white rounded-xl text-xs font-mono outline-none"
              />
            </div>

            {form.contentUrl && !isYouTubeUrl(form.contentUrl) && (
              <video
                src={resolveMediaUrl(form.contentUrl)}
                controls
                className="w-full max-h-40 rounded-lg bg-black border border-gray-200"
              />
            )}

            {/* Transcript Input + File Import */}
            <div className="pt-2 border-t border-gray-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-gray-700 uppercase">
                  Video Transcript (Line-by-Line Sync)
                </label>
                <div className="flex items-center gap-1.5">
                  <label className="px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold cursor-pointer">
                    Upload .SRT / .VTT / .TXT
                    <input
                      type="file"
                      accept=".srt,.vtt,.txt"
                      onChange={handleTranscriptFileUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        transcriptText:
                          '00:00 Welcome to this lecture unit.\n00:06 Here we review the core concepts step by step.\n00:12 Notice how clicking any transcript line seeks directly to that moment.',
                      }))
                    }
                    className="px-2.5 py-1 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 text-[11px] font-semibold"
                  >
                    Sample Format
                  </button>
                </div>
              </div>
              <textarea
                rows={4}
                value={form.transcriptText}
                onChange={(e) => setForm({ ...form, transcriptText: e.target.value })}
                placeholder={'Paste .SRT/.VTT subtitles, [mm:ss] lines, or plain lines:\n00:00 Welcome to Getting Started\n00:08 First we configure the environment...'}
                className="w-full px-3 py-2 border bg-white rounded-xl text-xs font-mono outline-none focus:ring-2 focus:ring-blue-500"
              />
              {form.transcriptText?.trim() && (
                <p className="text-[11px] font-semibold text-blue-700">
                  {
                    parseTranscriptClient(
                      form.transcriptText,
                      form.durationSeconds || Number(form.duration || 10) * 60
                    ).length
                  }{' '}
                  synchronized transcript lines ready for playback
                </p>
              )}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
            Lesson Info / Unit Summary
          </label>
          <textarea
            rows={2}
            value={form.lessonInfo}
            onChange={(e) => setForm({ ...form, lessonInfo: e.target.value })}
            placeholder="Brief info, key objectives, prerequisites, or instructor notes for this video/lesson..."
            className="w-full px-3 py-2 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
            Lesson Content / Lecture Notes
          </label>
          <textarea
            rows={4}
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            placeholder="Write lecture notes here. The AI Quiz generator uses this text!"
            className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={form.isFreePreview}
            onChange={(e) => setForm({ ...form, isFreePreview: e.target.checked })}
            className="rounded border-gray-300 text-primary-600"
          />
          <span>Make this unit available as a Free Syllabus Preview</span>
        </label>

        <button
          type="submit"
          disabled={uploadingVideo || saving}
          className="w-full py-2.5 bg-primary-600 text-white font-bold rounded-xl text-xs hover:bg-primary-800 disabled:opacity-50"
        >
          {uploadingVideo
            ? 'Uploading Video...'
            : saving
            ? 'Saving Lesson...'
            : isEditing
            ? 'Update Lesson'
            : 'Save Lesson'}
        </button>
      </form>
    </Modal>
  );
};

export default LessonEditorModal;
