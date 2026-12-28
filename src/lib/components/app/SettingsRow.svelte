<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		label: string;
		description?: string;
		onclick?: () => void;
		children?: Snippet;
	}

	let { label, description, onclick, children }: Props = $props();
</script>

{#if onclick}
	<button
		type="button"
		class="focus-visible:outline-primary hover:bg-muted/50 flex min-h-12 w-full items-center justify-between gap-3 px-3 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] active:bg-muted"
		{onclick}
	>
		<span class="min-w-0">
			<span class="block text-sm font-medium">{label}</span>
			{#if description}
				<span class="text-muted-foreground mt-0.5 block text-xs">{description}</span>
			{/if}
		</span>
		{#if children}
			<span class="flex shrink-0 items-center">{@render children()}</span>
		{/if}
	</button>
{:else}
	<div class="flex min-h-12 items-center justify-between gap-3 px-3 py-3">
		<div class="min-w-0">
			<p class="text-sm font-medium">{label}</p>
			{#if description}
				<p class="text-muted-foreground mt-0.5 text-xs">{description}</p>
			{/if}
		</div>
		{#if children}
			<div class="flex shrink-0 items-center">{@render children()}</div>
		{/if}
	</div>
{/if}
