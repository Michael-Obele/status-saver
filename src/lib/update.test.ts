import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkForUpdate,
  compareVersions,
  pickApkAsset,
  type GitHubRelease,
} from "./update";

describe("compareVersions", () => {
  it("returns 0 for equal versions, with or without v prefix", () => {
    expect(compareVersions("0.6.0", "0.6.0")).toBe(0);
    expect(compareVersions("v0.6.0", "0.6.0")).toBe(0);
    expect(compareVersions("V1.2.3", "v1.2.3")).toBe(0);
  });

  it("returns 1 when a is newer and -1 when a is older", () => {
    expect(compareVersions("0.6.1", "0.6.0")).toBe(1);
    expect(compareVersions("0.7.0", "0.6.9")).toBe(1);
    expect(compareVersions("1.0.0", "0.99.99")).toBe(1);
    expect(compareVersions("0.5.9", "0.6.0")).toBe(-1);
    expect(compareVersions("0.6.0", "0.6.1")).toBe(-1);
  });

  it("pads different lengths with zeroes", () => {
    expect(compareVersions("0.6", "0.6.0")).toBe(0);
    expect(compareVersions("0.6.0.1", "0.6.0")).toBe(1);
    expect(compareVersions("0.6", "0.6.0.1")).toBe(-1);
    expect(compareVersions("1", "1.0.0")).toBe(0);
  });
});

describe("pickApkAsset", () => {
  const release = (assets: GitHubRelease["assets"]): GitHubRelease => ({
    tag_name: "v0.6.0",
    assets,
  });

  it("picks the release APK and excludes .sha256", () => {
    expect(
      pickApkAsset(
        release([
          {
            name: "status-saver-0.6.0.apk.sha256",
            browser_download_url: "https://example.com/status-saver-0.6.0.apk.sha256",
          },
          {
            name: "status-saver-0.6.0.apk",
            browser_download_url: "https://example.com/status-saver-0.6.0.apk",
          },
        ]),
      ),
    ).toEqual({
      name: "status-saver-0.6.0.apk",
      url: "https://example.com/status-saver-0.6.0.apk",
    });
  });

  it("returns null when no APK asset matches", () => {
    expect(pickApkAsset(release([]))).toBeNull();
    expect(pickApkAsset(release(null))).toBeNull();
    expect(
      pickApkAsset(
        release([
          {
            name: "status-saver-0.6.0.apk.sha256",
            browser_download_url: "https://example.com/checksum",
          },
          {
            name: "other-0.6.0.apk",
            browser_download_url: "https://example.com/other.apk",
          },
        ]),
      ),
    ).toBeNull();
  });
});

describe("checkForUpdate", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reports an available update only when newer and an APK exists", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        tag_name: "v0.6.0",
        assets: [
          {
            name: "status-saver-0.6.0.apk",
            browser_download_url: "https://example.com/status-saver-0.6.0.apk",
          },
        ],
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await checkForUpdate("0.5.1")).toEqual({
      available: true,
      version: "0.6.0",
      apkUrl: "https://example.com/status-saver-0.6.0.apk",
      name: "status-saver-0.6.0.apk",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/repos/Michael-Obele/status-saver/releases/latest",
      {
        headers: { Accept: "application/vnd.github+json" },
        signal: expect.any(AbortSignal),
      },
    );
  });

  it("reports up to date for equal or newer installed versions", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          tag_name: "v0.6.0",
          assets: [
            {
              name: "status-saver-0.6.0.apk",
              browser_download_url: "https://example.com/app.apk",
            },
          ],
        }),
      })),
    );
    expect(await checkForUpdate("0.6.0")).toEqual({ available: false });
    expect(await checkForUpdate("0.7.0")).toEqual({ available: false });
  });

  it("reports up to date when the latest release has no APK", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ tag_name: "v0.7.0", assets: [] }),
      })),
    );
    expect(await checkForUpdate("0.5.1")).toEqual({ available: false });
  });

  it("throws when GitHub returns an error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 403 })));
    await expect(checkForUpdate("0.5.1")).rejects.toThrow("GitHub returned 403");
  });

  it("throws on a malformed release payload", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ tag_name: 123, assets: [] }),
      })),
    );
    await expect(checkForUpdate("0.5.1")).rejects.toThrow("Release has no tag");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          tag_name: "v0.6.0",
          assets: [{ name: "status-saver-0.6.0.apk" }],
        }),
      })),
    );
    await expect(checkForUpdate("0.5.1")).rejects.toThrow("Invalid release assets");
  });

  it("times out when GitHub hangs", async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal(
        "fetch",
        vi.fn(
          (_url: string, init: { signal?: AbortSignal }) =>
            new Promise((_resolve, reject) => {
              init.signal?.addEventListener("abort", () =>
                reject(new Error("Aborted")),
              );
            }),
        ),
      );
      const pending = expect(checkForUpdate("0.5.1")).rejects.toThrow(
        "Update check timed out",
      );
      await vi.advanceTimersByTimeAsync(15_000);
      await pending;
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it("times out when the response body stalls", async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal(
        "fetch",
        vi.fn(
          (_url: string, init: { signal?: AbortSignal }) =>
            new Promise((resolve) => {
              resolve({
                ok: true,
                json: () =>
                  new Promise((_resolve, reject) => {
                    init.signal?.addEventListener("abort", () =>
                      reject(new Error("Aborted")),
                    );
                  }),
              });
            }),
        ),
      );
      const pending = expect(checkForUpdate("0.5.1")).rejects.toThrow(
        "Update check timed out",
      );
      await vi.advanceTimersByTimeAsync(15_000);
      await pending;
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
});
