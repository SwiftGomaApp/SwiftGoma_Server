const { paragraph, code, note } = require("../email.components");

function verifyEmailTemplate({ name, code: value, expiresInMinutes }) {
  const greeting = name ? `Bonjour ${name},` : "Bonjour,";
  const intro =
    "Utilisez ce code pour confirmer votre adresse email et activer votre compte SwiftGoma.";
  const expiry = `Ce code expire dans ${expiresInMinutes} minutes.`;
  const ignore =
    "Si vous n'avez pas créé de compte SwiftGoma, ignorez cet email.";

  return {
    subject: "Confirmez votre adresse email",
    title: "Confirmez votre email",
    preheader: "Votre code de vérification SwiftGoma.",
    html:
      paragraph(greeting) +
      paragraph(intro) +
      code(value) +
      paragraph(expiry) +
      note(ignore),
    text: [greeting, intro, value, expiry, ignore].join("\n\n"),
  };
}

module.exports = verifyEmailTemplate;
