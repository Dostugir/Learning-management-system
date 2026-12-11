/**
 * ============================================================
 * SmartLearn LMS - shurjoPay v2 Payment Gateway Integration
 * ============================================================
 *
 * Pure Node/fetch client for shurjoPay v2 REST API:
 *   - POST /api/get_token
 *   - POST /api/secret-pay
 *   - POST /api/verification
 *
 * Credentials resolve from Admin Panel `platform_settings`
 * (encrypted at rest) -> .env -> official Sandbox defaults.
 */

const crypto = require('crypto');

const SANDBOX_DEFAULTS = {
  endpoint: 'https://sandbox.shurjopayment.com',
  username: 'sp_sandbox',
  password: 'pyyk97hu&6u6',
  prefix: 'SP',
};
const PRODUCTION_ENDPOINT = 'https://engine.shurjopayment.com';

const deriveAesKey = () =>
  crypto
    .createHash('sha256')
    .update(String(process.env.JWT_SECRET || 'smartlearn_shurjopay_fallback_key'))
    .digest();

const encryptGatewaySecret = (plain = '') => {
  const value = String(plain || '').trim();
  if (!value) return '';
  if (value.startsWith('enc:')) return value;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
};

const decryptGatewaySecret = (stored = '') => {
  const value = String(stored || '').trim();
  if (!value) return '';
  if (!value.startsWith('enc:')) return value;
  try {
    const [, ivHex, tagHex, dataHex] = value.split(':');
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      deriveAesKey(),
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
};

const isMaskedSecret = (val = '') => {
  const s = String(val || '').trim();
  return !s || s.includes('••••');
};

const maskSecret = (val = '') => {
  const plain = decryptGatewaySecret(val);
  if (!plain) return '';
  if (plain.length <= 4) return '••••••••';
  return `${plain.slice(0, 2)}••••••••${plain.slice(-2)}`;
};

const normalizeApiBase = (rawEndpoint = '') => {
  const cleaned = String(rawEndpoint || '').trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
};

const resolveShurjoPayConfig = (settings = {}) => {
  const mode =
    String(settings.shurjopayMode || process.env.SHURJOPAY_MODE || 'sandbox').toLowerCase() ===
    'production'
      ? 'production'
      : 'sandbox';

  const configuredEndpoint =
    String(settings.shurjopayEndpoint || process.env.SHURJOPAY_ENDPOINT || '').trim();
  const baseUrl =
    configuredEndpoint ||
    (mode === 'production' ? PRODUCTION_ENDPOINT : SANDBOX_DEFAULTS.endpoint);

  const dbUsername = String(settings.shurjopayUsername || '').trim();
  const dbPassword = decryptGatewaySecret(settings.shurjopayPassword || '');
  const dbPrefix = String(settings.shurjopayPrefix || '').trim();

  const envUsername = String(process.env.SHURJOPAY_USERNAME || '').trim();
  const envPassword = String(process.env.SHURJOPAY_PASSWORD || '').trim();
  const envPrefix = String(process.env.SHURJOPAY_PREFIX || '').trim();

  const username =
    dbUsername || envUsername || (mode === 'sandbox' ? SANDBOX_DEFAULTS.username : '');
  const password =
    dbPassword || envPassword || (mode === 'sandbox' ? SANDBOX_DEFAULTS.password : '');
  const prefix =
    dbPrefix || envPrefix || (mode === 'sandbox' ? SANDBOX_DEFAULTS.prefix : 'SP');

  const currency =
    String(settings.shurjopayCurrency || process.env.SHURJOPAY_CURRENCY || 'BDT').toUpperCase() ===
    'USD'
      ? 'USD'
      : 'BDT';

  const rawRate = Number(settings.shurjopayExchangeRate ?? process.env.SHURJOPAY_EXCHANGE_RATE ?? 120);
  const exchangeRate = Number.isFinite(rawRate) && rawRate > 0 ? rawRate : 120;

  return {
    enabled: settings.shurjopayEnabled !== false,
    mode,
    baseUrl: baseUrl.replace(/\/+$/, '').replace(/\/api$/, ''),
    apiBase: normalizeApiBase(baseUrl),
    username,
    password,
    prefix,
    currency,
    exchangeRate,
    usingSandboxDefault: mode === 'sandbox' && !dbUsername && !envUsername,
  };
};

const postJson = async (url, body, headers = {}) => {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  return { ok: res.ok, status: res.status, data: json, rawText: text };
};

const getShurjoPayToken = async (cfg) => {
  if (!cfg.username || !cfg.password) {
    throw new Error(
      'shurjoPay merchant username and password are not configured for production mode.'
    );
  }

  const { ok, status, data, rawText } = await postJson(`${cfg.apiBase}/get_token`, {
    username: cfg.username,
    password: cfg.password,
  });

  if (!ok || !data?.token) {
    const reason = data?.message || data?.sp_message || rawText || `HTTP ${status}`;
    throw new Error(`shurjoPay token authentication failed: ${reason}`);
  }

  return data;
};

const computePayableAmount = (coursePriceUsd, cfg) => {
  const base = Number(coursePriceUsd || 0);
  if (cfg.currency === 'BDT') {
    return Math.max(1, Math.round(base * cfg.exchangeRate * 100) / 100);
  }
  return Math.max(0.01, Math.round(base * 100) / 100);
};

const initiateShurjoPayCheckout = async ({
  settings,
  order,
  course,
  user,
  customerPhone,
  customerAddress,
  customerCity,
  clientIp,
  clientBaseUrl,
}) => {
  const cfg = resolveShurjoPayConfig(settings);
  if (!cfg.enabled) {
    throw new Error('shurjoPay payment gateway is currently disabled by Admin.');
  }

  const tokenData = await getShurjoPayToken(cfg);
  const payableAmount = computePayableAmount(course.price, cfg);
  const cleanClientBase = String(
    clientBaseUrl || process.env.CLIENT_URL || 'http://localhost:5173'
  )
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');

  const payload = {
    prefix: cfg.prefix,
    token: tokenData.token,
    return_url: `${cleanClientBase}/payment/shurjopay/callback`,
    cancel_url: `${cleanClientBase}/payment/shurjopay/cancel`,
    store_id: tokenData.store_id,
    amount: payableAmount,
    order_id: order.transactionId,
    currency: cfg.currency,
    customer_name:
      `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || 'Student',
    customer_address: String(customerAddress || 'Dhaka, Bangladesh').trim() || 'Dhaka, Bangladesh',
    customer_city: String(customerCity || 'Dhaka').trim() || 'Dhaka',
    customer_phone: String(customerPhone || '01700000000').trim() || '01700000000',
    customer_email: user.email || 'student@smartlearn.edu',
    client_ip: String(clientIp || '127.0.0.1').replace('::ffff:', '') || '127.0.0.1',
    value1: String(course._id),
    value2: String(order._id),
  };

  const { ok, status, data, rawText } = await postJson(`${cfg.apiBase}/secret-pay`, payload, {
    Authorization: `Bearer ${tokenData.token}`,
  });

  if (!ok || !data?.checkout_url) {
    const reason = data?.message || data?.sp_message || rawText || `HTTP ${status}`;
    throw new Error(`shurjoPay checkout initiation failed: ${reason}`);
  }

  return {
    checkoutUrl: data.checkout_url,
    spOrderId: String(data.sp_order_id || ''),
    payableAmount,
    currency: cfg.currency,
    mode: cfg.mode,
    raw: data,
  };
};

const verifyShurjoPayOrder = async (spOrderId, settings) => {
  const cfg = resolveShurjoPayConfig(settings);
  const tokenData = await getShurjoPayToken(cfg);

  const { ok, status, data, rawText } = await postJson(
    `${cfg.apiBase}/verification`,
    { order_id: spOrderId },
    { Authorization: `Bearer ${tokenData.token}` }
  );

  const record = Array.isArray(data) ? data[0] : data;
  if (!ok || !record) {
    const reason = record?.message || data?.message || rawText || `HTTP ${status}`;
    throw new Error(`shurjoPay verification failed: ${reason}`);
  }

  return {
    verified: Number(record.sp_code) === 1000,
    spCode: Number(record.sp_code),
    message: record.sp_message || record.bank_status || 'Verification checked',
    bankTrxId: record.bank_trx_id || '',
    method: record.method || 'shurjopay',
    bankStatus: record.bank_status || '',
    amount: Number(record.amount || 0),
    payableAmount: Number(record.payable_amount || 0),
    currency: record.currency || cfg.currency,
    spOrderId: record.order_id || spOrderId,
    customerOrderId: record.customer_order_id || '',
    raw: record,
  };
};

const testShurjoPayConnection = async (settings) => {
  const cfg = resolveShurjoPayConfig(settings);
  const tokenData = await getShurjoPayToken(cfg);
  return {
    success: true,
    mode: cfg.mode,
    endpoint: cfg.baseUrl,
    storeId: tokenData.store_id || '',
    expiresIn: tokenData.expires_in || '15m',
    usingSandboxDefault: cfg.usingSandboxDefault,
    message: `Connected cleanly to shurjoPay (${cfg.mode}) at ${cfg.baseUrl}.`,
  };
};

module.exports = {
  encryptGatewaySecret,
  decryptGatewaySecret,
  isMaskedSecret,
  maskSecret,
  resolveShurjoPayConfig,
  computePayableAmount,
  initiateShurjoPayCheckout,
  verifyShurjoPayOrder,
  testShurjoPayConnection,
};
