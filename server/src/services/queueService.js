const crypto = require('crypto');
const { Queue, Worker } = require('bullmq');
const { logger } = require('../utils/logger');
const { Itinerary } = require('../models');
const aiService = require('./aiService');
const { syncUserRemindersAndWeatherAlerts } = require('./notificationService');

async function executeItineraryJob(params, userId) {
  const result = await aiService.generateItinerary(params, { strictAI: Boolean(params.strictAI) });
  let savedId = null;
  if (userId) {
    const saved = await Itinerary.create({
      userId,
      title: result.itinerary.title,
      summary: result.itinerary.summary,
      origin: params.origin,
      states: [params.destination],
      tripType: params.tripType,
      accommodationPreference: params.accommodationPreference,
      days: params.days,
      people: params.people || 1,
      budget: { total: params.budget, category: params.budgetCategory },
      dayPlans: result.itinerary.dayPlans,
      costBreakdown: result.itinerary.costBreakdown,
      budgetAnalysis: result.itinerary.budgetAnalysis,
      groundedReferences: result.itinerary.groundedReferences,
      highlights: result.itinerary.highlights,
      travelTips: result.itinerary.travelTips,
      packingEssentials: result.itinerary.packingEssentials,
      bestTimeToVisit: result.itinerary.bestTimeToVisit,
      isAIGenerated: true,
      aiMeta: { ...result.usage, isFallback: result.isFallback },
    });
    savedId = saved._id;
  }
  return { ...result, savedId };
}

// In-memory job tracker for inline fallback when Redis / BullMQ is unavailable
const fallbackJobs = new Map();
const MAX_FALLBACK_JOBS = 100;

let aiQueue = null;
let aiWorker = null;
let notificationQueue = null;
let notificationWorker = null;

function buildRedisConnectionConfig() {
  const url = process.env.REDIS_URL;
  if (!url || process.env.DISABLE_REDIS === 'true') return null;
  try {
    const parsed = new URL(url);
    return {
      host: parsed.hostname || '127.0.0.1',
      port: Number(parsed.port) || 6379,
      ...(parsed.password ? { password: parsed.password } : {}),
      maxRetriesPerRequest: null,
      connectTimeout: 1500,
    };
  } catch {
    return null;
  }
}

function ensureQueuesStarted() {
  const connection = buildRedisConnectionConfig();
  if (!connection) return false;
  if (aiQueue && aiWorker) return true;

  try {
    const defaultJobOptions = {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: { count: 100 },
      removeOnFail: { count: 100 },
    };

    aiQueue = new Queue('ai-itinerary', { connection, defaultJobOptions });
    aiWorker = new Worker(
      'ai-itinerary',
      async (job) => executeItineraryJob(job.data.params, job.data.userId),
      { connection, concurrency: 2 },
    );

    aiWorker.on('failed', (job, err) => {
      logger.error({ jobId: job?.id, attemptsMade: job?.attemptsMade, err: err?.message }, 'BullMQ AI itinerary job failed');
    });

    notificationQueue = new Queue('notifications', { connection, defaultJobOptions });
    notificationWorker = new Worker(
      'notifications',
      async (job) => syncUserRemindersAndWeatherAlerts(job.data.userId),
      { connection, concurrency: 4 },
    );

    notificationWorker.on('failed', (job, err) => {
      logger.error({ jobId: job?.id, err: err?.message }, 'BullMQ notification job failed');
    });

    return true;
  } catch (err) {
    logger.warn({ err: err.message }, 'BullMQ initialization unavailable; falling back to inline async processing');
    aiQueue = null;
    aiWorker = null;
    return false;
  }
}

function pruneFallbackJobs() {
  if (fallbackJobs.size < MAX_FALLBACK_JOBS) return;
  const oldestKey = fallbackJobs.keys().next().value;
  if (oldestKey) fallbackJobs.delete(oldestKey);
}

async function enqueueItineraryJob(params, userId) {
  const bullReady = ensureQueuesStarted();
  if (bullReady && aiQueue) {
    const job = await aiQueue.add('generate-itinerary', { params, userId: String(userId) });
    return { jobId: job.id, mode: 'bullmq', state: 'queued' };
  }

  // Safe inline async fallback so feature still functions without Redis
  pruneFallbackJobs();
  const jobId = `inline-${crypto.randomUUID()}`;
  const entry = {
    id: jobId,
    userId: String(userId),
    state: 'active',
    result: null,
    error: null,
    createdAt: Date.now(),
  };
  fallbackJobs.set(jobId, entry);

  setImmediate(async () => {
    try {
      const result = await executeItineraryJob(params, userId);
      entry.state = 'completed';
      entry.result = result;
    } catch (err) {
      entry.state = 'failed';
      entry.error = err?.message || 'Unable to generate itinerary.';
      logger.error({ jobId, err: entry.error }, 'Inline AI itinerary job failed');
    }
  });

  return { jobId, mode: 'inline-fallback', state: 'active' };
}

async function getItineraryJobStatus(jobId, userId) {
  if (String(jobId).startsWith('inline-')) {
    const entry = fallbackJobs.get(jobId);
    if (!entry || entry.userId !== String(userId)) return null;
    return {
      jobId: entry.id,
      mode: 'inline-fallback',
      state: entry.state,
      ...(entry.state === 'completed' ? { result: entry.result } : {}),
      ...(entry.state === 'failed' ? { error: entry.error } : {}),
    };
  }

  if (aiQueue) {
    const job = await aiQueue.getJob(jobId);
    if (!job || String(job.data?.userId) !== String(userId)) return null;
    const state = await job.getState();
    return {
      jobId: job.id,
      mode: 'bullmq',
      state,
      ...(state === 'completed' ? { result: job.returnvalue } : {}),
      ...(state === 'failed' ? { error: job.failedReason } : {}),
    };
  }

  return null;
}

async function enqueueReminderSync(userId) {
  const bullReady = ensureQueuesStarted();
  if (bullReady && notificationQueue) {
    const job = await notificationQueue.add('reminder-sync', { userId: String(userId) });
    return { jobId: job.id, mode: 'bullmq' };
  }
  await syncUserRemindersAndWeatherAlerts(userId);
  return { jobId: null, mode: 'inline-fallback' };
}

function getQueueEvaluation() {
  return {
    bullmqConfigured: Boolean(buildRedisConnectionConfig()),
    queues: {
      'ai-itinerary': 'Used for async multi-day OpenAI itinerary generation with 3 retries & exponential backoff',
      notifications: 'Used for async upcoming reminder & weather alert scans',
      'pdf-export': 'Evaluated and kept client-side via jsPDF to avoid unnecessary server CPU load',
    },
  };
}

async function closeQueues() {
  await Promise.all([
    aiWorker?.close().catch(() => {}),
    aiQueue?.close().catch(() => {}),
    notificationWorker?.close().catch(() => {}),
    notificationQueue?.close().catch(() => {}),
  ]);
}

module.exports = {
  enqueueItineraryJob,
  getItineraryJobStatus,
  enqueueReminderSync,
  getQueueEvaluation,
  closeQueues,
};
