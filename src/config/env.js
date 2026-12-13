const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 3000,
};

env.isProduction = env.nodeEnv === "production";

module.exports = env;
