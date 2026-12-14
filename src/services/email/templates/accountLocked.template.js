const { paragraph, button, note } = require("../email.components");

function accountLockedTemplate({ name, helpUrl }) {
  const greeting = name ? `Bonjour ${name},` : "Bonjour,";
  const intro =
    "Suite à votre signalement, votre compte SwiftGoma a été verrouillé et tous vos appareils ont été déconnectés.";
  const next = "Pour récupérer votre compte, contactez notre support.";
  const warning =
    "Si vous n'êtes pas à l'origine de ce signalement, contactez aussi le support.";

  return {
    subject: "Votre compte a été verrouillé",
    title: "Compte verrouillé",
    preheader: "Tous vos appareils ont été déconnectés.",
    html:
      paragraph(greeting) +
      paragraph(intro) +
      paragraph(next) +
      button({ label: "Contacter le support", url: helpUrl }) +
      note(warning),
    text: [greeting, intro, next, helpUrl, warning].join("\n\n"),
  };
}

module.exports = accountLockedTemplate;
