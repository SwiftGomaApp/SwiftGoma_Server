const crypto = require("node:crypto");
const { promisify } = require("node:util");

const argon2 = promisify(crypto.argon2);

const PARAMS = Object.freeze({ memory: 19456, passes: 2, parallelism: 1 });
const SALT_BYTES = 16;
const HASH_BYTES = 32;

const HASH_PATTERN =
  /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

const DUMMY_HASH = `$argon2id$v=19$m=19456,t=2,p=1$${"A".repeat(22)}$${"A".repeat(43)}`;

function toBase64(buffer) {
  return buffer.toString("base64").replace(/=+$/, "");
}

function derive(password, { salt, tagLength, ...params }) {
  return argon2("argon2id", {
    message: password.normalize("NFKC"),
    nonce: salt,
    tagLength,
    ...params,
  });
}

async function hash(password) {
  const salt = crypto.randomBytes(SALT_BYTES);
  const key = await derive(password, {
    ...PARAMS,
    salt,
    tagLength: HASH_BYTES,
  });
  const { memory, passes, parallelism } = PARAMS;
  return `$argon2id$v=19$m=${memory},t=${passes},p=${parallelism}$${toBase64(salt)}$${toBase64(key)}`;
}

async function verify(storedHash, password) {
  const match = HASH_PATTERN.exec(storedHash || DUMMY_HASH);
  if (!match) return false;

  const [, memory, passes, parallelism, salt, key] = match;
  const expected = Buffer.from(key, "base64");
  const actual = await derive(password, {
    memory: Number(memory),
    passes: Number(passes),
    parallelism: Number(parallelism),
    salt: Buffer.from(salt, "base64"),
    tagLength: expected.length,
  });
  return crypto.timingSafeEqual(actual, expected) && Boolean(storedHash);
}

module.exports = { hash, verify };
