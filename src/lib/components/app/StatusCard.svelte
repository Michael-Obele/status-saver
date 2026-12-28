<script lang="ts">
	import type { StatusItem } from "#lib/types";
	import { formatBytes, formatExpiry } from "#lib/format";
	import { kindArticle } from "#lib/media";
	import { longPress } from "#lib/actions/longpress";
	import BriefcaseIcon from "@lucide/svelte/icons/briefcase";
	import CheckIcon from "@lucide/svelte/icons/check";
	import Thumb from "./Thumb.svelte";

	interface Props {
		item: StatusItem;
		isNew?: boolean;
		saved?: boolean;
		selected?: boolean;
		selectionMode?: boolean;
		onopen: (item: StatusItem) => void;
		ontoggle: (item: StatusItem) => void;
	}

	let {
		item,
		isNew = false,
		saved = false,
		selected = false,
		selectionMode = false,
		onopen,
		ontoggle,
	}: Props = $props();

	const overlay = $derived.by(() => {
		if (item.kind === "video") return "Video";
		if (item.kind === "audio") return "Voice";
		if (item.expiresAt === null) return null;
		const hoursLeft = (item.expiresAt - Date.now()) / 3_600_000;
		if (hoursLeft <= 0) return "Expired";
		if (hoursLeft <= 12) return formatExpiry(item.expiresAt);
		return null;
	});

	const label = $derived(
		`${kindArticle(item.kind)}, ${formatBytes(item.size)}, ${formatExpiry(item.expiresAt) ?? "expires soon"}, ${isNew ? "not seen" : "seen"}, ${saved ? "saved" : "not saved"}${selectionMode ? (selected ? ", selected" : ", not selected") : ""}`,
	);

	function activate(): void {
		if (selectionMode) ontoggle(item);
		else onopen(item);
	}
</script>

<button
	type="button"
	data-status-key={item.key}
	class={[
		"group focus-visible:outline-primary relative aspect-square overflow-hidden rounded-md border text-left transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98]",
		selected
			? "outline-primary outline-2 outline-offset-2"
			: "border-border/70",
	]}
	aria-label={label}
	onclick={activate}
	use:longPress={{ onlongpress: () => ontoggle(item) }}
	oncontextmenu={(event) => event.preventDefault()}
>
	<Thumb {item} />

	{#if item.flavor === "business"}
		<span
			class="bg-background/85 text-foreground absolute top-1.5 left-1.5 grid size-7 place-items-center rounded-full backdrop-blur"
		>
			<BriefcaseIcon class="size-3.5" aria-hidden="true" />
			<span class="sr-only">WhatsApp Business</span>
		</span>
	{/if}

	{#if selected}
		<span
			class="bg-primary text-primary-foreground absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full shadow"
		>
			<CheckIcon class="size-4" aria-hidden="true" />
		</span>
	{:else if isNew && !saved}
		<span
			class="bg-primary text-primary-foreground absolute top-1.5 right-1.5 rounded-full px-2 py-0.5 text-xs leading-4 font-semibold shadow"
		>
			New
		</span>
	{/if}

	{#if saved}
		<span
			class={[
				"bg-tertiary-container text-on-tertiary-container absolute rounded-full px-2 py-0.5 text-xs leading-4 font-semibold shadow",
				item.flavor === "business"
					? "top-10 left-1.5"
					: "top-1.5 left-1.5",
			]}
		>
			Saved
		</span>
	{/if}

	{#if overlay}
		<span
			class="bg-inverse-surface/85 text-inverse-on-surface absolute bottom-1.5 left-1.5 rounded-full px-2 py-0.5 text-xs leading-4 font-medium tabular-nums backdrop-blur"
		>
			{overlay}
		</span>
	{/if}
</button>
