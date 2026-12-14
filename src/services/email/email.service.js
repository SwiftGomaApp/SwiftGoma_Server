const env = require("../../config/env");
const logger = require("../../utils/logger");
const maskEmail = require("../../utils/maskEmail");
const queues = require("../../queues");
const { QUEUE_NAMES } = require("../../queues/definitions");
const emailRenderer = require("./email.renderer");
const emailTransport = require("./email.transport");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function queueEmail({ to, template, data = {}, idempotencyKey } = {}) {
  if (typeof to !== "string" || !EMAIL_PATTERN.test(to)) {
    throw new Error("queueEmail: invalid recipient address");
  }
  if (!emailRenderer.hasTemplate(template)) {
    throw new Error(`queueEmail: unknown email template "${template}"`);
  }

  const options = idempotencyKey ? { jobId: `email-${idempotencyKey}` } : {};
  const job = await queues.addJob(
    QUEUE_NAMES.EMAIL,
    "send",
    { to, template, data },
    options,
  );
  return { jobId: job.id };
}

async function sendEmailNow({ to, template, data = {} }) {
  const { subject, html, text } = emailRenderer.renderEmail(template, data);

  const info = await emailTransport.getTransporter().sendMail({
    from: { name: env.email.from.name, address: env.email.from.address },
    to,
    ...(env.email.replyTo ? { replyTo: env.email.replyTo } : {}),
    subject,
    html,
    text,
    headers: { "Auto-Submitted": "auto-generated" },
  });

  if (emailTransport.isLogTransport() && !env.isProduction) {
    logger.info(
      { to, template, subject, text },
      "Email (log transport, not sent)",
    );
  } else {
    logger.info(
      { to: maskEmail(to), template, messageId: info.messageId },
      "Email sent",
    );
  }

  return { messageId: info.messageId };
}

module.exports = { queueEmail, sendEmailNow };
