/**
 * ============================================================
 * SmartLearn AI System - Admin Management Controller
 * ============================================================
 *
 * Full Admin control over ANY AI provider/model API keys,
 * active default model switching, live connectivity testing,
 * and dynamic Skill / Agent configuration.
 */

const AIProvider = require('../models/AIProvider');
const AICapability = require('../models/AICapability');
const {
  PROVIDER_CATALOG,
  isMaskedApiKey,
  safeNumber,
  sanitizeProviderForClient,
} = require('../providers/baseProvider');
const {
  ensureInitialProviders,
  testProviderConnection,
} = require('../providers/providerRouter');
const { getAllCapabilities } = require('../capabilityManager');

const VALID_PROVIDER_TYPES = new Set(['gemini', 'openai', 'anthropic', 'openai_compatible']);

/**
 * Get complete AI Admin overview: vendor catalog, saved providers (masked keys), skills & agents
 * @route GET /api/admin/ai/overview
 * @access Private (Admin)
 */
const getAIAdminOverview = async (req, res) => {
  try {
    await ensureInitialProviders();
    const [providers, capabilities] = await Promise.all([
      AIProvider.find().sort({ isActive: -1, createdAt: -1 }),
      getAllCapabilities(),
    ]);

    res.status(200).json({
      success: true,
      catalog: PROVIDER_CATALOG,
      providers: providers.map(sanitizeProviderForClient),
      capabilities,
    });
  } catch (error) {
    console.error('Error in getAIAdminOverview:', error);
    res.status(500).json({ success: false, message: 'Failed to load AI configuration overview.' });
  }
};

/**
 * Create a new AI model & API key configuration
 * @route POST /api/admin/ai/providers
 * @access Private (Admin)
 */
const createAIProvider = async (req, res) => {
  try {
    const {
      name,
      providerType = 'gemini',
      modelName,
      apiKey = '',
      baseUrl = '',
      temperature = 0.7,
      maxTokens = 2048,
      extraHeaders = {},
      isActive = false,
      isEnabled = true,
    } = req.body;

    if (!name || !modelName) {
      return res.status(400).json({
        success: false,
        message: 'Provider display name and model name are required.',
      });
    }

    if (!VALID_PROVIDER_TYPES.has(providerType)) {
      return res.status(400).json({
        success: false,
        message: 'Unsupported providerType. Choose gemini, openai, anthropic, or openai_compatible.',
      });
    }

    const existingCount = await AIProvider.countDocuments();
    const shouldActivate = (Boolean(isActive) || existingCount === 0) && Boolean(isEnabled);

    if (shouldActivate) {
      await AIProvider.updateMany({}, { isActive: false });
    }

    const created = await AIProvider.create({
      name: String(name).trim(),
      providerType,
      modelName: String(modelName).trim(),
      apiKey: isMaskedApiKey(apiKey) ? '' : String(apiKey).trim(),
      baseUrl: String(baseUrl || '').trim(),
      temperature: safeNumber(temperature, 0.7, 0, 2),
      maxTokens: Math.round(safeNumber(maxTokens, 2048, 64, 32768)),
      extraHeaders: extraHeaders && typeof extraHeaders === 'object' ? extraHeaders : {},
      isActive: shouldActivate,
      isEnabled: Boolean(isEnabled),
      lastTestStatus: 'untested',
      createdBy: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: `AI provider "${created.name}" (${created.modelName}) saved.`,
      provider: sanitizeProviderForClient(created),
    });
  } catch (error) {
    console.error('Error in createAIProvider:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to save AI provider configuration.',
    });
  }
};

/**
 * Update an existing AI provider/model/API key (preserves stored key when masked or blank)
 * @route PUT /api/admin/ai/providers/:id
 * @access Private (Admin)
 */
const updateAIProvider = async (req, res) => {
  try {
    const provider = await AIProvider.findById(req.params.id);
    if (!provider) {
      return res.status(404).json({ success: false, message: 'AI provider not found.' });
    }

    const {
      name,
      providerType,
      modelName,
      apiKey,
      baseUrl,
      temperature,
      maxTokens,
      extraHeaders,
      isActive,
      isEnabled,
    } = req.body;

    let connectionConfigChanged = false;
    if (providerType !== undefined) {
      if (!VALID_PROVIDER_TYPES.has(providerType)) {
        return res.status(400).json({ success: false, message: 'Invalid providerType.' });
      }
      if (provider.providerType !== providerType) connectionConfigChanged = true;
      provider.providerType = providerType;
    }
    if (name !== undefined && String(name).trim()) provider.name = String(name).trim();
    if (modelName !== undefined && String(modelName).trim()) {
      const nextModel = String(modelName).trim();
      if (provider.modelName !== nextModel) connectionConfigChanged = true;
      provider.modelName = nextModel;
    }
    if (baseUrl !== undefined) {
      const nextBaseUrl = String(baseUrl || '').trim();
      if ((provider.baseUrl || '') !== nextBaseUrl) connectionConfigChanged = true;
      provider.baseUrl = nextBaseUrl;
    }
    if (connectionConfigChanged) {
      provider.lastTestStatus = 'untested';
      provider.lastTestMessage = '';
    }
    if (temperature !== undefined) {
      provider.temperature = safeNumber(temperature, provider.temperature ?? 0.7, 0, 2);
    }
    if (maxTokens !== undefined) {
      provider.maxTokens = Math.round(safeNumber(maxTokens, provider.maxTokens || 2048, 64, 32768));
    }
    if (extraHeaders !== undefined && typeof extraHeaders === 'object') {
      provider.extraHeaders = extraHeaders;
    }

    // Only replace API key when Admin enters a brand new non-masked secret
    if (apiKey !== undefined && !isMaskedApiKey(apiKey)) {
      provider.apiKey = String(apiKey).trim();
      provider.lastTestStatus = 'untested';
      provider.lastTestMessage = '';
    }

    if (isEnabled !== undefined) {
      provider.isEnabled = Boolean(isEnabled);
      if (!provider.isEnabled) provider.isActive = false;
    }

    if (isActive === true) {
      provider.isEnabled = true;
      provider.isActive = true;
      await AIProvider.updateMany({ _id: { $ne: provider._id } }, { isActive: false });
    }

    await provider.save();

    res.status(200).json({
      success: true,
      message: `Updated AI provider "${provider.name}".`,
      provider: sanitizeProviderForClient(provider),
    });
  } catch (error) {
    console.error('Error in updateAIProvider:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update AI provider.',
    });
  }
};

/**
 * Switch the active global AI model & provider immediately
 * @route PUT /api/admin/ai/providers/:id/activate
 * @access Private (Admin)
 */
const activateAIProvider = async (req, res) => {
  try {
    const provider = await AIProvider.findById(req.params.id);
    if (!provider) {
      return res.status(404).json({ success: false, message: 'AI provider not found.' });
    }

    await AIProvider.updateMany({}, { isActive: false });
    provider.isEnabled = true;
    provider.isActive = true;
    await provider.save();

    res.status(200).json({
      success: true,
      message: `Active platform AI switched to "${provider.name}" (${provider.modelName}).`,
      provider: sanitizeProviderForClient(provider),
    });
  } catch (error) {
    console.error('Error in activateAIProvider:', error);
    res.status(500).json({ success: false, message: 'Failed to activate AI provider.' });
  }
};

/**
 * Test live API connectivity for a stored AI provider
 * @route POST /api/admin/ai/providers/:id/test
 * @access Private (Admin)
 */
const testAIProvider = async (req, res) => {
  try {
    const provider = await AIProvider.findById(req.params.id);
    if (!provider) {
      return res.status(404).json({ success: false, message: 'AI provider not found.' });
    }

    const diagnostics = await testProviderConnection(provider);
    res.status(200).json({
      success: true,
      ...diagnostics,
    });
  } catch (error) {
    console.error('Error in testAIProvider:', error);
    res.status(500).json({ success: false, message: 'Failed to run connection check.' });
  }
};

/**
 * Test unsaved AI provider form inputs directly from Admin modal before saving
 * @route POST /api/admin/ai/providers/test-unsaved
 * @access Private (Admin)
 */
const testUnsavedAIProvider = async (req, res) => {
  try {
    const {
      providerId,
      providerType = 'gemini',
      modelName,
      apiKey = '',
      baseUrl = '',
      temperature = 0.7,
      maxTokens = 2048,
      extraHeaders = {},
    } = req.body;
    if (!modelName || !String(modelName).trim()) {
      return res.status(400).json({ success: false, message: 'modelName is required to test.' });
    }
    if (!VALID_PROVIDER_TYPES.has(providerType)) {
      return res.status(400).json({
        success: false,
        message: 'Unsupported providerType. Choose gemini, openai, anthropic, or openai_compatible.',
      });
    }

    let resolvedApiKey = isMaskedApiKey(apiKey) ? '' : String(apiKey).trim();
    if (!resolvedApiKey && providerId) {
      const existing = await AIProvider.findById(providerId);
      if (existing?.apiKey) {
        resolvedApiKey = existing.apiKey;
      }
    }

    const diagnostics = await testProviderConnection({
      _id: providerId || 'unsaved-test',
      name: 'Unsaved Test Provider',
      providerType,
      modelName: String(modelName).trim(),
      apiKey: resolvedApiKey,
      baseUrl: String(baseUrl || '').trim(),
      temperature: safeNumber(temperature, 0.7, 0, 2),
      maxTokens: Math.round(safeNumber(maxTokens, 2048, 64, 32768)),
      extraHeaders: extraHeaders && typeof extraHeaders === 'object' ? extraHeaders : {},
    });

    res.status(200).json({
      success: true,
      ...diagnostics,
    });
  } catch (error) {
    console.error('Error in testUnsavedAIProvider:', error);
    res.status(500).json({ success: false, message: 'Connection test failed.' });
  }
};

/**
 * Delete an AI provider configuration
 * @route DELETE /api/admin/ai/providers/:id
 * @access Private (Admin)
 */
const deleteAIProvider = async (req, res) => {
  try {
    const provider = await AIProvider.findById(req.params.id);
    if (!provider) {
      return res.status(404).json({ success: false, message: 'AI provider not found.' });
    }

    const wasActive = Boolean(provider.isActive);
    await AIProvider.findByIdAndDelete(req.params.id);

    if (wasActive) {
      const nextEnabled = await AIProvider.findOne({ isEnabled: true });
      if (nextEnabled) {
        nextEnabled.isActive = true;
        await nextEnabled.save();
      }
    }

    res.status(200).json({
      success: true,
      message: `AI provider "${provider.name}" removed.`,
    });
  } catch (error) {
    console.error('Error in deleteAIProvider:', error);
    res.status(500).json({ success: false, message: 'Failed to delete AI provider.' });
  }
};

/**
 * Update a Skill or Agent configuration (ON/OFF toggle, preferred model override, custom prompt)
 * @route PUT /api/admin/ai/capabilities/:key
 * @access Private (Admin)
 */
const updateAICapability = async (req, res) => {
  try {
    await getAllCapabilities();
    const capabilityKey = decodeURIComponent(req.params.key);
    const cap = await AICapability.findOne({ capabilityKey });

    if (!cap) {
      return res.status(404).json({ success: false, message: 'AI skill/agent not found.' });
    }

    const { isEnabled, preferredProviderId, systemPromptOverride } = req.body;

    if (isEnabled !== undefined) cap.isEnabled = Boolean(isEnabled);
    if (preferredProviderId !== undefined) {
      if (preferredProviderId) {
        const prov = await AIProvider.findById(preferredProviderId);
        if (!prov) {
          return res.status(404).json({ success: false, message: 'Assigned AI provider not found.' });
        }
        cap.preferredProviderId = prov._id;
      } else {
        cap.preferredProviderId = null;
      }
    }
    if (systemPromptOverride !== undefined) {
      cap.systemPromptOverride = String(systemPromptOverride || '');
    }

    cap.updatedBy = req.user._id;
    await cap.save();

    const refreshed = (await getAllCapabilities()).find((c) => c.capabilityKey === capabilityKey);
    res.status(200).json({
      success: true,
      message: `Updated "${cap.name}".`,
      capability: refreshed,
    });
  } catch (error) {
    console.error('Error in updateAICapability:', error);
    res.status(500).json({ success: false, message: 'Failed to update AI skill/agent configuration.' });
  }
};

module.exports = {
  getAIAdminOverview,
  createAIProvider,
  updateAIProvider,
  activateAIProvider,
  testAIProvider,
  testUnsavedAIProvider,
  deleteAIProvider,
  updateAICapability,
};
