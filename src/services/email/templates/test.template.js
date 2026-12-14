const { paragraph } = require("../email.components");

function testTemplate({ name } = {}) {
  const greeting = name ? `Bonjour ${name},` : "Bonjour,";
  const message =
    "Cet email confirme que l'envoi depuis le serveur SwiftGoma fonctionne.";

  return {
    subject: "Test d'envoi SwiftGoma",
    title: "Test d'envoi",
    preheader: "La configuration des emails fonctionne.",
    html: paragraph(greeting) + paragraph(message),
    text: [greeting, message].join("\n\n"),
  };
}

module.exports = testTemplate;
