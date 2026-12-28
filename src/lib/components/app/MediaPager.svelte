<script lang="ts">
	import { onDestroy, type Snippet } from "svelte";
	import { pagerIndexFromScroll } from "#lib/pager";

	interface Props {
		count: number;
		index: number;
		ariaLabel?: string;
		class?: string;
		onindexchange: (index: number) => void;
		children: Snippet<[number]>;
	}

	let {
		count,
		index,
		ariaLabel = "Media",
		class: className = "",
		onindexchange,
		children,
	}: Props = $props();

	let scroller = $state<HTMLDivElement | null>(null);
	let settleTimer: ReturnType<typeof setTimeout> | undefined;
	let lastReported = 0;

	function scrollToIndex(target: number): void {
		if (!scroller) return;
		const width = scroller.clientWidth;
		if (width <= 0) return;
		const left = Math.max(0, target) * width;
		if (Math.abs(scroller.scrollLeft - left) > 1) {
			scroller.scrollTo({ left, behavior: "instant" });
		}
	}

	$effect(() => {
		const target = index;
		lastReported = target;
		if (!scroller) return;
		scrollToIndex(target);
		const observer = new ResizeObserver(() => scrollToIndex(target));
		observer.observe(scroller);
		// scrollend settles at once where supported; the debounce stays as fallback.
		const settle = () => reportIndex();
		if ("onscrollend" in window) scroller.addEventListener("scrollend", settle);
		return () => {
			observer.disconnect();
			scroller?.removeEventListener("scrollend", settle);
		};
	});

	function reportIndex(): void {
		if (!scroller) return;
		const next = pagerIndexFromScroll(
			scroller.scrollLeft,
			scroller.clientWidth,
			count,
		);
		// Null = unmeasurable (e.g. width 0 during teardown): never report slide 0.
		if (next === null) return;
		if (next !== lastReported) {
			lastReported = next;
			onindexchange(next);
		}
	}

	function onscroll(): void {
		clearTimeout(settleTimer);
		settleTimer = setTimeout(reportIndex, 80);
	}

	// Flush synchronously on destroy so a fast swipe-exit (<80ms) still reports
	// the slide the user stopped on, instead of losing it with the timer.
	onDestroy(() => {
		clearTimeout(settleTimer);
		// Only flush when still measurable; a detached/zero-width scroller at
		// teardown (route leaving) must not invent slide 0.
		if (!scroller || !scroller.isConnected || scroller.clientWidth <= 0) return;
		reportIndex();
	});
</script>

<div
	bind:this={scroller}
	onscroll={onscroll}
	class={[
		"flex h-full w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
		className,
	]}
	role="group"
	aria-label={ariaLabel}
>
	{#each Array(count) as _, i (i)}
		<div
			class="h-full w-full shrink-0 snap-center"
			role="group"
			aria-roledescription="slide"
			aria-label="{i + 1} of {count}"
		>
			{@render children(i)}
		</div>
	{/each}
</div>
