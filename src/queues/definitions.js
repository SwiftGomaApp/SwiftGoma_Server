const QUEUE_NAMES = Object.freeze({
  SYSTEM: "system",
});

const DEFAULT_JOB_OPTIONS = Object.freeze({
  attempts: 3,
  backoff: { type: "exponential", delay: 5000 },
  removeOnComplete: { age: 24 * 3600, count: 1000 },
  removeOnFail: { age: 7 * 24 * 3600 },
});

const QUEUE_CONFIG = Object.freeze({
  [QUEUE_NAMES.SYSTEM]: {
    concurrency: 1,
    defaultJobOptions: { attempts: 1 },
  },
});

const SCHEDULES = Object.freeze([
  {
    id: "system-heartbeat",
    queue: QUEUE_NAMES.SYSTEM,
    repeat: { every: 30 * 1000 },
    template: { name: "heartbeat", data: {} },
  },
]);

module.exports = { QUEUE_NAMES, DEFAULT_JOB_OPTIONS, QUEUE_CONFIG, SCHEDULES };
