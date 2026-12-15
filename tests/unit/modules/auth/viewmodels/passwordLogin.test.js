const userViewModel = require("../../../../../src/modules/users/viewmodels/user.viewmodel");
const sessionViewModel = require("../../../../../src/modules/sessions/viewmodels/session.viewmodel");
const securityEventViewModel = require("../../../../../src/modules/security/viewmodels/securityEvent.viewmodel");
const passwordViewModel = require("../../../../../src/modules/auth/viewmodels/password.viewmodel");
const passwordLockoutViewModel = require("../../../../../src/modules/auth/viewmodels/passwordLockout.viewmodel");
const authViewModel = require("../../../../../src/modules/auth/viewmodels/auth.viewmodel");

const user = {
  id: "u1",
  role: "buyer",
  status: "active",
  emailVerifiedAt: new Date(),
  deletedAt: null,
};
const input = {
  email: " B@example.com ",
  password: "un cheval vert",
  app: "buyer",
  device: { id: "device-123456", name: "Pixel", platform: "android" },
  clientType: "mobile",
};

let begin;
let clear;
let find;
let verify;
let createSession;

beforeEach(() => {
  vi.spyOn(securityEventViewModel, "record").mockResolvedValue();
  vi.spyOn(userViewModel, "recordLogin").mockResolvedValue();
  begin = vi
    .spyOn(passwordLockoutViewModel, "beginAttempt")
    .mockResolvedValue({ lockMs: 0 });
  clear = vi.spyOn(passwordLockoutViewModel, "clear").mockResolvedValue();
  find = vi.spyOn(userViewModel, "findByEmail").mockResolvedValue(user);
  verify = vi
    .spyOn(passwordViewModel, "verifyPassword")
    .mockResolvedValue(true);
  createSession = vi
    .spyOn(sessionViewModel, "createSession")
    .mockResolvedValue({ sessionId: "s1", isNewDevice: false });
});

describe("loginWithPassword", () => {
  it("opens a session and clears the failures", async () => {
    await authViewModel.loginWithPassword(input);

    expect(begin).toHaveBeenCalledWith({
      email: "b@example.com",
      deviceId: "device-123456",
    });
    expect(clear).toHaveBeenCalled();
    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({ user, authMethod: "password" }),
    );
  });

  it("gives the same error for an unknown email and a wrong password", async () => {
    verify.mockResolvedValue(false);
    for (const found of [null, user]) {
      find.mockResolvedValue(found);
      await expect(
        authViewModel.loginWithPassword(input),
      ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    }
    expect(clear).not.toHaveBeenCalled();
  });

  it("never checks the real password of an admin account", async () => {
    find.mockResolvedValue({ ...user, role: "admin" });
    verify.mockResolvedValue(false);

    await expect(authViewModel.loginWithPassword(input)).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    expect(verify).toHaveBeenCalledWith(
      expect.objectContaining({ userId: null }),
    );
  });

  it("reports the lockout on the failure that triggers it", async () => {
    begin.mockResolvedValue({ lockMs: 900000 });
    verify.mockResolvedValue(false);

    await expect(authViewModel.loginWithPassword(input)).rejects.toMatchObject({
      code: "PASSWORD_LOGIN_LOCKED",
      details: { retryAfterSeconds: 900 },
    });
  });

  it("blocks a suspended account after the right password", async () => {
    find.mockResolvedValue({ ...user, status: "suspended" });

    await expect(authViewModel.loginWithPassword(input)).rejects.toMatchObject({
      code: "ACCOUNT_SUSPENDED",
    });
    expect(createSession).not.toHaveBeenCalled();
  });
});
