const queues = require("../../../../src/queues");
const emailService = require("../../../../src/services/email/email.service");

describe("email service", () => {
  describe("queueEmail", () => {
    it("adds a send job to the email queue", async () => {
      const addJob = vi.spyOn(queues, "addJob").mockResolvedValue({ id: "1" });

      const result = await emailService.queueEmail({
        to: "user@example.com",
        template: "test",
        data: { name: "Gael" },
      });

      expect(result).toEqual({ jobId: "1" });
      expect(addJob).toHaveBeenCalledWith(
        "email",
        "send",
        { to: "user@example.com", template: "test", data: { name: "Gael" } },
        {},
      );
    });

    it("uses the idempotency key as job id", async () => {
      const addJob = vi
        .spyOn(queues, "addJob")
        .mockResolvedValue({ id: "email-abc" });

      await emailService.queueEmail({
        to: "user@example.com",
        template: "test",
        idempotencyKey: "abc",
      });

      expect(addJob.mock.calls[0][3]).toEqual({ jobId: "email-abc" });
    });

    it("rejects an unknown template or an invalid address", async () => {
      const addJob = vi.spyOn(queues, "addJob");

      await expect(
        emailService.queueEmail({ to: "user@example.com", template: "nope" }),
      ).rejects.toThrow(/unknown/);
      await expect(
        emailService.queueEmail({ to: "not-an-email", template: "test" }),
      ).rejects.toThrow(/recipient/);
      expect(addJob).not.toHaveBeenCalled();
    });
  });

  describe("sendEmailNow (log transport)", () => {
    it("renders and 'sends' without SMTP", async () => {
      const result = await emailService.sendEmailNow({
        to: "user@example.com",
        template: "test",
      });

      expect(result.messageId).toEqual(expect.any(String));
    });
  });
});
