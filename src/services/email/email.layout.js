const env = require("../../config/env");
const { FONT_STACK, COLORS, escapeHtml } = require("./email.components");

const GEIST_CSS =
  "https://fonts.googleapis.com/css2?family=Geist:wght@400;600;700&display=swap";

function footerLinks() {
  const { termsUrl, privacyUrl, helpUrl } = env.brand;
  return [
    ["Conditions d'utilisation", termsUrl],
    ["Politique de confidentialité", privacyUrl],
    ["Centre d'aide", helpUrl],
  ];
}

function divider() {
  return `<tr><td class="px" style="padding:0 24px;"><div style="border-top:1px solid ${COLORS.border};line-height:1px;font-size:1px;">&nbsp;</div></td></tr>`;
}

function renderLayout({ title, preheader = "", html, text }) {
  const { brand } = env;
  const year = new Date().getFullYear();
  const links = footerLinks();

  const linksHtml = links
    .map(
      ([label, url]) =>
        `<a href="${escapeHtml(url)}" target="_blank" style="color:${COLORS.body};text-decoration:underline;">${escapeHtml(label)}</a>`,
    )
    .join(`&nbsp;&nbsp;·&nbsp;&nbsp;`);

  const fullHtml = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(title)}</title>
<link href="${GEIST_CSS}" rel="stylesheet">
<style>
  body { margin:0; padding:0; background:#ffffff; }
  @media (max-width: 600px) {
    .container { width:100% !important; }
    .px { padding-left:20px !important; padding-right:20px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:#ffffff;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;">
<tr><td align="center" style="padding:32px 0;">
<table role="presentation" class="container" width="560" cellpadding="0" cellspacing="0" border="0" style="width:560px;max-width:560px;font-family:${FONT_STACK};color:${COLORS.text};">

<tr><td class="px" style="padding:0 24px 24px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:middle;padding-right:12px;">
<img src="${escapeHtml(brand.logoUrl)}" width="32" height="32" alt="${escapeHtml(brand.name)}" style="display:block;border:0;border-radius:8px;">
</td>
<td style="vertical-align:middle;font-family:${FONT_STACK};font-size:24px;line-height:32px;font-weight:700;color:${COLORS.text};">${escapeHtml(title)}</td>
</tr></table>
</td></tr>

${divider()}

<tr><td class="px" style="padding:24px 24px 8px;font-family:${FONT_STACK};font-size:15px;line-height:24px;color:${COLORS.body};">
${html}
</td></tr>

${divider()}

<tr><td class="px" style="padding:16px 24px 0;font-family:${FONT_STACK};font-size:13px;line-height:20px;color:${COLORS.body};">
${linksHtml}
<p style="margin:12px 0 0;font-size:12px;line-height:18px;color:${COLORS.muted};">© ${year} ${escapeHtml(brand.name)}. Tous droits réservés.</p>
</td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;

  const fullText = [
    title,
    text,
    "—",
    ...links.map(([label, url]) => `${label} : ${url}`),
    `© ${year} ${brand.name}. Tous droits réservés.`,
  ].join("\n\n");

  return { html: fullHtml, text: fullText };
}

module.exports = { renderLayout };
