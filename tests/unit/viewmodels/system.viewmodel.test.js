const workerHeartbeatModel = require("../../../src/models/workerHeartbeat.model");
const systemViewModel = require("../../../src/viewmodels/system.viewmodel");

describe("system viewmodel", () => {
  describe("getWorkerStatus", () => {
    it("is up when a recent heartbeat exists", async () => {
      vi.spyOn(workerHeartbeatModel, "getHeartbeat").mockResolvedValue(
        Date.now(),
      );

      await expect(systemViewModel.getWorkerStatus()).resolves.toBe("up");
    });

    it("is down when there is no heartbeat", async () => {
      vi.spyOn(workerHeartbeatModel, "getHeartbeat").mockResolvedValue(null);

      await expect(systemViewModel.getWorkerStatus()).resolves.toBe("down");
    });

    it("is unknown when Redis fails", async () => {
      vi.spyOn(workerHeartbeatModel, "getHeartbeat").mockRejectedValue(
        new Error("Redis down"),
      );

      await expect(systemViewModel.getWorkerStatus()).resolves.toBe("unknown");
    });
  });

  describe("recordWorkerHeartbeat", () => {
    it("saves the current timestamp and returns it as ISO", async () => {
      const save = vi
        .spyOn(workerHeartbeatModel, "saveHeartbeat")
        .mockResolvedValue();

      const result = await systemViewModel.recordWorkerHeartbeat();

      expect(save).toHaveBeenCalledWith(expect.any(Number));
      expect(new Date(result.recordedAt).getTime()).toBe(save.mock.calls[0][0]);
    });
  });
});
