<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Button } from '#lib/components/ui/button';

	interface Props {
		label: string;
		description?: string;
		onclick?: () => void;
		children?: Snippet;
	}

	let { label, description, onclick, children }: Props = $props();
</script>

{#if onclick}
	<Button
		variant="ghost"
		class="focus-visible:ring-ring h-auto min-h-12 w-full justify-between gap-3 px-0 py-2.5 text-left whitespace-normal hover:bg-transparent focus-visible:ring-2 focus-visible:outline-none"
		{onclick}
	>
		<span class="min-w-0">
			<span class="block text-sm font-medium">{label}</span>
			{#if description}
				<span class="text-muted-foreground block text-xs">{description}</span>
			{/if}
		</span>
		{#if children}
			{@render children()}
		{/if}
	</Button>
{:else}
	<div class="flex min-h-12 items-center justify-between gap-3 py-2.5">
		<div class="min-w-0">
			<p class="text-sm font-medium">{label}</p>
			{#if description}
				<p class="text-muted-foreground text-xs">{description}</p>
			{/if}
		</div>
		{#if children}
			<div class="shrink-0">{@render children()}</div>
		{/if}
	</div>
{/if}
