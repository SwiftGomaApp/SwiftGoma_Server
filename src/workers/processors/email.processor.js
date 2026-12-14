const { UnrecoverableError } = require("bullmq");
const emailService = require("../../services/email/email.service");
const emailRenderer = require("../../services/email/email.renderer");

module.exports = {
  async send(job) {
    if (!emailRenderer.hasTemplate(job.data.template)) {
      throw new UnrecoverableError(
        `Unknown email template "${job.data.template}"`,
      );
    }

    try {
      return await emailService.sendEmailNow(job.data);
    } catch (err) {
      if (err.permanent === true) {
        const final = new UnrecoverableError(
          `Email rejected permanently: ${err.message}`,
        );
        final.cause = err;
        throw final;
      }
      throw err;
    }
  },
};
