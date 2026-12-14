function presentCodeSent() {
  return {
    success: true,
    data: {
      message:
        "Si cette adresse peut être utilisée, un code vient d'y être envoyé.",
    },
  };
}

module.exports = { presentCodeSent };
