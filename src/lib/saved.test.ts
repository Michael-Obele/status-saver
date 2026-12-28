import { describe, expect, it } from "vitest";
import type { SavedItem } from "#lib/types";
import {
  SAVED_COLUMNS,
  SAVED_SORTS,
  filterAndSortSaved,
  groupSavedByDate,
  isDateSort,
  isSavedColumns,
  isSavedSort,
  savedCounts,
  savedTotals,
  type SavedSort,
} from "./saved";

const DAY = 86_400_000;

function item(overrides: Partial<SavedItem> = {}): SavedItem {
  return {
    uri: `content://saved/${overrides.name ?? "file"}`,
    name: "file.jpg",
    mime: "image/jpeg",
    kind: "image",
    size: 1_000,
    savedAt: 0,
    album: "Pictures/Status Saver",
    thumbUrl: null,
    ...overrides,
  };
}

function names(items: SavedItem[]): string[] {
  return items.map((entry) => entry.name);
}

describe("saved sort metadata", () => {
  it("lists every sort with its label", () => {
    expect(SAVED_SORTS.map((sort) => sort.value)).toEqual([
      "newest",
      "oldest",
      "largest",
      "smallest",
      "name",
    ]);
    expect(SAVED_SORTS.map((sort) => sort.label)).toEqual([
      "Newest first",
      "Oldest first",
      "Largest first",
      "Smallest first",
      "Name A-Z",
    ]);
  });

  it("narrows unknown values", () => {
    expect(isSavedSort("newest")).toBe(true);
    expect(isSavedSort("name")).toBe(true);
    expect(isSavedSort("biggest")).toBe(false);
    expect(isSavedSort(null)).toBe(false);
    expect(isSavedSort(3)).toBe(false);
  });

  it("knows which sorts follow dates", () => {
    expect(isDateSort("newest")).toBe(true);
    expect(isDateSort("oldest")).toBe(true);
    expect(isDateSort("largest")).toBe(false);
    expect(isDateSort("smallest")).toBe(false);
    expect(isDateSort("name")).toBe(false);
  });
});

describe("saved grid columns", () => {
  it("lists the offered densities in order", () => {
    expect(SAVED_COLUMNS).toEqual([2, 3, 4]);
  });

  it("accepts only the real column counts", () => {
    for (const value of SAVED_COLUMNS) expect(isSavedColumns(value)).toBe(true);
    expect(isSavedColumns("3")).toBe(false);
    expect(isSavedColumns(1)).toBe(false);
    expect(isSavedColumns(5)).toBe(false);
    expect(isSavedColumns(3.5)).toBe(false);
    expect(isSavedColumns(Number.NaN)).toBe(false);
    expect(isSavedColumns(null)).toBe(false);
    expect(isSavedColumns(undefined)).toBe(false);
  });
});

describe("filterAndSortSaved", () => {
  const mixed = [
    item({ name: "photo.jpg", kind: "image" }),
    item({ name: "clip.mp4", kind: "video" }),
    item({ name: "voice.ogg", kind: "audio" }),
    item({ name: "blob.bin", kind: "other" }),
  ];

  it("keeps other kinds only under the all filter", () => {
    expect(filterAndSortSaved(mixed, "all", "newest")).toHaveLength(4);
    for (const filter of ["image", "video", "audio"] as const) {
      const filtered = filterAndSortSaved(mixed, filter, "newest");
      expect(filtered).toHaveLength(1);
      expect(filtered.every((entry) => entry.kind === filter)).toBe(true);
    }
    expect(
      filterAndSortSaved(mixed, "all", "newest").some(
        (entry) => entry.kind === "other",
      ),
    ).toBe(true);
  });

  const sorting = [
    item({ name: "m.jpg", savedAt: 100, size: 300 }),
    item({ name: "a.jpg", savedAt: 200, size: 100 }),
    item({ name: "z.jpg", savedAt: 100, size: 200 }),
    item({ name: "B.jpg", savedAt: 50, size: 300 }),
  ];
  const sorted = (sort: SavedSort) => names(filterAndSortSaved(sorting, "all", sort));

  it("sorts newest first", () => {
    expect(sorted("newest")).toEqual(["a.jpg", "m.jpg", "z.jpg", "B.jpg"]);
  });

  it("sorts oldest first, still breaking timestamp ties by name", () => {
    expect(sorted("oldest")).toEqual(["B.jpg", "m.jpg", "z.jpg", "a.jpg"]);
  });

  it("sorts largest first, breaking size ties by savedAt descending", () => {
    expect(sorted("largest")).toEqual(["m.jpg", "B.jpg", "z.jpg", "a.jpg"]);
  });

  it("sorts smallest first", () => {
    expect(sorted("smallest")).toEqual(["a.jpg", "z.jpg", "m.jpg", "B.jpg"]);
  });

  it("sorts names with numeric, case-insensitive comparison", () => {
    expect(sorted("name")).toEqual(["a.jpg", "B.jpg", "m.jpg", "z.jpg"]);
    const numbered = [
      item({ name: "file10.jpg", savedAt: 1 }),
      item({ name: "file2.jpg", savedAt: 2 }),
    ];
    expect(names(filterAndSortSaved(numbered, "all", "name"))).toEqual([
      "file2.jpg",
      "file10.jpg",
    ]);
  });

  it("returns a new array and never mutates its input", () => {
    const before = names(sorting);
    const result = filterAndSortSaved(sorting, "all", "name");
    expect(result).not.toBe(sorting);
    expect(names(sorting)).toEqual(before);
  });

  const dated = [
    item({ name: "before.jpg", savedAt: new Date(2026, 0, 1, 23, 59).getTime() }),
    item({ name: "first.jpg", savedAt: new Date(2026, 0, 2, 0, 0).getTime() }),
    item({ name: "mid.jpg", kind: "video", savedAt: new Date(2026, 0, 3, 12, 0).getTime() }),
    item({ name: "last.jpg", savedAt: new Date(2026, 0, 4, 23, 59).getTime() }),
    item({ name: "after.jpg", savedAt: new Date(2026, 0, 5, 0, 0).getTime() }),
  ];
  const janRange = { from: "2026-01-02", to: "2026-01-04" };

  it("filters by inclusive date range at day boundaries", () => {
    expect(names(filterAndSortSaved(dated, "all", "oldest", janRange))).toEqual([
      "first.jpg",
      "mid.jpg",
      "last.jpg",
    ]);
  });

  it("treats null and invalid bounds as unbounded", () => {
    expect(filterAndSortSaved(dated, "all", "newest", { from: null, to: null })).toHaveLength(5);
    expect(filterAndSortSaved(dated, "all", "newest")).toHaveLength(5);
    expect(
      names(filterAndSortSaved(dated, "all", "oldest", { from: "nope", to: "2026-01-02" })),
    ).toEqual(["before.jpg", "first.jpg"]);
    expect(
      names(filterAndSortSaved(dated, "all", "oldest", { from: "2026-01-04", to: null })),
    ).toEqual(["last.jpg", "after.jpg"]);
  });

  it("normalizes an inverted range", () => {
    expect(
      names(
        filterAndSortSaved(dated, "all", "oldest", {
          from: "2026-01-04",
          to: "2026-01-02",
        }),
      ),
    ).toEqual(["first.jpg", "mid.jpg", "last.jpg"]);
  });

  it("combines the date range with the kind filter and sort", () => {
    expect(names(filterAndSortSaved(dated, "video", "newest", janRange))).toEqual([
      "mid.jpg",
    ]);
    expect(names(filterAndSortSaved(dated, "image", "newest", janRange))).toEqual([
      "last.jpg",
      "first.jpg",
    ]);
  });

  it("filters by case-insensitive filename substring, trimmed", () => {
    const named = [
      item({ name: "Holiday Photo.JPG", savedAt: 300 }),
      item({ name: "holiday-clip.mp4", kind: "video", savedAt: 200 }),
      item({ name: "other.jpg", savedAt: 100 }),
    ];
    expect(names(filterAndSortSaved(named, "all", "newest", null, "HOLIDAY"))).toEqual([
      "Holiday Photo.JPG",
      "holiday-clip.mp4",
    ]);
    expect(names(filterAndSortSaved(named, "all", "newest", null, " photo "))).toEqual([
      "Holiday Photo.JPG",
    ]);
    expect(filterAndSortSaved(named, "all", "newest", null, "")).toHaveLength(3);
    expect(filterAndSortSaved(named, "all", "newest", null, "   ")).toHaveLength(3);
    expect(filterAndSortSaved(named, "all", "newest", null, "missing")).toEqual([]);
  });

  it("composes the query with kind, date range and sort", () => {
    const named = [
      item({ name: "cat-1.jpg", savedAt: new Date(2026, 0, 3).getTime() }),
      item({ name: "cat-2.jpg", savedAt: new Date(2026, 0, 2).getTime() }),
      item({ name: "cat-3.mp4", kind: "video", savedAt: new Date(2026, 0, 4).getTime() }),
      item({ name: "dog.jpg", savedAt: new Date(2026, 0, 5).getTime() }),
    ];
    const range = { from: "2026-01-02", to: "2026-01-03" };
    expect(names(filterAndSortSaved(named, "image", "oldest", range, "CAT"))).toEqual([
      "cat-2.jpg",
      "cat-1.jpg",
    ]);
    expect(names(filterAndSortSaved(named, "all", "name", null, "cat"))).toEqual([
      "cat-1.jpg",
      "cat-2.jpg",
      "cat-3.mp4",
    ]);
  });
});

describe("groupSavedByDate", () => {
  const now = new Date(2026, 11, 15, 12, 0).getTime();
  const startOfToday = new Date(2026, 11, 15).getTime();
  const newestFirst = [
    item({ name: "today.jpg", savedAt: new Date(2026, 11, 15, 9, 0).getTime() }),
    item({
      name: "yesterday.jpg",
      savedAt: new Date(2026, 11, 14, 9, 0).getTime(),
    }),
    item({ name: "week.jpg", savedAt: new Date(2026, 11, 11, 9, 0).getTime() }),
    item({ name: "month.jpg", savedAt: new Date(2026, 11, 2, 9, 0).getTime() }),
    item({ name: "older.jpg", savedAt: new Date(2026, 9, 1, 9, 0).getTime() }),
  ];

  it("groups in first-occurrence order for newest first", () => {
    const groups = groupSavedByDate(newestFirst, now);
    expect(groups.map((group) => group.key)).toEqual([
      "today",
      "yesterday",
      "week",
      "month",
      "older",
    ]);
    expect(groups.map((group) => group.label)).toEqual([
      "Today",
      "Yesterday",
      "This week",
      "Earlier this month",
      "Older",
    ]);
    expect(names(groups[0].items)).toEqual(["today.jpg"]);
  });

  it("reverses for oldest first", () => {
    const groups = groupSavedByDate([...newestFirst].reverse(), now);
    expect(groups.map((group) => group.key)).toEqual([
      "older",
      "month",
      "week",
      "yesterday",
      "today",
    ]);
  });

  it("omits empty groups", () => {
    const groups = groupSavedByDate([newestFirst[0]], now);
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("today");
  });

  it("handles bucket boundaries", () => {
    const bucketAt = (timestamp: number) =>
      groupSavedByDate([item({ savedAt: timestamp })], now)[0].key;
    expect(bucketAt(startOfToday - 1)).toBe("yesterday");
    expect(bucketAt(startOfToday - DAY)).toBe("yesterday");
    expect(bucketAt(startOfToday)).toBe("today");
    expect(bucketAt(startOfToday - 6 * DAY)).toBe("week");
    expect(bucketAt(startOfToday - 7 * DAY)).toBe("month");
    expect(bucketAt(startOfToday - 29 * DAY)).toBe("month");
    expect(bucketAt(startOfToday - 30 * DAY)).toBe("older");
    expect(bucketAt(startOfToday + 10 * DAY)).toBe("today");
  });

  it("defaults now to the current clock", () => {
    const groups = groupSavedByDate([item({ savedAt: Date.now() })]);
    expect(groups[0].key).toBe("today");
  });
});

describe("saved counts and totals", () => {
  const items = [
    item({ kind: "image", size: 100 }),
    item({ kind: "video", size: 200 }),
    item({ kind: "audio", size: 300 }),
    item({ kind: "other", size: 400 }),
    item({ kind: "image", size: 500 }),
  ];

  it("counts by kind, with other only in all", () => {
    expect(savedCounts(items)).toEqual({
      all: 5,
      image: 2,
      video: 1,
      audio: 1,
    });
    expect(savedCounts([])).toEqual({ all: 0, image: 0, video: 0, audio: 0 });
  });

  it("sums bytes and count", () => {
    expect(savedTotals(items)).toEqual({ bytes: 1_500, count: 5 });
    expect(savedTotals([])).toEqual({ bytes: 0, count: 0 });
  });
});
