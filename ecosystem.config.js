module.exports = {
  apps: [
    {
      name: "swiftgoma-server",
      script: "server.js",
      node_args: "--env-file-if-exists=.env --import ./instrument.js",
      instances: 1,
      autorestart: true,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "development",
      },
      env_production: {
        NODE_ENV: "production",
      },
    },
  ],
};
