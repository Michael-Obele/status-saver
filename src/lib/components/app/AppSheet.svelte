<script lang="ts">
	import { tick, type Snippet } from "svelte";
	import { BottomSheet } from "material/svelte";

	interface Props {
		open: boolean;
		headline: string;
		onclose: () => void;
		children: Snippet;
	}

	let { open, headline, onclose, children }: Props = $props();
	let sheet = $state<ReturnType<typeof BottomSheet> | undefined>();

	// Material opens sheets half-height; content sheets should fit their content up to full height.
	$effect(() => {
		if (!open) return;
		void tick().then(() => sheet?.element?.expand());
	});

	// The inline modal scrim only inerts siblings (no native top-layer
	// dialog), which blocks taps but not WebView scroll chaining: swipes on
	// the scrim would scroll the page behind. Lock the body while open
	// (position:fixed technique) and restore the exact scroll offset after.
	$effect(() => {
		if (!open) return;
		const body = document.body;
		const prevOverflow = body.style.overflow;
		const prevPosition = body.style.position;
		const prevTop = body.style.top;
		const prevWidth = body.style.width;
		const prevPaddingRight = body.style.paddingRight;
		const y = window.scrollY;
		const scrollbarWidth =
			window.innerWidth - document.documentElement.clientWidth;
		body.style.overflow = "hidden";
		body.style.position = "fixed";
		body.style.top = `-${y}px`;
		body.style.width = "100%";
		if (scrollbarWidth > 0) {
			body.style.paddingRight = `${scrollbarWidth}px`;
		}
		return () => {
			body.style.overflow = prevOverflow;
			body.style.position = prevPosition;
			body.style.top = prevTop;
			body.style.width = prevWidth;
			body.style.paddingRight = prevPaddingRight;
			window.scrollTo(0, y);
		};
	});
</script>

<BottomSheet bind:this={sheet} {open} modal {headline} {onclose}>
	{@render children()}
</BottomSheet>
