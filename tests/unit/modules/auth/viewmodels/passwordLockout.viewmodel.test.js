const passwordLockoutModel = require("../../../../../src/modules/auth/models/passwordLockout.model");
const passwordLockoutViewModel = require("../../../../../src/modules/auth/viewmodels/passwordLockout.viewmodel");

const subject = { email: "b@example.com", deviceId: "device-123456" };

describe("password lockout viewmodel", () => {
  it("counts the device and the account, without clear identifiers", async () => {
    const begin = vi
      .spyOn(passwordLockoutModel, "beginAttempt")
      .mockResolvedValue({ allowed: true, lockMs: 0 });

    await expect(
      passwordLockoutViewModel.beginAttempt(subject),
    ).resolves.toEqual({ lockMs: 0 });

    const subjects = begin.mock.calls.map(([value]) => value);
    expect(new Set(subjects).size).toBe(2);
    for (const value of subjects) expect(value).toMatch(/^[0-9a-f]{64}$/);
  });

  it("refuses a locked account with the remaining time", async () => {
    vi.spyOn(passwordLockoutModel, "beginAttempt")
      .mockResolvedValueOnce({ allowed: true, lockMs: 0 })
      .mockResolvedValueOnce({ allowed: false, lockMs: 90500 });

    await expect(
      passwordLockoutViewModel.beginAttempt(subject),
    ).rejects.toMatchObject({
      code: "PASSWORD_LOGIN_LOCKED",
      details: { retryAfterSeconds: 91 },
    });
  });
});
