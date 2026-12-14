const nodemailer = require("nodemailer");
const env = require("../../config/env");

let transporter = null;

function createTransporter() {
  if (env.email.transport === "log") {
    return nodemailer.createTestAccount({
      jsonTransport: true,
    });
  }

  if (env.email.transport !== "smtp") {
    throw new Error(
      `EMAIL_TRANSPORT must be "smtp" or "log", got "${env.email.transport}"`,
    );
  }

  const { host, port, user, pass, maxConnections } = env.email.smtp;
  if (!user || !pass) {
    throw new Error(
      "SMTP_USER and SMTP_PASS are required when EMAIL_TRANSPORT=smtp",
    );
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    pool: true,
    maxConnections,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
  });
}

function getTransporter() {
  if (!transporter) {
    transporter = createTransporter();
  }
  return transporter;
}

function isLogTransport() {
  return env.email.transport === "log";
}

async function verifyTransport() {
  if (isLogTransport()) return true;
  return getTransporter().verify();
}

function closeTransport() {
  if (transporter) {
    transporter.close();
    transporter = null;
  }
}

module.exports = {
  getTransporter,
  isLogTransport,
  verifyTransport,
  closeTransport,
};
