const deviceModel = require("../../../../../src/modules/devices/models/device.model");
const securityEventViewModel = require("../../../../../src/modules/security/viewmodels/securityEvent.viewmodel");
const deviceViewModel = require("../../../../../src/modules/devices/viewmodels/device.viewmodel");

beforeEach(() => {
  vi.spyOn(securityEventViewModel, "record").mockResolvedValue();
});

describe("device viewmodel", () => {
  it("marks devices with an active session as signed in", async () => {
    vi.spyOn(deviceModel, "findManyForUser").mockResolvedValue([
      { id: "d1", _count: { sessions: 1 } },
      { id: "d2", _count: { sessions: 0 } },
    ]);

    const devices = await deviceViewModel.listDevices({ userId: "u1" });

    expect(devices).toEqual([
      { id: "d1", signedIn: true },
      { id: "d2", signedIn: false },
    ]);
  });

  it("only renames the user's own device", async () => {
    vi.spyOn(deviceModel, "findOwned").mockResolvedValue(null);
    const update = vi.spyOn(deviceModel, "update");

    await expect(
      deviceViewModel.renameDevice({ userId: "u1", deviceId: "d9", name: "X" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(update).not.toHaveBeenCalled();
  });

  it("removes an owned device", async () => {
    vi.spyOn(deviceModel, "findOwned").mockResolvedValue({
      id: "d1",
      name: "Pixel",
      platform: "android",
    });
    const remove = vi
      .spyOn(deviceModel, "remove")
      .mockResolvedValue({ count: 1 });

    await deviceViewModel.removeDevice({ userId: "u1", deviceId: "d1" });

    expect(remove).toHaveBeenCalledWith("d1");
  });
});
