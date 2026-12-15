const crypto = require("node:crypto");
const breachedPasswordService = require("../../../../../src/modules/auth/services/breachedPassword.service");

const password = "un cheval vert";
const sha1 = crypto
  .createHash("sha1")
  .update(password)
  .digest("hex")
  .toUpperCase();

function mockRange(body, status = 200) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(body, { status }));
}

describe("breached password service", () => {
  it("finds a breached password and sends only 5 characters of its hash", async () => {
    const fetchSpy = mockRange(`${"0".repeat(35)}:3\r\n${sha1.slice(5)}:12`);

    expect(await breachedPasswordService.isBreached(password)).toBe(true);
    expect(fetchSpy.mock.calls[0][0]).toBe(
      `https://api.pwnedpasswords.com/range/${sha1.slice(0, 5)}`,
    );
  });

  it("ignores padding lines (count 0)", async () => {
    mockRange(`${sha1.slice(5)}:0`);
    expect(await breachedPasswordService.isBreached(password)).toBe(false);
  });

  it("accepts the password when the service is down", async () => {
    mockRange("", 503);
    expect(await breachedPasswordService.isBreached(password)).toBe(false);
  });
});
