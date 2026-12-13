const {
  checkAppVersion,
  UPDATE_STATUS,
} = require("../../../src/viewmodels/appVersion.viewmodel");
const { catchError } = require("../../helpers/http");

// Policy from tests/setup.js: Android min 1.2.0, latest 1.5.0; iOS empty
describe("checkAppVersion", () => {
  it("requires an update below the minimum", () => {
    const result = checkAppVersion({ platform: "android", version: "1.1.9" });

    expect(result.status).toBe(UPDATE_STATUS.UPDATE_REQUIRED);
    expect(result.storeUrl).toContain("play.google.com");
  });

  it("offers an update between minimum and latest", () => {
    expect(
      checkAppVersion({ platform: "android", version: "1.2.0" }).status,
    ).toBe(UPDATE_STATUS.UPDATE_AVAILABLE);
  });

  it("is ok at or above the latest version", () => {
    expect(
      checkAppVersion({ platform: "android", version: "1.5.0" }).status,
    ).toBe(UPDATE_STATUS.OK);
    expect(
      checkAppVersion({ platform: "android", version: "2.0.0" }).status,
    ).toBe(UPDATE_STATUS.OK);
  });

  it("compares as semver, not as text (1.10.0 > 1.5.0)", () => {
    expect(
      checkAppVersion({ platform: "android", version: "1.10.0" }).status,
    ).toBe(UPDATE_STATUS.OK);
  });

  it("is always ok when the platform has no policy (iOS here)", () => {
    const result = checkAppVersion({ platform: "ios", version: "0.0.1" });

    expect(result.status).toBe(UPDATE_STATUS.OK);
    expect(result.minVersion).toBeNull();
  });

  it("rejects a non-semver version", () => {
    expect(
      catchError(() => checkAppVersion({ platform: "android", version: "abc" }))
        .code,
    ).toBe("INVALID_APP_VERSION");
  });

  it("rejects an unknown platform", () => {
    expect(
      catchError(() =>
        checkAppVersion({ platform: "windows", version: "1.0.0" }),
      ).code,
    ).toBe("INVALID_APP_PLATFORM");
  });
});
