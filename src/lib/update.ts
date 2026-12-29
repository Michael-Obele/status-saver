export interface ReleaseAsset {
  name: string;
  browser_download_url: string;
}

export interface GitHubRelease {
  tag_name: string;
  assets?: ReleaseAsset[] | null;
}

export interface UpdateInfo {
  available: boolean;
  version?: string;
  apkUrl?: string;
  name?: string;
}

const LATEST_RELEASE_URL =
  "https://api.github.com/repos/Michael-Obele/status-saver/releases/latest";

/** Numeric dot compare after stripping an optional leading `v`. */
export function compareVersions(a: string, b: string): number {
  const parts = (value: string) =>
    value
      .trim()
      .replace(/^v/i, "")
      .split(".")
      .map((part) => Number.parseInt(part, 10) || 0);
  const left = parts(a);
  const right = parts(b);
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

/** The release APK; .sha256 companions don't match the .apk suffix. */
export function pickApkAsset(
  release: GitHubRelease,
): { name: string; url: string } | null {
  const asset = release.assets?.find((entry) =>
    /^status-saver-.*\.apk$/i.test(entry.name),
  );
  return asset ? { name: asset.name, url: asset.browser_download_url } : null;
}

function parseRelease(value: unknown): GitHubRelease {
  if (!value || typeof value !== "object") {
    throw new Error("Invalid release response");
  }
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.tag_name !== "string" ||
    !candidate.tag_name.trim()
  ) {
    throw new Error("Release has no tag");
  }
  if (candidate.assets != null) {
    if (!Array.isArray(candidate.assets)) {
      throw new Error("Invalid release assets");
    }
    for (const entry of candidate.assets) {
      if (
        !entry ||
        typeof entry !== "object" ||
        typeof (entry as Record<string, unknown>).name !== "string" ||
        typeof (entry as Record<string, unknown>).browser_download_url !==
          "string"
      ) {
        throw new Error("Invalid release assets");
      }
    }
  }
  return candidate as unknown as GitHubRelease;
}

export async function checkForUpdate(
  currentVersion: string,
): Promise<UpdateInfo> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(LATEST_RELEASE_URL, {
      headers: { Accept: "application/vnd.github+json" },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
    const release = parseRelease(await response.json());

    const version = release.tag_name.trim().replace(/^v/i, "");
    const asset = pickApkAsset(release);
    if (compareVersions(version, currentVersion) <= 0 || !asset) {
      return { available: false };
    }
    return { available: true, version, apkUrl: asset.url, name: asset.name };
  } catch (error) {
    if (controller.signal.aborted) throw new Error("Update check timed out");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
