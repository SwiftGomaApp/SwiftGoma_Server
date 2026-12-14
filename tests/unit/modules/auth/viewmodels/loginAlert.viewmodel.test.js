const emailService = require("../../../../../src/services/email/email.service");
const actionTokenViewModel = require("../../../../../src/modules/security/viewmodels/actionToken.viewmodel");
const loginAlertViewModel = require("../../../../../src/modules/auth/viewmodels/loginAlert.viewmodel");

const user = { id: "u1", name: "Gael", email: "gael@example.com" };
const device = { id: "d1", name: "Pixel 8", platform: "android", app: "buyer" };

describe("login alert viewmodel", () => {
  it("queues the new-device email with a not-me link in the fragment", async () => {
    const issue = vi
      .spyOn(actionTokenViewModel, "issue")
      .mockResolvedValue("x".repeat(43));
    const queue = vi
      .spyOn(emailService, "queueEmail")
      .mockResolvedValue({ jobId: "1" });

    await loginAlertViewModel.sendNewDeviceAlert({
      user,
      device,
      context: { ip: "1.2.3.4" },
    });

    expect(issue).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "u1",
        purpose: "not_me",
        metadata: { deviceId: "d1" },
      }),
    );
    const job = queue.mock.calls[0][0];
    expect(job).toMatchObject({ to: user.email, template: "newDeviceAlert" });
    expect(job.data.notMeUrl).toMatch(
      /^https:\/\/.+\/security\/not-me#token=x{43}$/,
    );
    expect(job.data.ip).toBe("1.2.3.4");
  });

  it("never throws when sending fails", async () => {
    vi.spyOn(actionTokenViewModel, "issue").mockRejectedValue(
      new Error("db down"),
    );

    await expect(
      loginAlertViewModel.sendNewDeviceAlert({ user, device }),
    ).resolves.toBeUndefined();
  });
});
