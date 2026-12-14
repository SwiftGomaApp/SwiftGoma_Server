const FONT_STACK =
  "'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const COLORS = Object.freeze({
  text: "#111111",
  body: "#4b4b4b",
  muted: "#737373",
  border: "#e5e5e5",
  button: "#111111",
  buttonText: "#ffffff",
});

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function assertHttpsUrl(url) {
  if (typeof url !== "string" || !url.startsWith("https://")) {
    throw new Error(`Email links must be https URLs, got "${url}"`);
  }
  return url;
}

function paragraph(text) {
  return `<p style="margin:0 0 16px;">${escapeHtml(text)}</p>`;
}

function code(value) {
  return `<p style="margin:8px 0 24px;font-family:${FONT_STACK};font-size:32px;line-height:40px;font-weight:700;letter-spacing:8px;color:${COLORS.text};">${escapeHtml(value)}</p>`;
}

function button({ label, url }) {
  const href = escapeHtml(assertHttpsUrl(url));
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;">
<tr><td style="border-radius:8px;background:${COLORS.button};">
<a href="${href}" target="_blank" style="display:inline-block;padding:12px 24px;font-family:${FONT_STACK};font-size:15px;font-weight:600;line-height:20px;color:${COLORS.buttonText};text-decoration:none;border-radius:8px;">${escapeHtml(label)}</a>
</td></tr></table>`;
}

function note(text) {
  return `<p style="margin:0 0 16px;font-size:13px;line-height:20px;color:${COLORS.muted};">${escapeHtml(text)}</p>`;
}

module.exports = {
  FONT_STACK,
  COLORS,
  escapeHtml,
  assertHttpsUrl,
  paragraph,
  code,
  button,
  note,
};
