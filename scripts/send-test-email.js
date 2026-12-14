const emailService = require("../src/services/email/email.service");
const emailTransport = require("../src/services/email/email.transport");

async function main() {
  const to = process.argv[2];
  if (!to) {
    console.error("Usage: npm run email:test -- you@example.com");
    process.exit(1);
  }

  await emailTransport.verifyTransport();
  const { messageId } = await emailService.sendEmailNow({
    to,
    template: "test",
    data: { name: "Test" },
  });
  console.log(`Sent to ${to} (messageId: ${messageId})`);
}

main()
  .catch((err) => {
    console.error("Test email failed:", err.message);
    process.exitCode = 1;
  })
  .finally(() => emailTransport.closeTransport());
