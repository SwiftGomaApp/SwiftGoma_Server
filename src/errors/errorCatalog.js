const ERROR_CATALOG = {
  BAD_REQUEST: { status: 400, message: "Requête invalide." },
  VALIDATION_FAILED: {
    status: 400,
    message: "Certaines données sont invalides.",
  },
  INVALID_JSON: {
    status: 400,
    message: "Le corps de la requête n'est pas un JSON valide.",
  },
  INVALID_CLIENT_TYPE: {
    status: 400,
    message: "En-tête X-Client-Type invalide : utilisez « web » ou « mobile ».",
  },
  INVALID_APP_PLATFORM: {
    status: 400,
    message: "Plateforme de l'application invalide.",
  },
  INVALID_APP_VERSION: {
    status: 400,
    message: "Version de l'application invalide.",
  },
  APP_VERSION_REQUIRED: {
    status: 400,
    message: "La plateforme et la version de l'application sont requises.",
  },
  UNAUTHENTICATED: { status: 401, message: "Authentification requise." },
  FORBIDDEN: {
    status: 403,
    message: "Vous n'avez pas accès à cette ressource.",
  },
  CSRF_FAILED: {
    status: 403,
    message: "Requête refusée pour des raisons de sécurité.",
  },
  APP_UPDATE_REQUIRED: {
    status: 403,
    message: "Une mise à jour de l'application est nécessaire pour continuer.",
  },
  NOT_FOUND: { status: 404, message: "Ressource introuvable." },
  ROUTE_NOT_FOUND: { status: 404, message: "Route introuvable." },
  CONFLICT: { status: 409, message: "Cette ressource existe déjà." },
  API_VERSION_SUNSET: {
    status: 410,
    message:
      "Cette version de l'API n'est plus disponible. Mettez à jour l'application.",
  },
  PAYLOAD_TOO_LARGE: {
    status: 413,
    message: "La requête est trop volumineuse.",
  },
  UNSUPPORTED_MEDIA_TYPE: {
    status: 415,
    message: "Type de contenu non pris en charge.",
  },
  TOO_MANY_REQUESTS: {
    status: 429,
    message: "Trop de demandes. Réessayez plus tard.",
  },
  INTERNAL_ERROR: { status: 500, message: "Une erreur interne est survenue." },
  SERVICE_UNAVAILABLE: {
    status: 503,
    message: "Service temporairement indisponible.",
  },

  INVALID_CODE: { status: 400, message: "Code invalide ou expiré." },
  UNDERAGE: {
    status: 400,
    message: "Vous devez avoir au moins 18 ans pour créer un compte.",
  },
  ACCESS_TOKEN_EXPIRED: { status: 401, message: "Votre session a expiré." },
  INVALID_REFRESH_TOKEN: {
    status: 401,
    message: "Votre session a expiré. Reconnectez-vous.",
  },
  SIGNUP_NOT_ALLOWED: {
    status: 403,
    message: "L'inscription n'est pas disponible depuis cette application.",
  },
  ACCOUNT_APP_MISMATCH: {
    status: 403,
    message: "Ce compte ne peut pas se connecter à cette application.",
  },
  ACCOUNT_SUSPENDED: { status: 403, message: "Votre compte est suspendu." },
  ACCOUNT_BANNED: { status: 403, message: "Votre compte est bloqué." },
  EMAIL_CODE_LIMIT: {
    status: 429,
    message: "Trop de codes demandés. Réessayez dans une heure.",
  },
  INVALID_ACTION_TOKEN: {
    status: 400,
    message: "Ce lien est invalide ou a expiré.",
  },
  INVALID_CREDENTIALS: {
    status: 401,
    message: "Email ou mot de passe incorrect.",
  },
  PASSWORD_LOGIN_LOCKED: {
    status: 429,
    message:
      "Trop de tentatives. Réessayez plus tard ou connectez-vous avec un code reçu par email.",
  },
  REAUTH_REQUIRED: {
    status: 403,
    message: "Pour votre sécurité, reconnectez-vous pour continuer.",
  },
};

module.exports = ERROR_CATALOG;
