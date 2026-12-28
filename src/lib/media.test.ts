import { describe, expect, it } from "vitest";
import { isNewStatus, newKeysForItems, statusExpiry } from "./media";
import type { StatusItem } from "./types";

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

function item(overrides: Partial<StatusItem> = {}): StatusItem {
	return {
		key: "k1",
		name: "status.jpg",
		mime: "image/jpeg",
		kind: "image",
		flavor: "whatsapp",
		size: 1_000,
		modifiedAt: NOW - 3_600_000,
		expiresAt: NOW + 3_600_000,
		thumbUrl: null,
		...overrides,
	};
}

describe("statusExpiry", () => {
	it("prefers the explicit expiresAt", () => {
		expect(statusExpiry(item({ expiresAt: NOW + 5 }))).toBe(NOW + 5);
	});

	it("derives modifiedAt + 24h when expiresAt is null", () => {
		expect(statusExpiry(item({ expiresAt: null, modifiedAt: NOW }))).toBe(
			NOW + DAY,
		);
	});
});

describe("isNewStatus / newKeysForItems", () => {
	it("shows New for unseen and unexpired items only", () => {
		const fresh = item({ key: "fresh" });
		const expired = item({ key: "expired", expiresAt: NOW - 1 });
		const seen = item({ key: "seen" });
		const unseen = new Set(["fresh", "expired"]);
		expect(isNewStatus(fresh, unseen, NOW)).toBe(true);
		expect(isNewStatus(expired, unseen, NOW)).toBe(false);
		expect(isNewStatus(seen, unseen, NOW)).toBe(false);
		expect(
			[...newKeysForItems([fresh, expired, seen], unseen, NOW)],
		).toEqual(["fresh"]);
	});

	it("treats expiresAt == now as expired (boundary)", () => {
		const atBoundary = item({ expiresAt: NOW });
		expect(isNewStatus(atBoundary, new Set(["k1"]), NOW)).toBe(false);
		expect(
			isNewStatus(item({ expiresAt: NOW + 1 }), new Set(["k1"]), NOW),
		).toBe(true);
	});

	it("falls back to modifiedAt + 24h when expiresAt is null", () => {
		const old = item({ expiresAt: null, modifiedAt: NOW - DAY - 1 });
		const recent = item({ expiresAt: null, modifiedAt: NOW - 3_600_000 });
		expect(isNewStatus(old, new Set(["k1"]), NOW)).toBe(false);
		expect(isNewStatus(recent, new Set(["k1"]), NOW)).toBe(true);
	});

	it("accepts any iterable of unseen keys", () => {
		const fresh = item();
		expect([...newKeysForItems([fresh], ["k1"], NOW)]).toEqual(["k1"]);
		expect([...newKeysForItems([fresh], [], NOW)]).toEqual([]);
	});
});
