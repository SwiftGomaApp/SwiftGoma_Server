const passwordHashService = require("../../../../../src/modules/auth/services/passwordHash.service");

describe("password hash service", () => {
  it("verifies the right password only", async () => {
    const hash = await passwordHashService.hash("un cheval vert");

    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(await passwordHashService.verify(hash, "un cheval vert")).toBe(true);
    expect(await passwordHashService.verify(hash, "un cheval bleu")).toBe(
      false,
    );
  });

  it("accepts the same accented password from another keyboard", async () => {
    const hash = await passwordHashService.hash("\u00e9l\u00e9phant rose");
    expect(
      await passwordHashService.verify(hash, "e\u0301le\u0301phant rose"),
    ).toBe(true);
  });

  it("returns false without a stored hash", async () => {
    expect(await passwordHashService.verify(null, "whatever")).toBe(false);
  });
});
