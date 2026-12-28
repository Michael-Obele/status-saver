<script lang="ts">
	import { onDestroy, type Snippet } from "svelte";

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
		return () => observer.disconnect();
	});

	function onscroll(): void {
		clearTimeout(settleTimer);
		settleTimer = setTimeout(() => {
			if (!scroller) return;
			const width = scroller.clientWidth;
			if (width <= 0) return;
			const next = Math.min(
				Math.max(0, Math.round(scroller.scrollLeft / width)),
				Math.max(0, count - 1),
			);
			if (next !== lastReported) {
				lastReported = next;
				onindexchange(next);
			}
		}, 80);
	}

	onDestroy(() => clearTimeout(settleTimer));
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
