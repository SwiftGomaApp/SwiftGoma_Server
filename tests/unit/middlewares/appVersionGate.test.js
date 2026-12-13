const appVersionGate = require("../../../src/middlewares/appVersionGate");
const {
  createReq,
  createRes,
  nextError,
  catchError,
} = require("../../helpers/http");

function run(reqOptions) {
  const res = createRes();
  const next = vi.fn();
  appVersionGate(createReq(reqOptions), res, next);
  return { res, next };
}

const android = (version) => ({
  headers: { "X-App-Platform": "android", "X-App-Version": version },
});

describe("appVersionGate middleware", () => {
  it("lets web clients through without any header", () => {
    expect(run({}).next).toHaveBeenCalledWith();
  });

  it("lets X-App-Platform: web through", () => {
    expect(
      run({ headers: { "X-App-Platform": "web" } }).next,
    ).toHaveBeenCalledWith();
  });

  it("requires platform and version from mobile clients", () => {
    const { next } = run({ clientType: "mobile" });

    expect(nextError(next).code).toBe("APP_VERSION_REQUIRED");
  });

  it("requires a version when a mobile platform is sent", () => {
    const { next } = run({ headers: { "X-App-Platform": "android" } });

    expect(nextError(next).code).toBe("APP_VERSION_REQUIRED");
  });

  it("blocks versions below the minimum with 403 APP_UPDATE_REQUIRED", () => {
    const { next } = run(android("1.1.0"));
    const err = nextError(next);

    expect(err).toMatchObject({ status: 403, code: "APP_UPDATE_REQUIRED" });
    expect(err.details).toMatchObject({
      currentVersion: "1.1.0",
      minVersion: "1.2.0",
      latestVersion: "1.5.0",
    });
  });

  it("flags a soft update with X-App-Update-Available", () => {
    const { res, next } = run(android("1.3.0"));

    expect(next).toHaveBeenCalledWith();
    expect(res.headers["x-app-update-available"]).toBe("1.5.0");
  });

  it("adds no header for an up-to-date app", () => {
    const { res, next } = run(android("1.5.0"));

    expect(next).toHaveBeenCalledWith();
    expect(res.headers["x-app-update-available"]).toBeUndefined();
  });

  it("throws INVALID_APP_VERSION for a non-semver version (Express forwards it)", () => {
    const err = catchError(() =>
      appVersionGate(createReq(android("abc")), createRes(), vi.fn()),
    );

    expect(err.code).toBe("INVALID_APP_VERSION");
  });
});
