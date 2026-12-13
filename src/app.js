const express = require("express");
const cookieParser = require("cookie-parser");
const env = require("./config/env");
const requestLogger = require("./middlewares/requestLogger");
const sentryContext = require("./middlewares/sentryContext");
const securityHeaders = require("./middlewares/security");
const corsMiddleware = require("./middlewares/cors");
const { globalLimiter } = require("./middlewares/rateLimiter");
const { clientType } = require("./middlewares/clientType");
const csrfProtection = require("./middlewares/csrfProtection");
const routes = require("./views/routes");
const notFound = require("./middlewares/notFound");
const errorHandler = require("./middlewares/errorHandler");

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", env.trustProxy || false);

app.use(requestLogger);
app.use(sentryContext);

app.use(securityHeaders);
app.use(corsMiddleware);
app.use(globalLimiter);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

app.use(clientType);
app.use(csrfProtection);

app.use("/api", routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
