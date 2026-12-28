<script lang="ts">
	import { tick } from "svelte";
	import { Snackbar } from "material/svelte";
	import type { ToastEntry } from "#lib/toast.svelte";

	interface Props {
		entry: ToastEntry;
		onaction: () => void;
		onclose: () => void;
	}

	let { entry, onaction, onclose }: Props = $props();
	let snackbar = $state<ReturnType<typeof Snackbar> | undefined>();

	// Keep snackbars above the bottom navigation and gesture area; Material fixes them at 16px.
	$effect(() => {
		const host = snackbar?.element;
		if (!host) return;
		void tick().then(() => {
			const root = host.shadowRoot;
			if (!root || root.querySelector("style[data-app-snackbar]")) return;
			const style = document.createElement("style");
			style.setAttribute("data-app-snackbar", "");
			style.textContent =
				".mtrl-snackbar{bottom:calc(env(safe-area-inset-bottom, 0px) + 6.5rem) !important}.mtrl-snackbar__text{-webkit-line-clamp:4 !important;line-clamp:4 !important}";
			root.append(style);
		});
	});

	function text(): string {
		return entry.description
			? `${entry.message}: ${entry.description}`
			: entry.message;
	}
</script>

<Snackbar
	bind:this={snackbar}
	open
	message={text()}
	action={entry.action?.label}
	duration={String(entry.duration)}
	dismissible
	position="center"
	onaction={onaction}
	onclose={onclose}
/>
