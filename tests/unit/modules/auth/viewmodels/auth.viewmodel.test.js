const userViewModel = require("../../../../../src/modules/users/viewmodels/user.viewmodel");
const sessionViewModel = require("../../../../../src/modules/sessions/viewmodels/session.viewmodel");
const securityEventViewModel = require("../../../../../src/modules/security/viewmodels/securityEvent.viewmodel");
const emailCodeViewModel = require("../../../../../src/modules/auth/viewmodels/emailCode.viewmodel");
const authViewModel = require("../../../../../src/modules/auth/viewmodels/auth.viewmodel");
const loginAlertViewModel = require("../../../../../src/modules/auth/viewmodels/loginAlert.viewmodel");
const actionTokenViewModel = require("../../../../../src/modules/security/viewmodels/actionToken.viewmodel");

const adultBirthDate = "1995-06-15";
const device = { id: "device-123456", name: "Pixel", platform: "android" };

beforeEach(() => {
  vi.spyOn(securityEventViewModel, "record").mockResolvedValue();
  vi.spyOn(emailCodeViewModel, "assertCanSend").mockResolvedValue();
});

describe("checkDateOfBirth", () => {
  const now = new Date("2026-12-14T00:00:00Z");

  it("accepts someone who turns 18 today", () => {
    expect(authViewModel.checkDateOfBirth("2008-12-14", now)).toEqual(
      new Date("2008-12-14T00:00:00Z"),
    );
  });

  it("refuses someone who turns 18 tomorrow", () => {
    expect(() => authViewModel.checkDateOfBirth("2008-12-15", now)).toThrow(
      expect.objectContaining({ code: "UNDERAGE" }),
    );
  });

  it("refuses an impossible age", () => {
    expect(() => authViewModel.checkDateOfBirth("1800-01-01", now)).toThrow(
      expect.objectContaining({ code: "VALIDATION_FAILED" }),
    );
  });
});

describe("register", () => {
  it("creates a pending user with consents and sends a verification code", async () => {
    vi.spyOn(userViewModel, "findByEmail").mockResolvedValue(null);
    const create = vi
      .spyOn(userViewModel, "createPendingUser")
      .mockResolvedValue({ id: "u1", name: "Gael" });
    const issue = vi.spyOn(emailCodeViewModel, "issueCode").mockResolvedValue();

    await authViewModel.register({
      name: "Gael",
      email: " Gael@Example.com ",
      dateOfBirth: adultBirthDate,
      app: "buyer",
    });

    const created = create.mock.calls[0][0];
    expect(created).toMatchObject({
      email: "gael@example.com",
      role: "buyer",
      app: "buyer",
    });
    expect(created.consents.map((c) => c.document)).toEqual([
      "terms",
      "privacy",
    ]);
    expect(issue).toHaveBeenCalledWith(
      expect.objectContaining({ purpose: "verify_email" }),
    );
  });

  it("does nothing visible for an already verified email", async () => {
    vi.spyOn(userViewModel, "findByEmail").mockResolvedValue({
      id: "u1",
      emailVerifiedAt: new Date(),
    });
    const create = vi.spyOn(userViewModel, "createPendingUser");
    const issue = vi.spyOn(emailCodeViewModel, "issueCode");

    await expect(
      authViewModel.register({
        name: "X",
        email: "taken@example.com",
        dateOfBirth: adultBirthDate,
        app: "buyer",
      }),
    ).resolves.toBeUndefined();
    expect(create).not.toHaveBeenCalled();
    expect(issue).not.toHaveBeenCalled();
  });

  it("refuses self sign-up from the rider app", async () => {
    await expect(
      authViewModel.register({
        name: "X",
        email: "r@example.com",
        dateOfBirth: adultBirthDate,
        app: "rider",
      }),
    ).rejects.toMatchObject({ code: "SIGNUP_NOT_ALLOWED" });
  });
});

describe("verifyLoginCode", () => {
  const activeBuyer = {
    id: "u1",
    role: "buyer",
    status: "active",
    emailVerifiedAt: new Date(),
    deletedAt: null,
  };

  it("opens a session for the right code", async () => {
    vi.spyOn(userViewModel, "findByEmail").mockResolvedValue(activeBuyer);
    vi.spyOn(emailCodeViewModel, "verifyCode").mockResolvedValue(true);
    vi.spyOn(userViewModel, "recordLogin").mockResolvedValue();
    const createSession = vi
      .spyOn(sessionViewModel, "createSession")
      .mockResolvedValue({ sessionId: "s1" });

    await authViewModel.verifyLoginCode({
      email: "b@example.com",
      code: "123456",
      app: "buyer",
      device,
      clientType: "mobile",
    });

    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        user: activeBuyer,
        authMethod: "email_code",
        clientType: "mobile",
      }),
    );
  });

  it("gives the same error for an unknown email and a wrong code", async () => {
    vi.spyOn(userViewModel, "findByEmail")
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(activeBuyer);
    vi.spyOn(emailCodeViewModel, "verifyCode").mockResolvedValue(false);

    const input = {
      email: "x@example.com",
      code: "000000",
      app: "buyer",
      device,
      clientType: "web",
    };
    await expect(authViewModel.verifyLoginCode(input)).rejects.toMatchObject({
      code: "INVALID_CODE",
    });
    await expect(authViewModel.verifyLoginCode(input)).rejects.toMatchObject({
      code: "INVALID_CODE",
    });
  });

  it("blocks a suspended account with its reason", async () => {
    vi.spyOn(userViewModel, "findByEmail").mockResolvedValue({
      ...activeBuyer,
      status: "suspended",
      statusReason: "Fraude",
    });
    vi.spyOn(emailCodeViewModel, "verifyCode").mockResolvedValue(true);

    await expect(
      authViewModel.verifyLoginCode({
        email: "b@example.com",
        code: "123456",
        app: "buyer",
        device,
        clientType: "web",
      }),
    ).rejects.toMatchObject({
      code: "ACCOUNT_SUSPENDED",
      details: { reason: "Fraude" },
    });
  });

  it("refuses a seller account in the buyer app", async () => {
    vi.spyOn(userViewModel, "findByEmail").mockResolvedValue({
      ...activeBuyer,
      role: "seller",
    });
    vi.spyOn(emailCodeViewModel, "verifyCode").mockResolvedValue(true);

    await expect(
      authViewModel.verifyLoginCode({
        email: "s@example.com",
        code: "123456",
        app: "buyer",
        device,
        clientType: "web",
      }),
    ).rejects.toMatchObject({ code: "ACCOUNT_APP_MISMATCH" });
  });
});

describe("new-device alert on login", () => {
  const activeBuyer = {
    id: "u1",
    role: "buyer",
    status: "active",
    emailVerifiedAt: new Date(),
    deletedAt: null,
  };
  const input = {
    email: "b@example.com",
    code: "123456",
    app: "buyer",
    device,
    clientType: "mobile",
  };

  beforeEach(() => {
    vi.spyOn(userViewModel, "findByEmail").mockResolvedValue(activeBuyer);
    vi.spyOn(emailCodeViewModel, "verifyCode").mockResolvedValue(true);
    vi.spyOn(userViewModel, "recordLogin").mockResolvedValue();
  });

  it("alerts when the device is new to the account", async () => {
    const saved = { id: "d1", name: "Pixel" };
    vi.spyOn(sessionViewModel, "createSession").mockResolvedValue({
      isNewDevice: true,
      device: saved,
    });
    const alert = vi
      .spyOn(loginAlertViewModel, "sendNewDeviceAlert")
      .mockResolvedValue();

    await authViewModel.verifyLoginCode(input);

    expect(alert).toHaveBeenCalledWith(
      expect.objectContaining({ user: activeBuyer, device: saved }),
    );
  });

  it("does not alert for a known device", async () => {
    vi.spyOn(sessionViewModel, "createSession").mockResolvedValue({
      isNewDevice: false,
      device: {},
    });
    const alert = vi.spyOn(loginAlertViewModel, "sendNewDeviceAlert");

    await authViewModel.verifyLoginCode(input);

    expect(alert).not.toHaveBeenCalled();
  });
});

describe("reportNotMe", () => {
  const token = "t".repeat(43);

  it("signs out everywhere, locks the account and sends the notice", async () => {
    vi.spyOn(actionTokenViewModel, "consume").mockResolvedValue({
      userId: "u1",
      metadata: { deviceId: "d1" },
    });
    vi.spyOn(userViewModel, "getById").mockResolvedValue({
      id: "u1",
      deletedAt: null,
      status: "active",
    });
    const revokeAll = vi
      .spyOn(sessionViewModel, "revokeAllSessions")
      .mockResolvedValue(3);
    const lock = vi
      .spyOn(userViewModel, "lockForSecurity")
      .mockResolvedValue({ id: "u1", status: "suspended" });
    const notice = vi
      .spyOn(loginAlertViewModel, "sendAccountLockedNotice")
      .mockResolvedValue();

    await authViewModel.reportNotMe({ token });

    expect(revokeAll).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "u1", reason: "security_lock" }),
    );
    expect(lock).toHaveBeenCalled();
    expect(notice).toHaveBeenCalledWith({
      user: { id: "u1", status: "suspended" },
    });
  });

  it("refuses an invalid or used link", async () => {
    vi.spyOn(actionTokenViewModel, "consume").mockResolvedValue(null);

    await expect(authViewModel.reportNotMe({ token })).rejects.toMatchObject({
      code: "INVALID_ACTION_TOKEN",
    });
  });
});