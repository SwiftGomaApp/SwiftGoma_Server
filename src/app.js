const express = require("express");
const env = require("./config/env");
const requestLogger = require("./middlewares/requestLogger");
const sentryContext = require("./middlewares/sentryContext");
const routes = require("./views/routes");
const notFound = require("./middlewares/notFound");
const errorHandler = require("./middlewares/errorHandler");

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", env.trustProxy || false);

app.use(requestLogger);
app.use(sentryContext);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));

app.use("/api", routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
