const emailRenderer = require("../src/services/email/email.renderer");

const [template = "test", json = "{}"] = process.argv.slice(2);
const { html } = emailRenderer.renderEmail(template, JSON.parse(json));
process.stdout.write(html);
