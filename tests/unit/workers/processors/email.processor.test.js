const { UnrecoverableError } = require("bullmq");
const emailService = require("../../../../src/services/email/email.service");
const emailProcessor = require("../../../../src/workers/processors/email.processor");

const job = (data) => ({ data });

describe("email processor", () => {
  it("sends the email", async () => {
    const send = vi
      .spyOn(emailService, "sendEmailNow")
      .mockResolvedValue({ messageId: "m1" });

    await expect(
      emailProcessor.send(job({ to: "a@b.co", template: "test" })),
    ).resolves.toEqual({ messageId: "m1" });
    expect(send).toHaveBeenCalledWith({ to: "a@b.co", template: "test" });
  });

  it("stops retrying on a permanent SMTP rejection", async () => {
    vi.spyOn(emailService, "sendEmailNow").mockRejectedValue(
      Object.assign(new Error("550 mailbox unavailable"), { permanent: true }),
    );

    await expect(
      emailProcessor.send(job({ to: "a@b.co", template: "test" })),
    ).rejects.toBeInstanceOf(UnrecoverableError);
  });

  it("lets BullMQ retry temporary failures", async () => {
    const err = Object.assign(new Error("timeout"), { code: "ETIMEDOUT" });
    vi.spyOn(emailService, "sendEmailNow").mockRejectedValue(err);

    await expect(
      emailProcessor.send(job({ to: "a@b.co", template: "test" })),
    ).rejects.toBe(err);
  });

  it("fails an unknown template without retrying", async () => {
    await expect(
      emailProcessor.send(job({ to: "a@b.co", template: "nope" })),
    ).rejects.toBeInstanceOf(UnrecoverableError);
  });
});
