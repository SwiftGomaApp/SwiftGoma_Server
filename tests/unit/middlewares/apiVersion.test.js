const API_VERSIONS = require("../../../src/config/apiVersions");
const apiVersion = require("../../../src/middlewares/apiVersion");
const { createReq, createRes, nextError } = require("../../helpers/http");

function run(version) {
  const req = createReq();
  const res = createRes();
  const next = vi.fn();
  apiVersion(version)(req, res, next);
  return { req, res, next };
}

describe("apiVersion middleware", () => {
  afterEach(() => {
    delete API_VERSIONS.vtest;
  });

  it("throws at setup for an unknown version", () => {
    expect(() => apiVersion("v99")).toThrow(/Unknown API version/);
  });

  it("tags the request and adds no headers for a current version", () => {
    const { req, res, next } = run("v1");

    expect(req.apiVersion).toBe("v1");
    expect(res.headers).toEqual({});
    expect(next).toHaveBeenCalledWith();
  });

  it("adds Deprecation, Sunset and Link headers for a deprecated version", () => {
    API_VERSIONS.vtest = {
      deprecatedAt: "2026-01-01T00:00:00Z",
      sunsetAt: "2099-12-01T00:00:00Z",
      infoUrl: "https://docs.example.com/migrate",
    };

    const { res, next } = run("vtest");

    expect(res.headers.deprecation).toBe("@1767225600");
    expect(res.headers.sunset).toBe(
      new Date("2099-12-01T00:00:00Z").toUTCString(),
    );
    expect(res.headers.link).toBe(
      '<https://docs.example.com/migrate>; rel="deprecation"; type="text/html"',
    );
    expect(next).toHaveBeenCalledWith();
  });

  it("returns 410 API_VERSION_SUNSET after the sunset date", () => {
    API_VERSIONS.vtest = {
      deprecatedAt: "2020-01-01T00:00:00Z",
      sunsetAt: "2021-01-01T00:00:00Z",
      infoUrl: null,
    };

    const { next } = run("vtest");

    expect(nextError(next)).toMatchObject({
      status: 410,
      code: "API_VERSION_SUNSET",
    });
  });
});
