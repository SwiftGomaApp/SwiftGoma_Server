const Redis = require("ioredis");
const env = require("./env");
const logger = require("../utils/logger");

function createConnection(name, options) {
  const connection = new Redis(env.redis.url, {
    connectionName: `swg-${name}`,
    ...options,
  });

  let lastErrorLogAt = 0;
  connection.on("error", (err) => {
    const now = Date.now();
    if (now - lastErrorLogAt > 30000) {
      lastErrorLogAt = now;
      logger.error({ err, connection: name }, "Queue Redis error");
    }
  });

  return connection;
}

let producerConnection = null;
let workerConnection = null;

function getProducerConnection() {
  if (!producerConnection) {
    producerConnection = createConnection("producer", {
      maxRetriesPerRequest: 1,
    });
  }
  return producerConnection;
}

function getWorkerConnection() {
  if (!workerConnection) {
    workerConnection = createConnection("worker", {
      maxRetriesPerRequest: null,
    });
  }
  return workerConnection;
}

async function closeQueueConnections() {
  const connections = [producerConnection, workerConnection].filter(Boolean);
  await Promise.all(
    connections.map((connection) =>
      connection.quit().catch(() => connection.disconnect()),
    ),
  );
  producerConnection = null;
  workerConnection = null;
}

module.exports = {
  getProducerConnection,
  getWorkerConnection,
  closeQueueConnections,
  queuePrefix: env.queue.prefix,
};
