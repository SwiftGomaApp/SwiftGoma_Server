const { paragraph, button, note } = require("../email.components");

const PLATFORM_LABELS = Object.freeze({
  android: "Android",
  ios: "iOS",
  web: "Navigateur web",
});

const APP_LABELS = Object.freeze({
  buyer: "SwiftGoma",
  seller: "SwiftGoma Vendeur",
  rider: "SwiftGoma Livreur",
  backoffice: "SwiftGoma Admin",
});

// Goma is on Central Africa Time (UTC+2), same zone as Lubumbashi
const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Africa/Lubumbashi",
});

function newDeviceAlertTemplate({
  name,
  deviceName,
  platform,
  app,
  ip,
  occurredAt,
  notMeUrl,
  validDays,
}) {
  const greeting = name ? `Bonjour ${name},` : "Bonjour,";
  const intro =
    "Une nouvelle connexion à votre compte SwiftGoma vient d'avoir lieu :";
  const details = [
    `Appareil : ${deviceName} (${PLATFORM_LABELS[platform] || platform})`,
    `Application : ${APP_LABELS[app] || app}`,
    `Date : ${dateFormatter.format(new Date(occurredAt))} (heure de Goma)`,
    ...(ip ? [`Adresse IP : ${ip}`] : []),
  ];
  const ok = "Si c'était vous, vous n'avez rien à faire.";
  const notMe =
    "Si ce n'était pas vous, cliquez sur le bouton ci-dessous : tous vos appareils seront déconnectés et votre compte sera verrouillé.";
  const validity = `Ce lien est valable ${validDays} jours. Ne le transférez à personne.`;

  return {
    subject: "Nouvelle connexion à votre compte",
    title: "Nouvelle connexion",
    preheader: `Connexion depuis ${deviceName}.`,
    html:
      paragraph(greeting) +
      paragraph(intro) +
      details.map(paragraph).join("") +
      paragraph(ok) +
      paragraph(notMe) +
      button({ label: "Ce n'était pas moi", url: notMeUrl }) +
      note(validity),
    text: [
      greeting,
      intro,
      details.join("\n"),
      ok,
      notMe,
      notMeUrl,
      validity,
    ].join("\n\n"),
  };
}

module.exports = newDeviceAlertTemplate;
