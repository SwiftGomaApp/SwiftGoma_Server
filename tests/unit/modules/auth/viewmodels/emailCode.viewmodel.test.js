const emailService = require("../../../../../src/services/email/email.service");
const emailCodeModel = require("../../../../../src/modules/auth/models/emailCode.model");
const emailCodeViewModel = require("../../../../../src/modules/auth/viewmodels/emailCode.viewmodel");

const user = { id: "user-1", name: "Gael", email: "gael@example.com" };
const purpose = "login";

describe("email code viewmodel", () => {
  describe("issueCode", () => {
    it("stores only a hash and emails the code", async () => {
      vi.spyOn(emailCodeModel, "invalidateActive").mockResolvedValue({
        count: 0,
      });
      const create = vi.spyOn(emailCodeModel, "create").mockResolvedValue({});
      const queue = vi
        .spyOn(emailService, "queueEmail")
        .mockResolvedValue({ jobId: "1" });

      await emailCodeViewModel.issueCode({ user, purpose });

      const sentCode = queue.mock.calls[0][0].data.code;
      expect(sentCode).toMatch(/^\d{6}$/);
      expect(queue.mock.calls[0][0]).toMatchObject({
        to: user.email,
        template: "loginCode",
      });

      const stored = create.mock.calls[0][0];
      expect(stored.codeHash).not.toContain(sentCode);
      expect(stored.codeHash).toBe(
        emailCodeViewModel.hashCode({
          userId: user.id,
          purpose,
          code: sentCode,
        }),
      );
    });
  });

  describe("verifyCode", () => {
    const codeHash = () =>
      emailCodeViewModel.hashCode({ userId: user.id, purpose, code: "123456" });

    it("accepts the right code once", async () => {
      vi.spyOn(emailCodeModel, "findLatestActive").mockResolvedValue({
        id: "c1",
        attempts: 0,
        codeHash: codeHash(),
      });
      const consume = vi
        .spyOn(emailCodeModel, "consume")
        .mockResolvedValue({ count: 1 });

      await expect(
        emailCodeViewModel.verifyCode({ user, purpose, code: "123456" }),
      ).resolves.toBe(true);
      expect(consume).toHaveBeenCalledWith("c1");
    });

    it("counts a wrong attempt", async () => {
      vi.spyOn(emailCodeModel, "findLatestActive").mockResolvedValue({
        id: "c1",
        attempts: 0,
        codeHash: codeHash(),
      });
      const increment = vi
        .spyOn(emailCodeModel, "incrementAttempts")
        .mockResolvedValue({ attempts: 1 });

      await expect(
        emailCodeViewModel.verifyCode({ user, purpose, code: "000000" }),
      ).resolves.toBe(false);
      expect(increment).toHaveBeenCalledWith("c1");
    });

    it("kills the code after the 5th wrong attempt", async () => {
      vi.spyOn(emailCodeModel, "findLatestActive").mockResolvedValue({
        id: "c1",
        attempts: 4,
        codeHash: codeHash(),
      });
      vi.spyOn(emailCodeModel, "incrementAttempts").mockResolvedValue({
        attempts: 5,
      });
      const consume = vi
        .spyOn(emailCodeModel, "consume")
        .mockResolvedValue({ count: 1 });

      await expect(
        emailCodeViewModel.verifyCode({ user, purpose, code: "000000" }),
      ).resolves.toBe(false);
      expect(consume).toHaveBeenCalledWith("c1");
    });

    it("refuses even the right code once attempts are used up", async () => {
      vi.spyOn(emailCodeModel, "findLatestActive").mockResolvedValue({
        id: "c1",
        attempts: 5,
        codeHash: codeHash(),
      });
      vi.spyOn(emailCodeModel, "consume").mockResolvedValue({ count: 1 });

      await expect(
        emailCodeViewModel.verifyCode({ user, purpose, code: "123456" }),
      ).resolves.toBe(false);
    });

    it("returns false when there is no active code", async () => {
      vi.spyOn(emailCodeModel, "findLatestActive").mockResolvedValue(null);

      await expect(
        emailCodeViewModel.verifyCode({ user, purpose, code: "123456" }),
      ).resolves.toBe(false);
    });
  });
});
