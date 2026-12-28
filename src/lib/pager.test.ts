import { describe, expect, it } from "vitest";
import { pagerIndexFromScroll } from "./pager";

describe("pagerIndexFromScroll", () => {
	it("rounds to the nearest slide", () => {
		expect(pagerIndexFromScroll(0, 100, 5)).toBe(0);
		expect(pagerIndexFromScroll(49, 100, 5)).toBe(0);
		expect(pagerIndexFromScroll(50, 100, 5)).toBe(1);
		expect(pagerIndexFromScroll(149, 100, 5)).toBe(1);
		expect(pagerIndexFromScroll(151, 100, 5)).toBe(2);
	});

	it("clamps overscroll at both ends", () => {
		expect(pagerIndexFromScroll(-400, 100, 5)).toBe(0);
		expect(pagerIndexFromScroll(10_000, 100, 5)).toBe(4);
	});

	it("is null (unknown, not slide 0) without a measurable width or any slides", () => {
		expect(pagerIndexFromScroll(300, 0, 5)).toBeNull();
		expect(pagerIndexFromScroll(300, 100, 0)).toBeNull();
		expect(pagerIndexFromScroll(0, 0, 5)).toBeNull();
	});
});
