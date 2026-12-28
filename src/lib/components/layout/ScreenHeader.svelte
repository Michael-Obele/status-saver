<script lang="ts">
	import type { Snippet } from "svelte";
	import { goto } from "$app/navigation";
	import { IconButton, Tooltip } from "material/svelte";
	import { icon } from "#lib/icons";

	interface Props {
		title: string;
		subtitle?: string;
		back?: string;
		actions?: Snippet;
	}

	let { title, subtitle, back, actions }: Props = $props();
</script>

<header class="flex items-start gap-2">
	{#if back}
		<IconButton
			id="screen-header-back"
			class="tap-48 -ml-2 shrink-0"
			icon={icon("arrow-left")}
			ariaLabel="Back"
			onclick={() => goto(back)}
		/>
		<Tooltip for="screen-header-back" text="Back" position="bottom" />
	{/if}
	<div class="min-w-0 flex-1">
		<h1 class="mtrl-headline-small">{title}</h1>
		{#if subtitle}
			<p class="text-muted-foreground mt-0.5 text-sm">{subtitle}</p>
		{/if}
	</div>
	{#if actions}
		<div class="flex shrink-0 items-center gap-1">
			{@render actions()}
		</div>
	{/if}
</header>
