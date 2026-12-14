function presentCodeSent() {
  return {
    success: true,
    data: {
      message:
        "Si cette adresse peut être utilisée, un code vient d'y être envoyé.",
    },
  };
}

function presentAccountLocked() {
  return {
    success: true,
    data: {
      message:
        "Votre compte est verrouillé et tous vos appareils ont été déconnectés. Contactez le support pour le récupérer.",
    },
  };
}

module.exports = { presentCodeSent, presentAccountLocked };
