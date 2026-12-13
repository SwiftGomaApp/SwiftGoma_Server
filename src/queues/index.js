const { Queue } = require("bullmq");
const { getProducerConnection, queuePrefix } = require("../config/queue");
const {
  DEFAULT_JOB_OPTIONS,
  QUEUE_CONFIG,
  SCHEDULES,
} = require("./definitions");

const queues = new Map();

function getQueue(name) {
  const config = QUEUE_CONFIG[name];
  if (!config) {
    throw new Error(
      `Unknown queue "${name}": add it to src/queues/definitions.js`,
    );
  }

  if (!queues.has(name)) {
    queues.set(
      name,
      new Queue(name, {
        connection: getProducerConnection(),
        prefix: queuePrefix,
        defaultJobOptions: {
          ...DEFAULT_JOB_OPTIONS,
          ...config.defaultJobOptions,
        },
      }),
    );
  }
  return queues.get(name);
}

function addJob(queueName, jobName, data = {}, opts = {}) {
  return getQueue(queueName).add(jobName, data, opts);
}

async function registerSchedules() {
  for (const schedule of SCHEDULES) {
    await getQueue(schedule.queue).upsertJobScheduler(
      schedule.id,
      schedule.repeat,
      schedule.template,
    );
  }
}

async function closeQueues() {
  await Promise.all([...queues.values()].map((queue) => queue.close()));
  queues.clear();
}

module.exports = { getQueue, addJob, registerSchedules, closeQueues };
