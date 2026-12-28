<script lang="ts">
	import { tick, type Snippet } from "svelte";
	import { Dialog } from "material/svelte";

	interface Props {
		open: boolean;
		headline: string;
		onclose: () => void;
		children: Snippet;
		actions?: Snippet;
	}

	let { open, headline, onclose, children, actions }: Props = $props();
	let dialog = $state<ReturnType<typeof Dialog> | undefined>();

	// Android WebView leaves top-layer <dialog> at the top edge; center it explicitly.
	$effect(() => {
		const host = dialog?.element;
		if (!host) return;
		void tick().then(() => {
			const root = host.shadowRoot;
			if (!root || root.querySelector("style[data-app-dialog]")) return;
			const style = document.createElement("style");
			style.setAttribute("data-app-dialog", "");
			style.textContent = `
				.mtrl-dialog {
					top: 50% !important;
					left: 50% !important;
					right: auto !important;
					bottom: auto !important;
					margin: 0 !important;
					translate: -50% -50% !important;
					max-height: calc(100dvh - 48px) !important;
				}
			`;
			root.append(style);
		});
	});
</script>

<Dialog bind:this={dialog} {open} {headline} {onclose}>
	{@render children()}
	{#snippet actions()}
		{#if actions}
			{@render actions()}
		{/if}
	{/snippet}
</Dialog>
