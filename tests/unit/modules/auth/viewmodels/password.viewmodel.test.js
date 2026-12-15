const userViewModel = require("../../../../../src/modules/users/viewmodels/user.viewmodel");
const sessionViewModel = require("../../../../../src/modules/sessions/viewmodels/session.viewmodel");
const securityEventViewModel = require("../../../../../src/modules/security/viewmodels/securityEvent.viewmodel");
const passwordModel = require("../../../../../src/modules/auth/models/password.model");
const passwordHashService = require("../../../../../src/modules/auth/services/passwordHash.service");
const breachedPasswordService = require("../../../../../src/modules/auth/services/breachedPassword.service");
const emailCodeViewModel = require("../../../../../src/modules/auth/viewmodels/emailCode.viewmodel");
const loginAlertViewModel = require("../../../../../src/modules/auth/viewmodels/loginAlert.viewmodel");
const passwordLockoutViewModel = require("../../../../../src/modules/auth/viewmodels/passwordLockout.viewmodel");
const passwordViewModel = require("../../../../../src/modules/auth/viewmodels/password.viewmodel");

const user = {
  id: "u1",
  email: "marie.k@example.com",
  role: "buyer",
  status: "active",
  emailVerifiedAt: new Date(),
  deletedAt: null,
};
const newPassword = "un cheval vert";

let save;
let breached;
let notice;

beforeEach(() => {
  vi.spyOn(securityEventViewModel, "record").mockResolvedValue();
  vi.spyOn(passwordHashService, "hash").mockResolvedValue("hashed");
  vi.spyOn(passwordLockoutViewModel, "clear").mockResolvedValue();
  vi.spyOn(emailCodeViewModel, "assertCanSend").mockResolvedValue();
  save = vi.spyOn(passwordModel, "save").mockResolvedValue();
  breached = vi
    .spyOn(breachedPasswordService, "isBreached")
    .mockResolvedValue(false);
  notice = vi
    .spyOn(loginAlertViewModel, "sendPasswordChangedNotice")
    .mockResolvedValue();
});

describe("assertAcceptable", () => {
  it.each(["Marie.K@example.com", "marie.k", "Password123", "aaaaaaaaaa"])(
    "refuses %s",
    async (password) => {
      await expect(
        passwordViewModel.assertAcceptable({ password, email: user.email }),
      ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    },
  );

  it("refuses a breached password and accepts a good one", async () => {
    const input = { password: newPassword, email: user.email };
    await expect(
      passwordViewModel.assertAcceptable(input),
    ).resolves.toBeUndefined();

    breached.mockResolvedValue(true);
    await expect(
      passwordViewModel.assertAcceptable(input),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });
});

describe("changePassword", () => {
  it("saves the hash, keeps this session and signs out the others", async () => {
    vi.spyOn(userViewModel, "getProfile").mockResolvedValue(user);
    const revokeOthers = vi
      .spyOn(sessionViewModel, "revokeOtherSessions")
      .mockResolvedValue(2);

    await passwordViewModel.changePassword({
      userId: "u1",
      newPassword,
      currentSessionId: "s1",
    });

    expect(save).toHaveBeenCalledWith("u1", "hashed");
    expect(revokeOthers).toHaveBeenCalledWith(
      expect.objectContaining({
        currentSessionId: "s1",
        reason: "password_changed",
      }),
    );
    expect(notice).toHaveBeenCalledWith({ user });
  });
});

describe("requestPasswordReset", () => {
  it("sends a code to an eligible account only", async () => {
    const find = vi.spyOn(userViewModel, "findByEmail");
    const issue = vi.spyOn(emailCodeViewModel, "issueCode").mockResolvedValue();

    for (const other of [
      null,
      { ...user, role: "admin" },
      { ...user, status: "suspended" },
      { ...user, emailVerifiedAt: null },
    ]) {
      find.mockResolvedValue(other);
      await passwordViewModel.requestPasswordReset({ email: user.email });
    }
    expect(issue).not.toHaveBeenCalled();

    find.mockResolvedValue(user);
    await passwordViewModel.requestPasswordReset({ email: user.email });
    expect(issue).toHaveBeenCalledWith(
      expect.objectContaining({ user, purpose: "password_reset" }),
    );
  });
});

describe("resetPassword", () => {
  const input = { email: user.email, code: "123456", newPassword };

  it("saves the password and signs out everywhere", async () => {
    vi.spyOn(userViewModel, "findByEmail").mockResolvedValue(user);
    vi.spyOn(emailCodeViewModel, "verifyCode").mockResolvedValue(true);
    const revokeAll = vi
      .spyOn(sessionViewModel, "revokeAllSessions")
      .mockResolvedValue(3);

    await passwordViewModel.resetPassword(input);

    expect(save).toHaveBeenCalledWith("u1", "hashed");
    expect(revokeAll).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "u1", reason: "password_reset" }),
    );
  });

  it("gives the same error for an unknown email and a wrong code", async () => {
    vi.spyOn(emailCodeViewModel, "verifyCode").mockResolvedValue(false);
    const find = vi.spyOn(userViewModel, "findByEmail");

    for (const found of [null, user]) {
      find.mockResolvedValue(found);
      await expect(
        passwordViewModel.resetPassword(input),
      ).rejects.toMatchObject({ code: "INVALID_CODE" });
    }
    expect(save).not.toHaveBeenCalled();
  });

  it("does not use up the code when the password is refused", async () => {
    const verify = vi.spyOn(emailCodeViewModel, "verifyCode");

    await expect(
      passwordViewModel.resetPassword({ ...input, newPassword: "password123" }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    expect(verify).not.toHaveBeenCalled();
  });
});
