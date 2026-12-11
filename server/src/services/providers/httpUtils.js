const axios = require('axios');
const { logger } = require('../../utils/logger');

let customHttpClient = null;
const inFlightRequests = new Map();

function setProviderHttpClientForTest(client) {
  customHttpClient = client;
}

function getHttpClient() {
  return customHttpClient || axios;
}

/**
 * Deduplicate identical concurrent upstream provider requests and normalize errors.
 */
async function executeDeduplicatedRequest(dedupeKey, requestFn, { providerName = 'provider' } = {}) {
  if (inFlightRequests.has(dedupeKey)) {
    return inFlightRequests.get(dedupeKey);
  }

  const promise = (async () => {
    try {
      return await requestFn(getHttpClient());
    } catch (err) {
      const status = err?.response?.status;
      if (status === 429) {
        const rateErr = new Error(`${providerName} rate limit reached. Please retry shortly.`);
        rateErr.status = 429;
        rateErr.code = 'PROVIDER_RATE_LIMIT';
        throw rateErr;
      }
      if (err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT') {
        const timeoutErr = new Error(`${providerName} request timed out.`);
        timeoutErr.status = 504;
        timeoutErr.code = 'PROVIDER_TIMEOUT';
        throw timeoutErr;
      }
      if (status === 401 || status === 403) {
        const authErr = new Error(`${providerName} authentication or quota check failed.`);
        authErr.status = 502;
        authErr.code = 'PROVIDER_AUTH_OR_QUOTA';
        throw authErr;
      }
      logger.warn({ provider: providerName, status, err: err?.message }, 'External provider request failed');
      const wrapped = new Error(err?.message || `${providerName} upstream error`);
      wrapped.status = status && status >= 400 ? status : 502;
      wrapped.code = 'PROVIDER_ERROR';
      throw wrapped;
    } finally {
      inFlightRequests.delete(dedupeKey);
    }
  })();

  inFlightRequests.set(dedupeKey, promise);
  return promise;
}

function isIndiaCoordinate(lat, lng) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  return Number.isFinite(numLat) && Number.isFinite(numLng)
    && numLat >= 6 && numLat <= 38
    && numLng >= 68 && numLng <= 98;
}

module.exports = {
  executeDeduplicatedRequest,
  getHttpClient,
  isIndiaCoordinate,
  setProviderHttpClientForTest,
};
