module.exports = {
  apps: [
    {
      name: "swiftgoma-server",
      script: "server.js",
      node_args: "--env-file-if-exists=.env --import ./instrument.js",
      instances: 1,
      autorestart: true,
      max_memory_restart: "300M",
      kill_timeout: 12000,
      env: { NODE_ENV: "development" },
      env_production: { NODE_ENV: "production" },
    },
    {
      name: "swiftgoma-worker",
      script: "worker.js",
      node_args: "--env-file-if-exists=.env --import ./instrument.js",
      instances: 1,
      autorestart: true,
      max_memory_restart: "300M",
      kill_timeout: 35000,
      env: { NODE_ENV: "development" },
      env_production: { NODE_ENV: "production" },
    },
  ],
};
