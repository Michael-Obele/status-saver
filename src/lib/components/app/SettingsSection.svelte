<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		title: string;
		children: Snippet;
	}

	let { title, children }: Props = $props();
</script>

<section class="space-y-2">
	<h2 class="mtrl-label-large text-muted-foreground px-1">{title}</h2>
	<div class="bg-card border-border divide-border divide-y overflow-hidden rounded-md border">
		{@render children()}
	</div>
</section>
