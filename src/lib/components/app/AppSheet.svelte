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
</script>

<BottomSheet bind:this={sheet} {open} modal {headline} {onclose}>
	{@render children()}
</BottomSheet>
