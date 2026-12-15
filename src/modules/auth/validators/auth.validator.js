const { z } = require("../../../validators/zod");
const { CLIENT_APPS, PLATFORMS } = require("../../../config/constants");

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const code = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Le code doit contenir 6 chiffres.");
const app = z.enum([CLIENT_APPS.BUYER, CLIENT_APPS.SELLER, CLIENT_APPS.RIDER]);

const device = z.object({
  id: z.string().trim().min(8).max(128),
  name: z.string().trim().min(1).max(100),
  platform: z.enum([PLATFORMS.ANDROID, PLATFORMS.IOS, PLATFORMS.WEB]),
  appVersion: z.string().trim().max(32).optional(),
});

const newPassword = z
  .string()
  .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
  .max(64, "Le mot de passe doit contenir au plus 64 caractères.");

const registerBody = z.object({
  name: z.string().trim().min(2).max(100),
  email,
  dateOfBirth: z.iso.date(),
  app,
  acceptTerms: z.literal(
    true,
    "Vous devez accepter les conditions d'utilisation.",
  ),
});

const emailBody = z.object({ email });
const notMeBody = z.object({
  token: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{43}$/, "Lien invalide."),
});

const verifyCodeBody = z.object({ email, code, app, device });

const passwordLoginBody = z.object({
  email,
  password: z.string().min(1).max(64),
  app,
  device,
});
const resetPasswordBody = z.object({ email, code, newPassword });
const changePasswordBody = z.object({ newPassword });

module.exports = {
  registerBody,
  emailBody,
  verifyCodeBody,
  notMeBody,
  passwordLoginBody,
  resetPasswordBody,
  changePasswordBody,
};
