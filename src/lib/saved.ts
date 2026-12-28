import { parseIsoDayStart } from "#lib/format";
import type { FilterKind, SavedItem } from "#lib/types";

/**
 * Pure helpers for the Saved tab: counting, filtering, sorting and grouping.
 * No state, no bridge calls, so the UI logic stays easy to test.
 */

export type SavedSort = "newest" | "oldest" | "largest" | "smallest" | "name";
export type SavedView = "grid" | "list";

/** Inclusive local-date bounds (yyyy-MM-dd); null means unbounded on that side. */
export interface SavedDateRange {
  from: string | null;
  to: string | null;
}

export function isSavedDateRange(value: unknown): value is SavedDateRange {
  if (!value || typeof value !== "object") return false;
  const { from, to } = value as SavedDateRange;
  const ok = (bound: unknown) =>
    bound === null || (typeof bound === "string" && parseIsoDayStart(bound) !== null);
  return ok(from) && ok(to);
}

/** Drops invalid bounds and swaps an inverted pair so callers never filter to nothing by accident. */
export function normalizeSavedDateRange(
  range: SavedDateRange | null | undefined,
): SavedDateRange {
  const fromMs = parseIsoDayStart(range?.from);
  const toMs = parseIsoDayStart(range?.to);
  const from = fromMs === null ? null : range!.from;
  const to = toMs === null ? null : range!.to;
  if (fromMs !== null && toMs !== null && fromMs > toMs)
    return { from: to, to: from };
  return { from, to };
}

export interface SavedCounts {
  all: number;
  image: number;
  video: number;
  audio: number;
}

export interface SavedGroup {
  key: "today" | "yesterday" | "week" | "month" | "older";
  label: string;
  items: SavedItem[];
}

export type SavedGroupKey = SavedGroup["key"];

export const SAVED_SORTS: readonly { value: SavedSort; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "largest", label: "Largest first" },
  { value: "smallest", label: "Smallest first" },
  { value: "name", label: "Name A-Z" },
];

const GROUP_LABELS: Record<SavedGroupKey, string> = {
  today: "Today",
  yesterday: "Yesterday",
  week: "This week",
  month: "Earlier this month",
  older: "Older",
};

const DAY = 86_400_000;

export function isSavedSort(value: unknown): value is SavedSort {
  return (
    typeof value === "string" &&
    SAVED_SORTS.some((sort) => sort.value === value)
  );
}

export function isDateSort(sort: SavedSort): boolean {
  return sort === "newest" || sort === "oldest";
}

/** Grid densities the Saved tab offers, from largest cards to smallest. */
export const SAVED_COLUMNS = [2, 3, 4] as const;
export type SavedColumns = (typeof SAVED_COLUMNS)[number];

export function isSavedColumns(value: unknown): value is SavedColumns {
  return (
    typeof value === "number" && SAVED_COLUMNS.some((column) => column === value)
  );
}

export function savedCounts(items: SavedItem[]): SavedCounts {
  const counts: SavedCounts = {
    all: items.length,
    image: 0,
    video: 0,
    audio: 0,
  };
  for (const item of items) {
    if (item.kind === "image") counts.image++;
    else if (item.kind === "video") counts.video++;
    else if (item.kind === "audio") counts.audio++;
  }
  return counts;
}

export function savedTotals(items: SavedItem[]): {
  bytes: number;
  count: number;
} {
  let bytes = 0;
  for (const item of items) bytes += item.size;
  return { bytes, count: items.length };
}

function compareName(a: SavedItem, b: SavedItem): number {
  return a.name.localeCompare(b.name, undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

function compareSaved(a: SavedItem, b: SavedItem, sort: SavedSort): number {
  let primary = 0;
  switch (sort) {
    case "newest":
      primary = b.savedAt - a.savedAt;
      break;
    case "oldest":
      primary = a.savedAt - b.savedAt;
      break;
    case "largest":
      primary = b.size - a.size;
      break;
    case "smallest":
      primary = a.size - b.size;
      break;
    case "name":
      primary = compareName(a, b);
      break;
  }
  if (primary !== 0) return primary;
  // Every tie falls back to newest first, then name A-Z.
  if (a.savedAt !== b.savedAt) return b.savedAt - a.savedAt;
  return compareName(a, b);
}

export function filterAndSortSaved(
  items: SavedItem[],
  filter: FilterKind,
  sort: SavedSort,
  range?: SavedDateRange | null,
  query = "",
): SavedItem[] {
  const needle = query.trim().toLowerCase();
  const { from, to } = normalizeSavedDateRange(range);
  const fromMs = parseIsoDayStart(from);
  const toMs = parseIsoDayStart(to);
  // Exclusive end: local midnight at the start of the day after `to`.
  let endExclusive: number | null = null;
  if (toMs !== null) {
    const end = new Date(toMs);
    end.setDate(end.getDate() + 1);
    endExclusive = end.getTime();
  }
  const inRange = (item: SavedItem) =>
    (fromMs === null || item.savedAt >= fromMs) &&
    (endExclusive === null || item.savedAt < endExclusive);
  const next = items
    .slice()
    .filter(
      (item) =>
        (filter === "all" || item.kind === filter) &&
        inRange(item) &&
        (needle === "" || item.name.toLowerCase().includes(needle)),
    );
  return next.sort((a, b) => compareSaved(a, b, sort));
}

function startOfDay(now: number): number {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function bucketOf(timestamp: number, startOfToday: number): SavedGroupKey {
  // Future timestamps count as today.
  if (timestamp >= startOfToday) return "today";
  if (timestamp >= startOfToday - DAY) return "yesterday";
  if (timestamp >= startOfToday - 6 * DAY) return "week";
  if (timestamp >= startOfToday - 29 * DAY) return "month";
  return "older";
}

export function groupSavedByDate(
  items: SavedItem[],
  now: number = Date.now(),
): SavedGroup[] {
  const startOfToday = startOfDay(now);
  const groups = new Map<SavedGroupKey, SavedItem[]>();
  for (const item of items) {
    const key = bucketOf(item.savedAt, startOfToday);
    const bucket = groups.get(key);
    if (bucket) bucket.push(item);
    else groups.set(key, [item]);
  }
  return [...groups].map(([key, grouped]) => ({
    key,
    label: GROUP_LABELS[key],
    items: grouped,
  }));
}
