/**
 * ============================================================
 * SmartLearn Academy - Admin AI Providers, API Keys & Agents Manager
 * ============================================================
 */

import React, { useState, useEffect } from 'react';
import API from '../api/axios';
import Modal from './Modal';
import LoadingSpinner from './LoadingSpinner';
import toast from 'react-hot-toast';
import {
  HiOutlineSparkles,
  HiOutlineKey,
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlinePencilAlt,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlineLightningBolt,
  HiOutlineEye,
  HiOutlineEyeOff,
  HiOutlineRefresh,
} from 'react-icons/hi';

const COMPATIBLE_PRESETS = [
  { label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', modelName: 'llama-3.3-70b-versatile' },
  { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', modelName: 'deepseek-chat' },
  { label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', modelName: 'openai/gpt-4o-mini' },
  { label: 'Ollama (Local)', baseUrl: 'http://localhost:11434/v1', modelName: 'qwen2.5:7b' },
];

const EMPTY_FORM = {
  name: '',
  providerType: 'gemini',
  modelName: 'gemini-2.0-flash',
  apiKey: '',
  baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
  temperature: 0.7,
  maxTokens: 2048,
  isActive: true,
  isEnabled: true,
};

const AdminAIManager = () => {
  const [catalog, setCatalog] = useState([]);
  const [providers, setProviders] = useState([]);
  const [capabilities, setCapabilities] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showKey, setShowKey] = useState(false);
  const [savingProvider, setSavingProvider] = useState(false);
  const [testingUnsaved, setTestingUnsaved] = useState(false);
  const [unsavedDiag, setUnsavedDiag] = useState(null);

  const [busyId, setBusyId] = useState(null);
  const [editingPromptKey, setEditingPromptKey] = useState(null);
  const [promptDraft, setPromptDraft] = useState('');

  const fetchOverview = async () => {
    try {
      setLoading(true);
      const { data } = await API.get('/admin/ai/overview');
      setCatalog(data.catalog || []);
      setProviders(data.providers || []);
      setCapabilities(data.capabilities || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load AI configuration.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, isActive: providers.length === 0 });
    setShowKey(false);
    setUnsavedDiag(null);
    setModalOpen(true);
  };

  const openEditModal = (prov) => {
    setEditingId(prov._id);
    setForm({
      name: prov.name,
      providerType: prov.providerType,
      modelName: prov.modelName,
      apiKey: '', // Blank leaves existing saved API key intact
      baseUrl: prov.baseUrl || '',
      temperature: prov.temperature ?? 0.7,
      maxTokens: prov.maxTokens || 2048,
      isActive: prov.isActive,
      isEnabled: prov.isEnabled,
    });
    setShowKey(false);
    setUnsavedDiag(null);
    setModalOpen(true);
  };

  const handleVendorChange = (nextType) => {
    const meta = catalog.find((c) => c.providerType === nextType);
    setForm((prev) => ({
      ...prev,
      providerType: nextType,
      baseUrl: meta?.defaultBaseUrl || '',
      modelName: meta?.suggestedModels?.[0] || prev.modelName,
    }));
    setUnsavedDiag(null);
  };

  const handleSaveProvider = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.modelName.trim()) {
      toast.error('Provider name and model name are required.');
      return;
    }

    try {
      setSavingProvider(true);
      if (editingId) {
        const { data } = await API.put(`/admin/ai/providers/${editingId}`, form);
        toast.success(data.message);
      } else {
        const { data } = await API.post('/admin/ai/providers', form);
        toast.success(data.message);
      }
      setModalOpen(false);
      await fetchOverview();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save AI provider.');
    } finally {
      setSavingProvider(false);
    }
  };

  const handleTestUnsaved = async () => {
    if (!form.modelName.trim()) {
      toast.error('Enter a model name first.');
      return;
    }
    try {
      setTestingUnsaved(true);
      setUnsavedDiag(null);
      if (editingId && !form.apiKey.trim()) {
        const { data } = await API.post(`/admin/ai/providers/${editingId}/test`);
        setUnsavedDiag(data);
        await fetchOverview();
      } else {
        const { data } = await API.post('/admin/ai/providers/test-unsaved', form);
        setUnsavedDiag(data);
      }
    } catch (err) {
      setUnsavedDiag({ connected: false, error: err.response?.data?.message || 'Test request failed.' });
    } finally {
      setTestingUnsaved(false);
    }
  };

  const handleActivateProvider = async (id) => {
    try {
      setBusyId(id);
      const { data } = await API.put(`/admin/ai/providers/${id}/activate`);
      toast.success(data.message);
      await fetchOverview();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to activate provider.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTestProvider = async (id) => {
    try {
      setBusyId(id);
      const { data } = await API.post(`/admin/ai/providers/${id}/test`);
      if (data.connected) {
        toast.success(`Connected in ${data.latencyMs}ms!`);
      } else {
        toast.error(data.error || 'Connection failed.');
      }
      await fetchOverview();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Connection check failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteProvider = async (id, name) => {
    if (!window.confirm(`Delete AI configuration "${name}"?`)) return;
    try {
      setBusyId(id);
      const { data } = await API.delete(`/admin/ai/providers/${id}`);
      toast.success(data.message);
      await fetchOverview();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete provider.');
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateCapability = async (capKey, patch) => {
    try {
      setBusyId(capKey);
      const { data } = await API.put(
        `/admin/ai/capabilities/${encodeURIComponent(capKey)}`,
        patch
      );
      toast.success(data.message || 'Capability updated.');
      setCapabilities((prev) =>
        prev.map((c) => (c.capabilityKey === capKey ? data.capability : c))
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update capability.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <LoadingSpinner text="Loading AI models, API keys, skills & agents..." />;

  const currentCatalogMeta = catalog.find((c) => c.providerType === form.providerType);
  const agentsList = capabilities.filter((c) => c.kind === 'agent');
  const skillsList = capabilities.filter((c) => c.kind === 'skill');

  return (
    <div className="space-y-8">
      {/* Section 1: AI Models & API Keys */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-4 border-b border-surface-border">
          <div>
            <h2 className="text-lg font-bold text-dark-900 flex items-center gap-2">
              <HiOutlineKey className="w-5 h-5 text-primary-700" />
              <span>AI Model Providers &amp; API Key Manager ({providers.length})</span>
            </h2>
            <p className="text-xs text-dark-500 mt-0.5">
              Add any AI model API key (Google Gemini, OpenAI, Anthropic Claude, Groq, DeepSeek, OpenRouter, or Ollama) and switch the active engine live.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={fetchOverview} className="btn-outline text-xs py-2">
              <HiOutlineRefresh className="w-4 h-4" />
              <span>Refresh</span>
            </button>
            <button type="button" onClick={openCreateModal} className="btn-primary text-xs py-2">
              <HiOutlinePlus className="w-4 h-4" />
              <span>Add AI Model / Key</span>
            </button>
          </div>
        </div>

        {providers.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {providers.map((p) => (
              <div
                key={p._id}
                className={`rounded-xl border p-4 space-y-3 transition ${
                  p.isActive
                    ? 'border-emerald-300 bg-emerald-50/30 shadow-sm'
                    : 'border-surface-border bg-white'
                }`}
              >
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-dark-900">{p.name}</h3>
                      {p.isActive && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold uppercase">
                          Active Default
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded bg-primary-50 text-primary-700 text-[10px] font-bold uppercase">
                        {p.providerType}
                      </span>
                    </div>
                    <p className="text-xs font-mono font-semibold text-dark-700 mt-1">
                      Model: {p.modelName}
                    </p>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      p.lastTestStatus === 'connected'
                        ? 'bg-emerald-100 text-emerald-800'
                        : p.lastTestStatus === 'failed'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {p.lastTestStatus}
                  </span>
                </div>

                <div className="text-xs text-dark-600 space-y-1 bg-surface-canvas rounded-lg p-2.5 border border-surface-border">
                  <div className="flex justify-between gap-2">
                    <span className="text-dark-400">API Key:</span>
                    <span className="font-mono font-bold text-dark-800">
                      {p.hasApiKey ? p.maskedApiKey : 'Not set (Local / Unconfigured)'}
                    </span>
                  </div>
                  {p.baseUrl && (
                    <div className="flex justify-between gap-2">
                      <span className="text-dark-400">Endpoint:</span>
                      <span className="font-mono truncate max-w-[230px]" title={p.baseUrl}>
                        {p.baseUrl}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span className="text-dark-400">Params:</span>
                    <span className="font-mono">
                      temp {p.temperature} • maxTokens {p.maxTokens}
                    </span>
                  </div>
                </div>

                {p.lastTestMessage && (
                  <p
                    className={`text-[11px] truncate ${
                      p.lastTestStatus === 'connected' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                    title={p.lastTestMessage}
                  >
                    {p.lastTestMessage}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {!p.isActive && (
                    <button
                      type="button"
                      disabled={busyId === p._id}
                      onClick={() => handleActivateProvider(p._id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition disabled:opacity-50"
                    >
                      Set Active
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === p._id}
                    onClick={() => handleTestProvider(p._id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary-50 hover:bg-primary-100 text-primary-700 border border-primary-200 text-xs font-bold transition disabled:opacity-50"
                  >
                    <HiOutlineLightningBolt className="w-3.5 h-3.5" />
                    <span>{busyId === p._id ? 'Testing...' : 'Test Key'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(p)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-surface-border text-dark-700 hover:bg-surface-canvas text-xs font-semibold"
                  >
                    <HiOutlinePencilAlt className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === p._id}
                    onClick={() => handleDeleteProvider(p._id, p.name)}
                    className="ml-auto p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition"
                    title="Delete AI Model"
                  >
                    <HiOutlineTrash className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center border border-dashed border-surface-border rounded-xl text-xs text-dark-500 space-y-3">
            <p>
              No AI model API keys stored in MySQL yet. SmartLearn falls back safely to heuristics until an Admin adds and activates an AI provider key.
            </p>
            <button type="button" onClick={openCreateModal} className="btn-primary text-xs">
              + Add Your First AI Model &amp; Key
            </button>
          </div>
        )}
      </div>

      {/* Section 2: Agents & Skills Governance */}
      {[
        { title: 'Orchestrated AI Agents', items: agentsList, badge: 'agents/' },
        { title: 'Atomic AI Skills', items: skillsList, badge: 'skills/' },
      ].map((group) => (
        <div
          key={group.title}
          className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-surface-border flex justify-between items-center">
            <div>
              <h2 className="text-base font-bold text-dark-900 flex items-center gap-2">
                <HiOutlineSparkles className="w-5 h-5 text-ai-600" />
                <span>{group.title} ({group.items.length})</span>
              </h2>
              <p className="text-xs text-dark-500">
                Toggle capabilities ON/OFF dynamically, override which AI model runs each unit, or customize system instructions.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded bg-surface-canvas font-mono text-[11px] font-bold text-dark-600">
              backend/ai/{group.badge}
            </span>
          </div>

          <div className="divide-y divide-surface-border">
            {group.items.map((cap) => (
              <div key={cap.capabilityKey} className="p-5 space-y-3">
                <div className="flex flex-col lg:flex-row justify-between gap-4 items-start lg:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-dark-900">{cap.name}</span>
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-surface-canvas text-dark-500">
                        {cap.capabilityKey}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          cap.isEnabled
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {cap.isEnabled ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <p className="text-xs text-dark-500">{cap.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <select
                      value={cap.preferredProviderId || ''}
                      disabled={busyId === cap.capabilityKey}
                      onChange={(e) =>
                        handleUpdateCapability(cap.capabilityKey, {
                          preferredProviderId: e.target.value || null,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg border border-surface-border text-xs font-semibold bg-white outline-none"
                      title="Assign AI Model Provider"
                    >
                      <option value="">Use Active Global Default Model</option>
                      {providers.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name} ({p.modelName})
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        if (editingPromptKey === cap.capabilityKey) {
                          setEditingPromptKey(null);
                        } else {
                          setEditingPromptKey(cap.capabilityKey);
                          setPromptDraft(cap.systemPromptOverride || '');
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg border border-surface-border text-xs font-semibold text-dark-700 hover:bg-surface-canvas"
                    >
                      {cap.systemPromptOverride ? 'Edit Prompt Override' : 'Custom Prompt'}
                    </button>

                    <button
                      type="button"
                      disabled={busyId === cap.capabilityKey}
                      onClick={() =>
                        handleUpdateCapability(cap.capabilityKey, { isEnabled: !cap.isEnabled })
                      }
                      className={`relative inline-flex h-7 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                        cap.isEnabled ? 'bg-emerald-600' : 'bg-gray-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition ${
                          cap.isEnabled ? 'translate-x-7' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {editingPromptKey === cap.capabilityKey && (
                  <div className="bg-surface-canvas rounded-xl p-3.5 border border-surface-border space-y-2">
                    <label className="block text-[11px] font-bold uppercase text-dark-600">
                      Custom System Instruction Override for {cap.name}
                    </label>
                    <textarea
                      rows={2}
                      value={promptDraft}
                      onChange={(e) => setPromptDraft(e.target.value)}
                      placeholder="Leave empty to use built-in academic prompt..."
                      className="w-full px-3 py-2 border border-surface-border rounded-lg text-xs bg-white outline-none focus:border-primary-600"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingPromptKey(null)}
                        className="px-3 py-1.5 rounded-lg border border-surface-border text-xs font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={busyId === cap.capabilityKey}
                        onClick={async () => {
                          await handleUpdateCapability(cap.capabilityKey, {
                            systemPromptOverride: promptDraft,
                          });
                          setEditingPromptKey(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-primary-700 text-white text-xs font-bold"
                      >
                        Save Instruction
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Add / Edit AI Provider Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit AI Model & API Key' : 'Add Any AI Model & API Key'}
      >
        <form onSubmit={handleSaveProvider} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-dark-700 uppercase mb-1">
              AI Vendor / Protocol
            </label>
            <select
              value={form.providerType}
              onChange={(e) => handleVendorChange(e.target.value)}
              className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm bg-white outline-none focus:border-primary-600"
            >
              {catalog.map((c) => (
                <option key={c.providerType} value={c.providerType}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {form.providerType === 'openai_compatible' && (
            <div className="flex flex-wrap gap-1.5">
              {COMPATIBLE_PRESETS.map((pre) => (
                <button
                  key={pre.label}
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      name: prev.name || `${pre.label} AI`,
                      baseUrl: pre.baseUrl,
                      modelName: pre.modelName,
                    }))
                  }
                  className="px-2.5 py-1 rounded-full bg-primary-50 hover:bg-primary-100 text-primary-700 text-[11px] font-bold border border-primary-200"
                >
                  Preset: {pre.label}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1">
                Display Name
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Production Gemini Flash"
                className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none focus:border-primary-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1">
                Model ID / Name
              </label>
              <input
                type="text"
                required
                value={form.modelName}
                onChange={(e) => setForm({ ...form, modelName: e.target.value })}
                placeholder="e.g. gemini-2.0-flash or gpt-4o"
                className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm font-mono outline-none focus:border-primary-600"
              />
            </div>
          </div>

          {currentCatalogMeta?.suggestedModels?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-[11px] text-dark-500 font-semibold">Suggested:</span>
              {currentCatalogMeta.suggestedModels.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setForm({ ...form, modelName: m })}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono border ${
                    form.modelName === m
                      ? 'bg-primary-700 text-white border-primary-700'
                      : 'bg-surface-canvas text-dark-700 border-surface-border hover:bg-gray-100'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-dark-700 uppercase mb-1">
              API Key {editingId && <span className="normal-case font-normal text-dark-400">(leave blank to keep existing key)</span>}
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={form.apiKey}
                onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                placeholder={editingId ? 'Enter new API key or leave blank...' : 'Paste secret API key...'}
                className="w-full px-3 py-2 pr-10 border border-surface-border rounded-lg text-sm font-mono outline-none focus:border-primary-600"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="absolute right-2.5 top-2.5 text-dark-400 hover:text-dark-700"
              >
                {showKey ? <HiOutlineEyeOff className="w-4 h-4" /> : <HiOutlineEye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-dark-700 uppercase mb-1">
              Base API URL
            </label>
            <input
              type="text"
              value={form.baseUrl}
              onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
              placeholder="https://..."
              className="w-full px-3 py-2 border border-surface-border rounded-lg text-xs font-mono outline-none focus:border-primary-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1">
                Temperature
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="2"
                value={form.temperature}
                onChange={(e) => setForm({ ...form, temperature: e.target.value })}
                className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm font-mono outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1">
                Max Output Tokens
              </label>
              <input
                type="number"
                min="64"
                max="32768"
                value={form.maxTokens}
                onChange={(e) => setForm({ ...form, maxTokens: e.target.value })}
                className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm font-mono outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-dark-800 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="rounded border-surface-border text-primary-600"
            />
            <span>Set as Active Global AI Model immediately</span>
          </label>

          {unsavedDiag && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                unsavedDiag.connected
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {unsavedDiag.connected ? (
                <HiOutlineCheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <HiOutlineXCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-bold">
                  {unsavedDiag.connected
                    ? `Connection succeeded in ${unsavedDiag.latencyMs}ms!`
                    : 'Connection failed'}
                </p>
                <p className="mt-0.5 break-all">
                  {unsavedDiag.connected ? `Reply: "${unsavedDiag.replySample}"` : unsavedDiag.error}
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t border-surface-border">
            <button
              type="button"
              disabled={testingUnsaved}
              onClick={handleTestUnsaved}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-50 hover:bg-primary-100 text-primary-700 border border-primary-200 text-xs font-bold disabled:opacity-50"
            >
              <HiOutlineLightningBolt className="w-4 h-4" />
              <span>{testingUnsaved ? 'Testing...' : 'Test Connection'}</span>
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn-outline text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProvider}
                className="btn-primary text-xs"
              >
                {savingProvider ? 'Saving...' : editingId ? 'Save Changes' : 'Save AI Model'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AdminAIManager;
