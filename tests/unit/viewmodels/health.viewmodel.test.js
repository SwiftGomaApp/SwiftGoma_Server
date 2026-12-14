const redisConfig = require("../../../src/config/redis");
const databaseConfig = require("../../../src/config/database");
const systemViewModel = require("../../../src/viewmodels/system.viewmodel");
const healthViewModel = require("../../../src/viewmodels/health.viewmodel");

describe("health viewmodel", () => {
  it("is ok with Redis and PostgreSQL up, and reports the worker", async () => {
    vi.spyOn(redisConfig, "pingRedis").mockResolvedValue(true);
    vi.spyOn(databaseConfig, "pingDatabase").mockResolvedValue(true);
    vi.spyOn(systemViewModel, "getWorkerStatus").mockResolvedValue("up");

    const status = await healthViewModel.getStatus();

    expect(status.status).toBe("ok");
    expect(status.environment).toBe("test");
    expect(status.dependencies).toEqual({
      database: "up",
      redis: "up",
      worker: "up",
    });
    expect(status.timestamp).toBeInstanceOf(Date);
  });

  it("is degraded when PostgreSQL is down", async () => {
    vi.spyOn(redisConfig, "pingRedis").mockResolvedValue(true);
    vi.spyOn(databaseConfig, "pingDatabase").mockResolvedValue(false);
    vi.spyOn(systemViewModel, "getWorkerStatus").mockResolvedValue("up");

    const status = await healthViewModel.getStatus();

    expect(status.status).toBe("degraded");
    expect(status.dependencies.database).toBe("down");
  });

  it("is degraded with Redis down and skips the worker check", async () => {
    vi.spyOn(redisConfig, "pingRedis").mockResolvedValue(false);
    vi.spyOn(databaseConfig, "pingDatabase").mockResolvedValue(true);
    const workerStatus = vi.spyOn(systemViewModel, "getWorkerStatus");

    const status = await healthViewModel.getStatus();

    expect(status.status).toBe("degraded");
    expect(status.dependencies).toEqual({
      database: "up",
      redis: "down",
      worker: "unknown",
    });
    expect(workerStatus).not.toHaveBeenCalled();
  });
});
