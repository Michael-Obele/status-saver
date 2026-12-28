<script lang="ts">
	import type { Component, Snippet } from "svelte";

	interface Props {
		Icon?: Component<{ class?: string }>;
		title: string;
		body: string;
		children?: Snippet;
	}

	let { Icon, title, body, children }: Props = $props();
</script>

<div class="flex flex-col items-center gap-4 px-6 py-12 text-center">
	{#if Icon}
		<div
			class="bg-muted text-muted-foreground flex size-16 items-center justify-center rounded-full"
		>
			<span aria-hidden="true"><Icon class="size-8" /></span>
		</div>
	{/if}
	<div class="space-y-1.5">
		<h2 class="mtrl-title-large">{title}</h2>
		<p class="text-muted-foreground mx-auto max-w-xs text-sm">{body}</p>
	</div>
	{#if children}
		<div class="pt-1">{@render children()}</div>
	{/if}
</div>
