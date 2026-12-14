const { paragraph, code, note } = require("../email.components");

function loginCodeTemplate({ name, code: value, expiresInMinutes }) {
  const greeting = name ? `Bonjour ${name},` : "Bonjour,";
  const intro = "Utilisez ce code pour vous connecter à SwiftGoma.";
  const expiry = `Ce code expire dans ${expiresInMinutes} minutes.`;
  const warning =
    "Ne partagez jamais ce code. SwiftGoma ne vous le demandera jamais par téléphone ou message. Si vous n'avez pas demandé ce code, ignorez cet email.";

  return {
    subject: "Votre code de connexion",
    title: "Code de connexion",
    preheader: "Votre code de connexion SwiftGoma.",
    html:
      paragraph(greeting) +
      paragraph(intro) +
      code(value) +
      paragraph(expiry) +
      note(warning),
    text: [greeting, intro, value, expiry, warning].join("\n\n"),
  };
}

module.exports = loginCodeTemplate;
