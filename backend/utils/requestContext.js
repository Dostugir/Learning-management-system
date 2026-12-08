/**
 * SmartLearn LMS - Per-request context (AsyncLocalStorage)
 *
 * The auth middleware stores the signed-in user here so deep services
 * (AI usage logging, audit trail) can attribute work without threading `req`.
 */
const { AsyncLocalStorage } = require('async_hooks');

const storage = new AsyncLocalStorage();

const runWithContext = (ctx, fn) => storage.run(ctx, fn);

const getContext = () => storage.getStore() || {};

const getCurrentUserId = () => {
  const ctx = getContext();
  return ctx.user ? String(ctx.user._id) : null;
};

module.exports = { runWithContext, getContext, getCurrentUserId };
