/**
 * Slide index nearest to a horizontal scroll offset, clamped to the pager.
 * Null when unmeasurable (no width / no slides): "unknown", never slide 0 —
 * a teardown-time flush with width 0 must not report the first slide.
 */
export function pagerIndexFromScroll(
	scrollLeft: number,
	width: number,
	count: number,
): number | null {
	if (width <= 0 || count <= 0) return null;
	return Math.min(Math.max(0, Math.round(scrollLeft / width)), count - 1);
}
