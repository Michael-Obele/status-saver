<script lang="ts">
	import type { SavedItem } from "#lib/types";
	import { formatAge, formatBytes } from "#lib/format";
	import { kindLabel } from "#lib/media";
	import { longPress } from "#lib/actions/longpress";
	import CheckIcon from "@lucide/svelte/icons/check";
	import { kindIcon } from "./kind-icon";

	interface Props {
		item: SavedItem;
		selected?: boolean;
		manageMode?: boolean;
		compact?: boolean;
		onopen: (item: SavedItem) => void;
		ontoggle: (item: SavedItem) => void;
	}

	let {
		item,
		selected = false,
		manageMode = false,
		compact = false,
		onopen,
		ontoggle,
	}: Props = $props();

	const Icon = $derived(kindIcon(item.kind));

	const label = $derived(
		[
			kindLabel(item.kind),
			formatBytes(item.size),
			`saved ${formatAge(item.savedAt)}`,
			manageMode ? (selected ? "selected" : "not selected") : null,
		]
			.filter(Boolean)
			.join(", "),
	);

	function activate(): void {
		if (manageMode) ontoggle(item);
		else onopen(item);
	}
</script>

<button
	type="button"
	data-saved-uri={item.uri}
	class={[
		"group bg-muted focus-visible:outline-primary relative aspect-square overflow-hidden rounded-md border text-left transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98]",
		selected
			? "outline-primary outline-2 outline-offset-2"
			: "border-border/70",
	]}
	aria-label={label}
	onclick={activate}
	use:longPress={{ onlongpress: () => ontoggle(item) }}
	oncontextmenu={(event) => event.preventDefault()}
>
	{#if item.thumbUrl}
		<img
			src={item.thumbUrl}
			alt=""
			class="absolute inset-0 size-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
			loading="lazy"
			decoding="async"
		/>
	{:else}
		<span
			class="text-muted-foreground absolute inset-0 flex flex-col items-center justify-center gap-1 px-1"
		>
			<Icon class="size-8" aria-hidden="true" />
			<span class="text-center text-xs leading-tight">
				{kindLabel(item.kind)}
			</span>
		</span>
	{/if}

	<span
		class={[
			"bg-inverse-surface/75 text-inverse-on-surface absolute flex items-center justify-center rounded-full backdrop-blur",
			compact ? "top-1 left-1 size-5" : "top-1.5 left-1.5 size-6",
		]}
		aria-hidden="true"
	>
		<Icon class={compact ? "size-3" : "size-3.5"} />
	</span>

	{#if manageMode}
		<span
			class={[
				"absolute flex items-center justify-center rounded-full border-2 transition-colors",
				compact ? "top-1 right-1 size-5" : "top-1.5 right-1.5 size-6",
				selected
					? "bg-primary text-primary-foreground border-primary"
					: "border-white/80 bg-black/25 text-transparent backdrop-blur",
			]}
			aria-hidden="true"
		>
			{#if selected}
				<CheckIcon class={compact ? "size-3" : "size-3.5"} />
			{/if}
		</span>
	{/if}
</button>
