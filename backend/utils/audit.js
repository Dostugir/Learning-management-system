/**
 * SmartLearn LMS - Audit trail helper
 *
 * recordAudit(req, action, { entityType, entityId, summary, metadata })
 * Never throws: auditing must not break the business action it records.
 */
const AuditLog = require('../models/AuditLog');

const clientIp = (req) =>
  String(
    (req && (req.headers?.['x-forwarded-for'] || '').split(',')[0].trim()) ||
      req?.ip ||
      req?.socket?.remoteAddress ||
      ''
  ).slice(0, 45);

const recordAudit = async (req, action, { entityType = '', entityId = '', summary = '', metadata = {} } = {}) => {
  try {
    return await AuditLog.create({
      actor: req?.user?._id || null,
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      summary: String(summary || '').slice(0, 255),
      metadata,
      ipAddress: clientIp(req),
    });
  } catch (error) {
    console.error('⚠️ Failed to write audit log:', error.message);
    return null;
  }
};

module.exports = { recordAudit, clientIp };

/**
 * Route-level audit: records the action after a successful (2xx) response.
 * Body values listed in `fields` are copied into the summary; secrets never are.
 *
 *   router.put('/users/:id/role', auditRoute('user.role_changed', 'user', ['role']), handler)
 */
const SECRET_KEYS = /pass|token|secret|apikey|api_key/i;
const auditRoute = (action, entityType = '', fields = []) => (req, res, next) => {
  res.on('finish', () => {
    if (res.statusCode < 200 || res.statusCode >= 300) return;
    const picked = {};
    fields.forEach((f) => {
      if (req.body && req.body[f] !== undefined && !SECRET_KEYS.test(f)) picked[f] = req.body[f];
    });
    const entityId = req.params.id || req.params.orderId || req.params.key || '';
    const detail = Object.entries(picked)
      .map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`)
      .join(', ');
    recordAudit(req, action, {
      entityType,
      entityId,
      summary: `${req.method} ${req.baseUrl}${req.route?.path || ''}${detail ? ` → ${detail}` : ''}`,
      metadata: picked,
    });
  });
  next();
};

module.exports.auditRoute = auditRoute;
