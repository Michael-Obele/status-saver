import type {
  FolderFlavor,
  FolderGrant,
  ListenerHandle,
  MonitoringState,
  NotificationSettings,
  SavedItem,
  SaveFolder,
  SaveProgress,
  SaveResult,
  StatusItem,
  StatusKind,
  StatusVaultEvent,
  StatusVaultPlugin,
  ValidateResult,
} from "#lib/types";

/**
 * Browser mock of the StatusVault bridge.
 *
 * It keeps the same contract as the Kotlin plugin and persists to localStorage,
 * so the whole UI can be developed and tested in a browser without a device.
 * Thumbnails are inline SVGs; no network is used for the library itself.
 */

const HOUR = 3_600_000;
const MINUTE = 60_000;
const DAY = 86_400_000;
const STORAGE_KEY = "status-vault:mock:v1";

export type MockFailureMethod =
  | "listSaved"
  | "listStatuses"
  | "listFolders"
  | "deleteSaved";

interface MockState {
  folders: FolderGrant[];
  seen: string[];
  saved: SavedItem[];
  settings: NotificationSettings;
  monitoring: MonitoringState;
  items: Record<string, StatusItem[]>;
  saveFolder: SaveFolder | null;
}

const DEFAULT_SETTINGS: NotificationSettings = {
  enabled: true,
  mode: "instant",
  onlyAfterSeen: false,
  intervalMinutes: 30,
  persistentNotification: true,
  quietHours: {
    enabled: false,
    start: "22:00",
    end: "07:00",
  },
};

function defaults(): MockState {
  return {
    folders: [],
    seen: [],
    saved: [],
    settings: {
      ...DEFAULT_SETTINGS,
      quietHours: { ...DEFAULT_SETTINGS.quietHours },
    },
    monitoring: { enabled: false, intervalMinutes: 30, lastRunAt: null },
    items: {},
    saveFolder: null,
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const PALETTE: [string, string][] = [
  ["#4F46E5", "#818CF8"],
  ["#0F766E", "#2DD4BF"],
  ["#B45309", "#FBBF24"],
  ["#9D174D", "#F472B6"],
  ["#1E3A8A", "#60A5FA"],
  ["#3F6212", "#A3E635"],
];

function thumbSvg(kind: StatusKind, index: number): string {
  const [from, to] = PALETTE[index % PALETTE.length];
  const icon =
    kind === "video"
      ? '<path d="M128 104v112l88-56z" fill="white"/>'
      : kind === "audio"
        ? '<g fill="none" stroke="white" stroke-width="12" stroke-linecap="round"><path d="M112 176v-48"/><path d="M144 192v-80"/><path d="M176 168v-32"/><path d="M208 184v-64"/></g>'
        : '<circle cx="196" cy="116" r="22" fill="white"/><path d="M96 208l48-56 36 40 28-28 40 44z" fill="white"/>';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="320" height="320" fill="url(#g)"/>${icon}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const KIND_CYCLE: StatusKind[] = [
  "image",
  "image",
  "video",
  "image",
  "audio",
  "image",
  "video",
  "image",
  "image",
  "video",
  "image",
  "audio",
];

const MIME: Record<StatusKind, string> = {
  image: "image/jpeg",
  video: "video/mp4",
  audio: "audio/ogg",
  other: "application/octet-stream",
};

const EXTENSION: Record<StatusKind, string> = {
  image: "jpg",
  video: "mp4",
  audio: "ogg",
  other: "bin",
};

function makeItems(folder: FolderGrant, now: number): StatusItem[] {
  return KIND_CYCLE.map((kind, index) => {
    const modifiedAt = now - index * 41 * 60_000;
    const name = `status_${Math.abs(hash(folder.uri + index)).toString(16)}.${EXTENSION[kind]}`;
    return {
      key: `mock:${folder.flavor}:${index}`,
      name,
      mime: MIME[kind],
      kind,
      flavor: folder.flavor,
      size: 240_000 + index * 173_000,
      modifiedAt,
      expiresAt: modifiedAt + 24 * HOUR,
      thumbUrl: thumbSvg(kind, index),
      durationMs:
        kind === "video"
          ? 12_000 + index * 3_000
          : kind === "audio"
            ? 9_000 + index * 1_000
            : null,
      width: kind === "audio" || kind === "other" ? null : kind === "video" ? 720 : 1080,
      height: kind === "audio" || kind === "other" ? null : kind === "video" ? 1280 : 1080,
      postedAt: modifiedAt,
    };
  });
}

function hash(value: string): number {
  let out = 0;
  for (let i = 0; i < value.length; i++)
    out = (out * 31 + value.charCodeAt(i)) | 0;
  return out;
}

function grantFor(flavor: FolderFlavor, now = Date.now()): FolderGrant {
  const isBusiness = flavor === "business";
  const packageName = isBusiness ? "com.whatsapp.w4b" : "com.whatsapp";
  return {
    uri: `content://com.android.externalstorage.documents/tree/primary%3AAndroid%2Fmedia%2F${packageName}%2FWhatsApp%2FMedia%2F.Statuses`,
    flavor,
    displayPath: `Android/media/${packageName}/WhatsApp/Media/.Statuses`,
    grantedAt: now,
    lastScanAt: null,
  };
}

/** Mirrors the native SaveLocations.target album paths. */
function albumFor(kind: StatusKind): string {
  if (kind === "audio") return "Music/Status Saver";
  if (kind === "other") return "Download/Status Saver";
  return "Pictures/Status Saver";
}

/** The native file-name stamp: yyyy-MM-dd HH-mm-ss in local time. */
function demoStamp(ms: number): string {
  const date = new Date(ms);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
}

function demoSize(kind: StatusKind, index: number): number {
  if (kind === "video")
    return 4_200_000 + ((index * 613_000) % (11_400_000 - 4_200_000));
  if (kind === "audio")
    return 60_000 + ((index * 7_000) % (140_000 - 60_000));
  if (kind === "other") return 120_000 + ((index * 11_000) % 500_000);
  return 180_000 + ((index * 137_000) % (2_700_000 - 180_000));
}

const SEED_OFFSETS: number[] = [
  30 * MINUTE,
  2 * HOUR,
  5 * HOUR,
  8 * HOUR,
  12 * HOUR,
  16 * HOUR,
  20 * HOUR,
  26 * HOUR,
  30 * HOUR,
  40 * HOUR,
  3 * DAY,
  4 * DAY,
  5 * DAY,
  7 * DAY,
  10 * DAY,
  14 * DAY,
  18 * DAY,
  22 * DAY,
  26 * DAY,
  35 * DAY,
  45 * DAY,
  60 * DAY,
  90 * DAY,
  120 * DAY,
];

export class MockStatusVault implements StatusVaultPlugin {
  private state: MockState;
  private listeners = new Map<string, Set<(payload: unknown) => void>>();
  private previewTokens = new Map<string, string>();
  private cancelRequested = false;
  private failures = new Map<MockFailureMethod, string[]>();

  constructor() {
    this.state = this.load();
  }

  private load(): MockState {
    if (typeof localStorage === "undefined") return defaults();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults();
      const parsed = JSON.parse(raw) as Partial<MockState>;
      return {
        ...defaults(),
        ...parsed,
        settings: {
          ...DEFAULT_SETTINGS,
          ...parsed.settings,
          quietHours: {
            ...DEFAULT_SETTINGS.quietHours,
            ...parsed.settings?.quietHours,
          },
        },
      };
    } catch {
      return defaults();
    }
  }

  private persist(): void {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  }

  private emit(event: StatusVaultEvent, payload: unknown): void {
    for (const listener of this.listeners.get(event) ?? []) listener(payload);
  }

  private consumeFailure(method: MockFailureMethod): void {
    const queue = this.failures.get(method);
    const code = queue?.shift();
    if (!queue || queue.length === 0) this.failures.delete(method);
    if (code) throw Object.assign(new Error(`Mock failure: ${method}`), { code });
  }

  private folder(uri: string): FolderGrant | undefined {
    return this.state.folders.find((folder) => folder.uri === uri);
  }

  private ensureItems(uri: string): StatusItem[] {
    if (!this.state.items[uri]) {
      const folder = this.folder(uri);
      if (!folder) return [];
      this.state.items[uri] = makeItems(folder, Date.now());
      this.persist();
    }
    return this.state.items[uri];
  }

  private allItems(): StatusItem[] {
    return this.state.folders.flatMap((folder) => this.ensureItems(folder.uri));
  }

  private find(key: string): { item: StatusItem; folder: FolderGrant } | null {
    for (const folder of this.state.folders) {
      const item = this.ensureItems(folder.uri).find(
        (entry) => entry.key === key,
      );
      if (item) return { item, folder };
    }
    return null;
  }

  async pickFolder(options: { flavor: FolderFlavor }): Promise<FolderGrant> {
    const existing = this.state.folders.find(
      (folder) => folder.flavor === options.flavor,
    );
    if (existing) return existing;
    const grant = grantFor(options.flavor);
    this.state.folders = [...this.state.folders, grant];
    this.persist();
    return grant;
  }

  async listFolders(): Promise<FolderGrant[]> {
    this.consumeFailure("listFolders");
    return this.state.folders;
  }

  async revokeFolder(options: { uri: string }): Promise<void> {
    this.state.folders = this.state.folders.filter(
      (folder) => folder.uri !== options.uri,
    );
    delete this.state.items[options.uri];
    this.persist();
  }

  async validateFolder(options: { uri: string }): Promise<ValidateResult> {
    const folder = this.folder(options.uri);
    if (!folder) return { ok: false, fileCount: 0, reason: "No folder access" };
    const items = this.ensureItems(options.uri);
    if (items.length === 0)
      return { ok: false, fileCount: 0, reason: "No status files found" };
    return { ok: true, fileCount: items.length };
  }

  async listStatuses(options: { uri: string }): Promise<StatusItem[]> {
    this.consumeFailure("listStatuses");
    const folder = this.folder(options.uri);
    if (!folder)
      throw Object.assign(new Error("No folder access"), {
        code: "FOLDER_NOT_GRANTED",
      });
    const items = this.ensureItems(options.uri);
    folder.lastScanAt = Date.now();
    this.state.monitoring = { ...this.state.monitoring, lastRunAt: Date.now() };
    this.persist();
    return items;
  }

  async getThumbnail(options: {
    key: string;
  }): Promise<{ url: string; cached: boolean }> {
    const found = this.find(options.key);
    if (!found?.item.thumbUrl)
      throw Object.assign(new Error("Gone"), { code: "FILE_GONE" });
    return { url: found.item.thumbUrl, cached: true };
  }

  async prefetchThumbnails(): Promise<void> {
    // Nothing to warm: thumbnails are already inline.
  }

  async buildThumbnailCache(): Promise<{
    built: number;
    total: number;
    bytes: number;
  }> {
    const items = this.allItems();
    const withThumbs = items.filter((item) => item.thumbUrl);
    return {
      built: withThumbs.length,
      total: items.length,
      bytes: withThumbs.reduce(
        (sum, item) => sum + (item.thumbUrl?.length ?? 0),
        0,
      ),
    };
  }

  async preparePreview(options: {
    key: string;
  }): Promise<{ url: string; token: string }> {
    const found = this.find(options.key);
    if (!found) throw Object.assign(new Error("Gone"), { code: "FILE_GONE" });
    const token = `preview:${options.key}`;
    this.previewTokens.set(token, options.key);
    if (found.item.kind === "video") {
      return {
        url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        token,
      };
    }
    if (found.item.kind === "audio") {
      return {
        url: "https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3",
        token,
      };
    }
    return { url: found.item.thumbUrl ?? "", token };
  }

  async releasePreview(options: { token: string }): Promise<void> {
    this.previewTokens.delete(options.token);
  }

  async saveMany(options: {
    keys: string[];
    album?: string;
  }): Promise<SaveResult> {
    this.cancelRequested = false;
    const existing = new Set(
      this.state.saved.map((saved) => `${saved.name}:${saved.size}`),
    );
    const failures: { key: string; code: string }[] = [];
    let saved = 0;
    let failed = 0;
    let skipped = 0;
    for (const key of options.keys) {
      if (this.cancelRequested) {
        failures.push({ key, code: "JOB_CANCELLED" });
        break;
      }
      await delay(140);
      const found = this.find(key);
      if (!found) {
        failed++;
        failures.push({ key, code: "FILE_GONE" });
        continue;
      }
      const { item } = found;
      const identity = `${item.name}:${item.size}`;
      if (existing.has(identity)) {
        skipped++;
        continue;
      }
      existing.add(identity);
      const album = options.album ?? albumFor(item.kind);
      this.state.saved = [
        {
          uri: `content://media/external/file/mock-${this.state.saved.length + 1}`,
          name: item.name,
          mime: item.mime,
          kind: item.kind,
          size: item.size,
          savedAt: Date.now(),
          album: this.state.saveFolder?.displayPath ?? album,
          thumbUrl: item.thumbUrl,
        },
        ...this.state.saved,
      ];
      saved++;
      const progress: SaveProgress = {
        completed: saved,
        total: options.keys.length,
        failed,
      };
      this.emit("saveProgress", progress);
    }
    this.persist();
    return { saved, failed, skipped, failures };
  }

  async cancelSave(): Promise<void> {
    this.cancelRequested = true;
  }

  async share(): Promise<void> {
    // The system share sheet is a native surface; nothing to do in a browser.
  }

  async getSaveFolder(): Promise<SaveFolder | null> {
    return this.state.saveFolder;
  }

  async pickSaveFolder(): Promise<SaveFolder | null> {
    const folder: SaveFolder = {
      uri: "content://com.android.externalstorage.documents/tree/primary%3APictures%2FStatusSaves",
      displayPath: "Pictures/StatusSaves",
    };
    this.state.saveFolder = folder;
    this.persist();
    return folder;
  }

  async clearSaveFolder(): Promise<void> {
    this.state.saveFolder = null;
    this.persist();
  }

  async listSaved(): Promise<SavedItem[]> {
    this.consumeFailure("listSaved");
    return this.state.saved;
  }

  async getSavedKeys(options: { keys: string[] }): Promise<string[]> {
    const names = new Set(this.state.saved.map((saved) => saved.name));
    const byKey = new Map(this.allItems().map((item) => [item.key, item]));
    return options.keys.filter((key) => {
      const item = byKey.get(key);
      return item ? names.has(item.name) : false;
    });
  }

  async deleteSaved(options: { uris: string[] }): Promise<void> {
    this.consumeFailure("deleteSaved");
    const doomed = new Set(options.uris);
    this.state.saved = this.state.saved.filter((item) => !doomed.has(item.uri));
    this.persist();
  }

  async openSaved(): Promise<void> {
    // Native gallery intent; no-op in a browser.
  }

  async prepareSavedPreview(options: {
    uri: string;
  }): Promise<{ url: string; token: string }> {
    const item = this.state.saved.find((entry) => entry.uri === options.uri);
    if (!item) throw Object.assign(new Error("Gone"), { code: "FILE_GONE" });
    const url =
      item.kind === "video"
        ? "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4"
        : item.kind === "audio"
          ? "https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3"
          : item.kind === "image"
            ? (item.thumbUrl ?? "")
            : null;
    if (url === null)
      throw Object.assign(new Error("Unsupported media"), {
        code: "UNSUPPORTED_MEDIA",
      });
    const token = `saved-preview:${options.uri}`;
    this.previewTokens.set(token, options.uri);
    return { url, token };
  }

  async markSeen(options: { keys: string[]; complete?: boolean }): Promise<void> {
    const seen = new Set(this.state.seen);
    for (const key of options.keys) seen.add(key);
    this.state.seen = [...seen];
    this.persist();
  }

  async getNewCount(): Promise<number> {
    return (await this.getNewKeys()).length;
  }

  async getNewKeys(): Promise<string[]> {
    const seen = new Set(this.state.seen);
    return this.allItems()
      .map((item) => item.key)
      .filter((key) => !seen.has(key));
  }

  async clearSeen(): Promise<void> {
    this.state.seen = [];
    this.persist();
  }

  async getNotificationSettings(): Promise<NotificationSettings> {
    return this.state.settings;
  }

  async setNotificationSettings(options: NotificationSettings): Promise<void> {
    this.state.settings = { ...options, quietHours: { ...options.quietHours } };
    this.persist();
  }

  async requestNotificationPermission(): Promise<{ granted: boolean }> {
    if (typeof Notification === "undefined") return { granted: false };
    if (Notification.permission === "granted") return { granted: true };
    if (Notification.permission === "denied") return { granted: false };
    const result = await Notification.requestPermission();
    return { granted: result === "granted" };
  }

  async hasNotificationAccess(): Promise<boolean> {
    return false;
  }

  async openNotificationAccessSettings(): Promise<void> {
    // Native settings intent; no-op in a browser.
  }

  async setMonitoring(options: {
    enabled: boolean;
    intervalMinutes: number;
  }): Promise<{ scheduled: boolean }> {
    this.state.monitoring = {
      ...this.state.monitoring,
      enabled: options.enabled,
      intervalMinutes: options.intervalMinutes,
    };
    this.persist();
    return { scheduled: options.enabled };
  }

  async getMonitoring(): Promise<MonitoringState> {
    return this.state.monitoring;
  }

  async runScanNow(): Promise<{ newCount: number }> {
    this.state.monitoring = { ...this.state.monitoring, lastRunAt: Date.now() };
    this.persist();
    return { newCount: 0 };
  }

  async getSystemAccent(): Promise<{ color: string }> {
    // The browser has no wallpaper palette; use Material's baseline seed.
    return { color: "#6750A4" };
  }

  async setSystemBars(): Promise<void> {
    // The browser has no Android system bars.
  }

  async clearPreviewCache(): Promise<{ freedBytes: number }> {
    return { freedBytes: 0 };
  }

  async getCacheInfo(): Promise<{ bytes: number }> {
    return { bytes: this.state.saved.length * 850_000 };
  }

  async openSaveFolder(): Promise<void> {
    // The system gallery is a native surface; nothing to do in a browser.
  }

  async downloadUpdate(): Promise<{ path: string }> {
    throw Object.assign(new Error("Updates are native-only"), {
      code: "INTERNAL",
    });
  }

  async installUpdate(): Promise<{ needsPermission?: boolean }> {
    throw Object.assign(new Error("Updates are native-only"), {
      code: "INTERNAL",
    });
  }

  // Dev and demo helpers (browser development only).

  seedDemo(options: { savedCount?: number; statuses?: boolean } = {}): {
    saved: number;
    statuses: number;
  } {
    const savedCount = Math.max(
      0,
      Math.min(60, Math.trunc(options.savedCount ?? 24)),
    );
    const withStatuses = options.statuses ?? true;
    const now = Date.now();
    const state = defaults();
    if (withStatuses) {
      state.folders = [grantFor("whatsapp", now), grantFor("business", now)];
      state.items = {};
      for (const folder of state.folders)
        state.items[folder.uri] = makeItems(folder, now);
      state.seen = [];
      state.monitoring = { ...state.monitoring, lastRunAt: now };
    }

    const saved: SavedItem[] = [];
    let serial = 1;
    const push = (entry: Omit<SavedItem, "uri">) => {
      saved.push({
        uri: `content://media/external/file/mock-saved-${serial++}`,
        ...entry,
      });
    };

    // The newest few saved entries are copies of real status items so
    // getSavedKeys can mark them as already saved.
    if (withStatuses && savedCount > 0) {
      const matched = state.folders
        .flatMap((folder) => state.items[folder.uri].slice(0, 2))
        .slice(0, savedCount);
      matched.forEach((item, index) => {
        push({
          name: item.name,
          mime: item.mime,
          kind: item.kind,
          size: item.size,
          savedAt: now - (index + 1) * 20 * MINUTE,
          album: albumFor(item.kind),
          thumbUrl: item.thumbUrl,
        });
      });
    }

    for (let index = 0; saved.length < savedCount; index++) {
      const kind = KIND_CYCLE[index % KIND_CYCLE.length];
      const offset =
        SEED_OFFSETS[index % SEED_OFFSETS.length] +
        Math.floor(index / SEED_OFFSETS.length) * 10 * DAY;
      const savedAt = now - offset;
      push({
        name: `${demoStamp(savedAt)}-demo${String(index + 1).padStart(4, "0")}.${EXTENSION[kind]}`,
        mime: MIME[kind],
        kind,
        size: demoSize(kind, index),
        savedAt,
        album: albumFor(kind),
        thumbUrl: thumbSvg(kind, index + 1),
      });
    }

    state.saved = saved.sort((a, b) => b.savedAt - a.savedAt);
    this.state = state;
    this.persist();
    return {
      saved: state.saved.length,
      statuses: state.folders.reduce(
        (total, folder) => total + (state.items[folder.uri]?.length ?? 0),
        0,
      ),
    };
  }

  reset(): void {
    this.state = defaults();
    this.failures.clear();
    this.previewTokens.clear();
    this.cancelRequested = false;
    this.persist();
  }

  devFailNext(method: MockFailureMethod, code = "INTERNAL"): void {
    const queue = this.failures.get(method) ?? [];
    queue.push(code);
    this.failures.set(method, queue);
  }

  devCounts(): { saved: number; statuses: number } {
    const statuses = this.state.folders.reduce((total, folder) => {
      const items = this.state.items[folder.uri] ?? makeItems(folder, Date.now());
      return total + items.length;
    }, 0);
    return { saved: this.state.saved.length, statuses };
  }

  async addListener<T>(
    eventName: StatusVaultEvent,
    listener: (payload: T) => void,
  ): Promise<ListenerHandle> {
    const set = this.listeners.get(eventName) ?? new Set();
    // The registry is untyped on purpose; each event emits its own payload type.
    set.add(listener as unknown as (payload: unknown) => void);
    this.listeners.set(eventName, set);
    return {
      remove: async () => {
        set.delete(listener as unknown as (payload: unknown) => void);
      },
    };
  }
}
