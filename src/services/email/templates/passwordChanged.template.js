const { paragraph, button, note } = require("../email.components");

function passwordChangedTemplate({ name, notMeUrl, validDays }) {
  const greeting = name ? `Bonjour ${name},` : "Bonjour,";
  const intro =
    "Le mot de passe de votre compte SwiftGoma vient d'être modifié. Vos autres appareils ont été déconnectés.";
  const ok = "Si c'était vous, vous n'avez rien à faire.";
  const notMe =
    "Si ce n'était pas vous, cliquez sur le bouton ci-dessous : tous vos appareils seront déconnectés et votre compte sera verrouillé.";
  const validity = `Ce lien est valable ${validDays} jours. Ne le transférez à personne.`;

  return {
    subject: "Votre mot de passe a été modifié",
    title: "Mot de passe modifié",
    preheader: "Le mot de passe de votre compte vient d'être modifié.",
    html:
      paragraph(greeting) +
      paragraph(intro) +
      paragraph(ok) +
      paragraph(notMe) +
      button({ label: "Ce n'était pas moi", url: notMeUrl }) +
      note(validity),
    text: [greeting, intro, ok, notMe, notMeUrl, validity].join("\n\n"),
  };
}

module.exports = passwordChangedTemplate;
