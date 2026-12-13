const express = require("express");
const routes = require("./views/routes");
const notFound = require("./middlewares/notFound");
const errorHandler = require("./middlewares/errorHandler");

const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));

app.use("/api", routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
