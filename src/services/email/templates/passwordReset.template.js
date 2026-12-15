const { paragraph, code, note } = require("../email.components");

function passwordResetTemplate({ name, code: value, expiresInMinutes }) {
  const greeting = name ? `Bonjour ${name},` : "Bonjour,";
  const intro =
    "Utilisez ce code pour choisir un nouveau mot de passe SwiftGoma.";
  const expiry = `Ce code expire dans ${expiresInMinutes} minutes.`;
  const warning =
    "Ne partagez jamais ce code. Si vous n'avez pas demandé à changer votre mot de passe, ignorez cet email : il reste inchangé.";

  return {
    subject: "Réinitialisez votre mot de passe",
    title: "Nouveau mot de passe",
    preheader: "Votre code de réinitialisation SwiftGoma.",
    html:
      paragraph(greeting) +
      paragraph(intro) +
      code(value) +
      paragraph(expiry) +
      note(warning),
    text: [greeting, intro, value, expiry, warning].join("\n\n"),
  };
}

module.exports = passwordResetTemplate;
