<script lang="ts">
	import { Chips, Chip } from "material/svelte";
	import type { FilterKind } from "#lib/types";

	interface Props {
		value: FilterKind;
		counts: { all: number; image: number; video: number; audio: number };
		onchange: (value: FilterKind) => void;
	}

	let { value, counts, onchange }: Props = $props();

	const filters = [
		{ value: "all", label: "All" },
		{ value: "image", label: "Photos" },
		{ value: "video", label: "Videos" },
		{ value: "audio", label: "Voice" },
	] as const;

	function countOf(filter: FilterKind): number {
		return filter === "all" ? counts.all : counts[filter];
	}

	function isFilterKind(next: unknown): next is FilterKind {
		return next === "all" || next === "image" || next === "video" || next === "audio";
	}
</script>

<div class="-mx-1">
	<Chips
		{value}
		selection="single"
		selectionRequired
		ariaLabel="Filter statuses"
		class="w-full"
		onchange={(event) => {
			if (isFilterKind(event.detail.value)) onchange(event.detail.value);
		}}
	>
		{#each filters as filter (filter.value)}
			<Chip
				value={filter.value}
				variant="filter"
				label="{filter.label}, {countOf(filter.value)} items"
			>
				{filter.label} · {countOf(filter.value)}
			</Chip>
		{/each}
	</Chips>
</div>
