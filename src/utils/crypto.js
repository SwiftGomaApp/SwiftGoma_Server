const crypto = require("node:crypto");

function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("base64url");
}

function randomDigits(length) {
  return String(crypto.randomInt(0, 10 ** length)).padStart(length, "0");
}

function sha256Hex(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function hmacSha256Hex(key, value) {
  return crypto.createHmac("sha256", key).update(value).digest("hex");
}

function safeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  if (left.length === 0 || left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

module.exports = {
  randomToken,
  randomDigits,
  sha256Hex,
  hmacSha256Hex,
  safeEqualHex,
};
