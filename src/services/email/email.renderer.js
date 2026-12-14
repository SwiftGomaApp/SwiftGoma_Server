const templates = require("./templates");
const { renderLayout } = require("./email.layout");

function hasTemplate(name) {
  return Object.hasOwn(templates, name);
}

/** @returns {{ subject: string, html: string, text: string }} */
function renderEmail(name, data = {}) {
  if (!hasTemplate(name)) {
    throw new Error(`Unknown email template "${name}"`);
  }
  const content = templates[name](data);
  const { html, text } = renderLayout(content);
  return { subject: content.subject, html, text };
}

module.exports = { hasTemplate, renderEmail };
