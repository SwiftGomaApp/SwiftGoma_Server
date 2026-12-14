function maskEmail(email) {
  if (typeof email !== "string") return "***";
  const at = email.lastIndexOf("@");
  if (at < 1) return "***";
  return `${email.slice(0, Math.min(2, at))}***${email.slice(at)}`;
}

module.exports = maskEmail;
