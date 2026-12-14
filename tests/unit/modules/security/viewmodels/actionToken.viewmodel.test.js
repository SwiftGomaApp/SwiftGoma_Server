const actionTokenModel = require("../../../../../src/modules/security/models/actionToken.model");
const actionTokenViewModel = require("../../../../../src/modules/security/viewmodels/actionToken.viewmodel");
const { sha256Hex } = require("../../../../../src/utils/crypto");

const purpose = "not_me";

function record(token, extra = {}) {
  return {
    id: "t1",
    userId: "u1",
    purpose,
    tokenHash: sha256Hex(token),
    usedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    ...extra,
  };
}

describe("action token viewmodel", () => {
  it("stores only the hash of the issued token", async () => {
    const create = vi.spyOn(actionTokenModel, "create").mockResolvedValue({});

    const token = await actionTokenViewModel.issue({
      userId: "u1",
      purpose,
      ttlMs: 60_000,
    });

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(create.mock.calls[0][0].tokenHash).toBe(sha256Hex(token));
    expect(JSON.stringify(create.mock.calls[0][0])).not.toContain(token);
  });

  it("consumes a valid token once", async () => {
    const token = "a".repeat(43);
    vi.spyOn(actionTokenModel, "findByHash").mockResolvedValue(record(token));
    vi.spyOn(actionTokenModel, "markUsed").mockResolvedValue({ count: 1 });

    await expect(
      actionTokenViewModel.consume({ token, purpose }),
    ).resolves.toMatchObject({ id: "t1" });
  });

  it("refuses used, expired, wrong-purpose and malformed tokens", async () => {
    const token = "b".repeat(43);
    const find = vi.spyOn(actionTokenModel, "findByHash");

    find.mockResolvedValueOnce(record(token, { usedAt: new Date() }));
    await expect(
      actionTokenViewModel.consume({ token, purpose }),
    ).resolves.toBeNull();

    find.mockResolvedValueOnce(
      record(token, { expiresAt: new Date(Date.now() - 1) }),
    );
    await expect(
      actionTokenViewModel.consume({ token, purpose }),
    ).resolves.toBeNull();

    find.mockResolvedValueOnce(record(token, { purpose: "support_invite" }));
    await expect(
      actionTokenViewModel.consume({ token, purpose }),
    ).resolves.toBeNull();

    await expect(
      actionTokenViewModel.consume({ token: "short", purpose }),
    ).resolves.toBeNull();
  });

  it("returns null when another request used it first", async () => {
    const token = "c".repeat(43);
    vi.spyOn(actionTokenModel, "findByHash").mockResolvedValue(record(token));
    vi.spyOn(actionTokenModel, "markUsed").mockResolvedValue({ count: 0 });

    await expect(
      actionTokenViewModel.consume({ token, purpose }),
    ).resolves.toBeNull();
  });
});
