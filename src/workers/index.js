const Sentry = require("@sentry/node");
const { Worker, UnrecoverableError } = require("bullmq");
const logger = require("../utils/logger");
const { getWorkerConnection, queuePrefix } = require("../config/queue");
const { QUEUE_NAMES, QUEUE_CONFIG } = require("../queues/definitions");

const PROCESSORS = {
  [QUEUE_NAMES.SYSTEM]: require("./processors/system.processor"),
  [QUEUE_NAMES.EMAIL]: require("./processors/email.processor"),
};

const workers = [];

function createProcessor(queueName, handlers) {
  return async function processJob(job) {
    const handler = handlers[job.name];
    if (!handler) {
      throw new UnrecoverableError(
        `No handler for job "${job.name}" in queue "${queueName}"`,
      );
    }
    return handler(job);
  };
}

function isFinalFailure(job, err) {
  if (err instanceof UnrecoverableError) return true;
  return job.attemptsMade >= (job.opts.attempts || 1);
}

function startWorkers() {
  for (const [queueName, handlers] of Object.entries(PROCESSORS)) {
    const worker = new Worker(queueName, createProcessor(queueName, handlers), {
      connection: getWorkerConnection(),
      prefix: queuePrefix,
      concurrency: QUEUE_CONFIG[queueName].concurrency,
    });

    worker.on("failed", (job, err) => {
      if (!job) {
        logger.error(
          { err, queue: queueName },
          "Job failed (job data unavailable)",
        );
        return;
      }

      const context = {
        queue: queueName,
        jobName: job.name,
        jobId: job.id,
        attemptsMade: job.attemptsMade,
      };

      if (isFinalFailure(job, err)) {
        logger.error({ err, ...context }, "Job failed permanently");
        Sentry.captureException(err, {
          tags: { queue: queueName, job_name: job.name },
          extra: { jobId: job.id, attemptsMade: job.attemptsMade },
        });
      } else {
        logger.warn({ err, ...context }, "Job failed, will retry");
      }
    });

    worker.on("error", (err) => {
      logger.error({ err, queue: queueName }, "Worker error");
    });

    workers.push(worker);
  }

  logger.info({ queues: Object.keys(PROCESSORS) }, "Workers started");
}

async function closeWorkers() {
  await Promise.all(workers.map((worker) => worker.close()));
  workers.length = 0;
}

module.exports = { startWorkers, closeWorkers };
