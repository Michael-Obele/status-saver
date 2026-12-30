import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SavedItem, StatusItem } from "#lib/types";
import { MockStatusVault } from "./mock";

let mock: MockStatusVault;

beforeEach(() => {
  mock = new MockStatusVault();
  mock.reset();
});

async function allStatuses(vault: MockStatusVault): Promise<StatusItem[]> {
  const folders = await vault.listFolders();
  const lists = await Promise.all(
    folders.map((folder) => vault.listStatuses({ uri: folder.uri })),
  );
  return lists.flat();
}

describe("seedDemo", () => {
  it("seeds both folders, statuses and saved entries", async () => {
    const result = mock.seedDemo({ savedCount: 10, statuses: true });
    expect(result).toEqual({ saved: 10, statuses: 24 });

    const folders = await mock.listFolders();
    expect(folders).toHaveLength(2);
    expect(folders.map((folder) => folder.flavor).sort()).toEqual([
      "business",
      "whatsapp",
    ]);

    const statuses = await allStatuses(mock);
    expect(statuses).toHaveLength(24);

    const saved = await mock.listSaved();
    expect(saved).toHaveLength(10);
    expect(new Set(saved.map((entry) => entry.kind)).size).toBeGreaterThan(1);
    for (let index = 1; index < saved.length; index++) {
      expect(saved[index - 1].savedAt).toBeGreaterThanOrEqual(
        saved[index].savedAt,
      );
    }
    expect(
      saved.every((entry) =>
        [
          "Pictures/Status Saver",
          "Music/Status Saver",
          "Download/Status Saver",
        ].includes(entry.album),
      ),
    ).toBe(true);

    const matched = await mock.getSavedKeys({
      keys: statuses.map((entry) => entry.key),
    });
    expect(matched.length).toBeGreaterThanOrEqual(4);
  });

  it("seeds saved only when statuses are off", async () => {
    const result = mock.seedDemo({ savedCount: 5, statuses: false });
    expect(result).toEqual({ saved: 5, statuses: 0 });
    expect(await mock.listFolders()).toEqual([]);
    expect(await mock.listSaved()).toHaveLength(5);
    expect(await mock.getSaveFolder()).toBeNull();
    expect(mock.devCounts()).toEqual({ saved: 5, statuses: 0 });
  });

  it("seeds no saved entries at zero", async () => {
    const result = mock.seedDemo({ savedCount: 0 });
    expect(result.saved).toBe(0);
    expect(await mock.listSaved()).toEqual([]);
  });

  it("clamps the saved count to 0..60", async () => {
    expect(mock.seedDemo({ savedCount: 500 }).saved).toBe(60);
    expect(mock.seedDemo({ savedCount: -3 }).saved).toBe(0);
  });
});

describe("new keys", () => {
  it("starts unseen after seeding and drops only individually marked keys", async () => {
    mock.seedDemo({ savedCount: 0, statuses: true });
    const items = await allStatuses(mock);
    expect(await mock.getNewKeys()).toHaveLength(items.length);
    expect(await mock.getNewCount()).toBe(items.length);

    await mock.markSeen({ keys: [items[0].key] });
    const unseen = await mock.getNewKeys();
    expect(unseen).not.toContain(items[0].key);
    expect(unseen).toHaveLength(items.length - 1);
  });
});

describe("reset", () => {
  it("clears folders, statuses and saved", async () => {
    mock.seedDemo();
    mock.reset();
    expect(await mock.listFolders()).toEqual([]);
    expect(await mock.listSaved()).toEqual([]);
    expect(mock.devCounts()).toEqual({ saved: 0, statuses: 0 });
  });
});

describe("notification settings", () => {
  it("defaults persistentNotification to true", async () => {
    const settings = await mock.getNotificationSettings();
    expect(settings.persistentNotification).toBe(true);
  });

  it("round-trips persistentNotification false and true", async () => {
    const settings = await mock.getNotificationSettings();
    await mock.setNotificationSettings({
      ...settings,
      persistentNotification: false,
    });
    expect((await mock.getNotificationSettings()).persistentNotification).toBe(
      false,
    );
    const updated = await mock.getNotificationSettings();
    await mock.setNotificationSettings({
      ...updated,
      persistentNotification: true,
    });
    expect((await mock.getNotificationSettings()).persistentNotification).toBe(
      true,
    );
  });

  it("defaults persistentNotification to true for legacy localStorage", async () => {
    const store = new Map<string, string>([
      [
        "status-vault:mock:v1",
        JSON.stringify({
          settings: {
            enabled: false,
            mode: "periodic",
            onlyAfterSeen: false,
            intervalMinutes: 15,
            quietHours: { enabled: true, start: "22:00", end: "07:00" },
          },
        }),
      ],
    ]);
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
    try {
      const legacy = new MockStatusVault();
      const settings = await legacy.getNotificationSettings();
      expect(settings.persistentNotification).toBe(true);
      await legacy.setNotificationSettings({
        ...settings,
        persistentNotification: false,
      });
      expect(
        (await new MockStatusVault().getNotificationSettings())
          .persistentNotification,
      ).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("devFailNext", () => {
  it("rejects the next call once with the given code", async () => {
    mock.seedDemo({ savedCount: 3 });
    mock.devFailNext("listSaved", "PERMISSION_DENIED");
    await expect(mock.listSaved()).rejects.toMatchObject({
      code: "PERMISSION_DENIED",
    });
    await expect(mock.listSaved()).resolves.toHaveLength(3);
  });

  it("defaults to INTERNAL and only guards wired methods", async () => {
    mock.seedDemo();
    mock.devFailNext("listFolders");
    await expect(mock.listFolders()).rejects.toMatchObject({
      code: "INTERNAL",
    });
    await expect(mock.listFolders()).resolves.toHaveLength(2);
  });
});

describe("saveMany", () => {
  it("saves into native album paths", async () => {
    mock.seedDemo({ savedCount: 0 });
    const [folder] = await mock.listFolders();
    const [first] = await mock.listStatuses({ uri: folder.uri });
    await mock.saveMany({ keys: [first.key] });
    const [saved] = await mock.listSaved();
    expect(saved.album).toBe("Pictures/Status Saver");
  });
});

describe("prepareSavedPreview", () => {
  const VIDEO_URL =
    "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";

  it("returns a playable URL and token for a saved video", async () => {
    mock.seedDemo({ savedCount: 12 });
    const video = (await mock.listSaved()).find(
      (entry) => entry.kind === "video",
    );
    expect(video).toBeDefined();

    const result = await mock.prepareSavedPreview({ uri: video!.uri });

    expect(result).toEqual({
      url: VIDEO_URL,
      token: `saved-preview:${video!.uri}`,
    });
    await expect(
      mock.releasePreview({ token: result.token }),
    ).resolves.toBeUndefined();
  });

  it("uses the thumbnail URL for a saved image", async () => {
    mock.seedDemo({ savedCount: 12 });
    const image = (await mock.listSaved()).find(
      (entry) => entry.kind === "image",
    );
    expect(image).toBeDefined();

    const result = await mock.prepareSavedPreview({ uri: image!.uri });

    expect(result.url).toBe(image!.thumbUrl);
    expect(result.token).toBe(`saved-preview:${image!.uri}`);
  });

  it("rejects an unknown URI as FILE_GONE", async () => {
    mock.seedDemo({ savedCount: 3 });
    await expect(
      mock.prepareSavedPreview({ uri: "content://missing" }),
    ).rejects.toMatchObject({ code: "FILE_GONE" });
  });

  it("rejects an unsupported saved kind", async () => {
    mock.seedDemo({ savedCount: 3 });
    // seedDemo only produces image/video/audio, so plant an "other" entry
    // directly to exercise the unsupported branch.
    const state = (mock as unknown as { state: { saved: SavedItem[] } }).state;
    state.saved = [
      {
        uri: "content://mock/other",
        name: "archive.zip",
        mime: "application/zip",
        kind: "other",
        size: 10,
        savedAt: Date.now(),
        album: "Download/Status Saver",
        thumbUrl: null,
      },
      ...state.saved,
    ];
    await expect(
      mock.prepareSavedPreview({ uri: "content://mock/other" }),
    ).rejects.toMatchObject({ code: "UNSUPPORTED_MEDIA" });
  });
});
