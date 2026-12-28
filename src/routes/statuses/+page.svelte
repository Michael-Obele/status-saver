<script lang="ts">
	import { onDestroy, onMount } from "svelte";
	import { afterNavigate, goto } from "$app/navigation";
	import ImagesIcon from "@lucide/svelte/icons/images";
	import TriangleAlertIcon from "@lucide/svelte/icons/triangle-alert";
	import { Button, IconButton, Menu, MenuItem, Tooltip } from "material/svelte";
	import { toast } from "#lib/toast.svelte";
	import Banner from "#lib/components/app/Banner.svelte";
	import EmptyState from "#lib/components/app/EmptyState.svelte";
	import FilterChips from "#lib/components/app/FilterChips.svelte";
	import PullToRefresh from "#lib/components/app/PullToRefresh.svelte";
	import SelectionBar from "#lib/components/app/SelectionBar.svelte";
	import Skeleton from "#lib/components/app/Skeleton.svelte";
	import StatusCard from "#lib/components/app/StatusCard.svelte";
	import BottomNav from "#lib/components/layout/BottomNav.svelte";
	import ScreenHeader from "#lib/components/layout/ScreenHeader.svelte";
	import { formatAge, formatCount } from "#lib/format";
	import { icon } from "#lib/icons";
	import { thumbCache } from "#lib/thumbCache";
	// Same 2|3|4 domain as the Saved grid: reuse its guard + options.
	import {
		SAVED_COLUMNS,
		isSavedColumns,
		type SavedColumns,
	} from "#lib/saved";
	import { getLibrary } from "#lib/state/library.svelte";
	import { getSession } from "#lib/state/session.svelte";
	import type { StatusItem } from "#lib/types";
	import {
		consumePendingScrollKey,
		markViewerFromStatuses,
	} from "#lib/navigation";

	const session = getSession();
	const library = getLibrary();

	const COLUMNS_KEY = "status-saver:statuses-columns";
	const COLUMN_LABELS: Record<SavedColumns, string> = {
		2: "2 columns (large)",
		3: "3 columns (medium)",
		4: "4 columns (small)",
	};

	let columns = $state<SavedColumns>(3);
	let columnsOpen = $state(false);
	let columnsButton = $state<HTMLButtonElement | null>(null);
	let selectMode = $state(false);
	let justChecked = $state(false);
	let checkTimer: ReturnType<typeof setTimeout> | null = null;
	const selecting = $derived(selectMode || library.selecting);
	// Literal class names only (Tailwind JIT cannot see interpolated ones);
	// the chosen density applies at every width, like Saved.
	const gridClass = $derived(
		columns === 2
			? "grid grid-cols-2 gap-2.5"
			: columns === 3
				? "grid grid-cols-3 gap-2"
				: "grid grid-cols-4 gap-1.5",
	);

	function setColumns(value: SavedColumns): void {
		columns = value;
		try {
			localStorage.setItem(COLUMNS_KEY, String(value));
		} catch {
			// Persisting the density is a nicety, not a requirement.
		}
	}

	function columnsIcon() {
		if (columns === 2) return icon("columns-2");
		if (columns === 3) return icon("columns-3");
		return icon("columns-4");
	}

	// Restore the grid to the slide the viewer stopped on. Consume-once: the
	// first of onMount/afterNavigate to run owns it, the other gets null.
	// Retries re-centre only when the tile is actually off-centre (history
	// scroll-restoration and thumbnail layout shifts can move it), and the
	// first user gesture cancels everything pending.
	let restoreTimers: ReturnType<typeof setTimeout>[] = [];
	let restoreRaf = 0;
	let restoreKey: string | null = null;

	function cancelPendingRestore(): void {
		for (const timer of restoreTimers) clearTimeout(timer);
		restoreTimers = [];
		if (restoreRaf) cancelAnimationFrame(restoreRaf);
		restoreRaf = 0;
		window.removeEventListener("pointerdown", cancelPendingRestore);
		window.removeEventListener("wheel", cancelPendingRestore);
		window.removeEventListener("touchmove", cancelPendingRestore);
		restoreKey = null;
	}

	function attemptRestore(key: string): void {
		if (restoreKey !== key) return;
		const el = document.querySelector<HTMLElement>(
			`[data-status-key="${CSS.escape(key)}"]`,
		);
		if (!el) return;
		const rect = el.getBoundingClientRect();
		const deviation = Math.abs(
			rect.top + rect.height / 2 - window.innerHeight / 2,
		);
		if (deviation > 24) el.scrollIntoView({ block: "center" });
	}

	function restorePendingScroll(): void {
		const key = consumePendingScrollKey();
		if (!key) return;
		restoreKey = key;
		window.addEventListener("pointerdown", cancelPendingRestore, {
			once: true,
		});
		window.addEventListener("wheel", cancelPendingRestore, {
			once: true,
			passive: true,
		});
		window.addEventListener("touchmove", cancelPendingRestore, {
			once: true,
			passive: true,
		});
		attemptRestore(key);
		restoreRaf = requestAnimationFrame(() => {
			restoreRaf = 0;
			attemptRestore(key);
		});
		for (const ms of [150, 400, 800]) {
			restoreTimers.push(setTimeout(() => attemptRestore(key), ms));
		}
		// Attempts finished: deregister the gesture listeners and clear state.
		restoreTimers.push(setTimeout(cancelPendingRestore, 900));
	}

	afterNavigate(() => restorePendingScroll());

	onMount(async () => {
		restorePendingScroll();
		try {
			const storedColumns = Number(localStorage.getItem(COLUMNS_KEY));
			if (isSavedColumns(storedColumns)) columns = storedColumns;
		} catch {
			// A disabled or private store just keeps the default.
		}
		await session.refresh();
		if (!session.hasFolder) {
			await goto("/onboarding");
			return;
		}
		// Returning from the viewer must not blank the grid or re-read the folder,
		// but the saved badges may have changed there.
		if (library.items.length === 0) await library.load();
		else await library.refreshSavedKeys().catch(() => {});
	});

	// Warm every loaded thumbnail so scrolling never waits on a render;
	// thumbCache dedupes against Thumb mounts and in-flight work.
	let prefetchSignature = "";
	$effect(() => {
		const keys = library.items.map((item) => item.key);
		const signature = keys.join("\n");
		if (keys.length === 0 || signature === prefetchSignature) return;
		prefetchSignature = signature;
		thumbCache.prefetch(keys);
	});

	onMount(() => {
		function onBack(event: Event): void {
			if (!selecting) return;
			event.preventDefault();
			cancelSelection();
		}
		window.addEventListener("status-saver:back", onBack);
		return () => window.removeEventListener("status-saver:back", onBack);
	});

	onDestroy(() => {
		if (checkTimer) clearTimeout(checkTimer);
		cancelPendingRestore();
	});

	function open(item: StatusItem): void {
		void library.markOpened(item.key);
		markViewerFromStatuses();
		void goto(`/viewer/${encodeURIComponent(item.key)}`);
	}

	function toggle(item: StatusItem): void {
		selectMode = true;
		library.toggle(item.key);
	}

	function cancelSelection(): void {
		selectMode = false;
		library.clearSelection();
	}

	function toggleSelectMode(): void {
		if (selecting) cancelSelection();
		else selectMode = true;
	}

	async function saveSelection(): Promise<void> {
		const result = await library.saveSelected();
		selectMode = false;
		if (!result) return;
		const parts: string[] = [];
		if (result.saved > 0)
			parts.push(`Saved ${formatCount(result.saved, "status")}`);
		if ((result.skipped ?? 0) > 0) {
			parts.push(
				`${formatCount(result.skipped ?? 0, "status")} already saved`,
			);
		}
		if (result.failed > 0) parts.push(`${result.failed} failed`);
		if (parts.length > 0)
			toast(parts.join(" · "), {
				description: session.saveDestination,
				duration: 7000,
				action: {
					label: "Open",
					onClick: () => void session.openSaveFolder(),
				},
			});
	}

	async function shareSelected(): Promise<void> {
		const first = library.selectedItems[0];
		if (!first) return;
		if (library.selectedItems.length > 1) {
			toast("Sharing the first selected status", {
				description: "Android shares one file at a time here.",
			});
		}
		await library.share(first);
	}

	async function refresh(): Promise<void> {
		// Scan first: only the native scan repopulates pending (New) keys —
		// listing alone never creates them. A failed scan still falls through
		// to load(), which surfaces folder errors via library.error.
		await session.runScanNow().catch(() => {});
		await library.load({ silent: true });
		justChecked = true;
		if (checkTimer) clearTimeout(checkTimer);
		checkTimer = setTimeout(() => (justChecked = false), 5000);
	}
</script>

<main
	class="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pb-[calc(5.75rem_+_env(safe-area-inset-bottom))]"
>
	<div
		class="border-border/60 bg-background/90 sticky top-0 z-40 -mx-4 border-b px-4 pb-2 backdrop-blur"
		style="padding-top: calc(env(safe-area-inset-top, 0px) + 0.75rem)"
	>
		<ScreenHeader
			title="Statuses"
			subtitle="Newest first. WhatsApp deletes them after a day."
		>
			{#snippet actions()}
				<IconButton
					id="statuses-refresh"
					class="tap-48 shrink-0"
					icon={icon("refresh-cw")}
					ariaLabel="Refresh"
					onclick={refresh}
					disabled={library.refreshing}
				/>
				<Tooltip for="statuses-refresh" text="Refresh" position="bottom" />
				<button
					bind:this={columnsButton}
					id="statuses-columns-menu"
					type="button"
					class="icon-action shrink-0"
					aria-label={`Grid columns: ${columns}`}
				>
					{@html columnsIcon()}
					<span class="sr-only">Grid columns: {columns}</span>
				</button>
				<Tooltip
					for="statuses-columns-menu"
					text="Grid columns"
					position="bottom"
				/>
				<Menu
					anchor={columnsButton}
					open={columnsOpen}
					position="bottom-end"
					onopen={() => (columnsOpen = true)}
					onclose={() => (columnsOpen = false)}
					onselect={(event) => {
						const next = Number(event.detail.value);
						if (isSavedColumns(next)) setColumns(next);
						columnsOpen = false;
					}}
				>
					{#each SAVED_COLUMNS as option (option)}
						<MenuItem
							value={String(option)}
							icon={columns === option ? icon("check") : undefined}
						>
							{COLUMN_LABELS[option]}
						</MenuItem>
					{/each}
				</Menu>
				<Button
					variant={selecting ? "tonal" : "text"}
					size="s"
					icon={icon(selecting ? "check" : "list-checks")}
					ariaLabel={selecting ? "Done selecting" : "Select statuses"}
					onclick={toggleSelectMode}
					disabled={library.items.length === 0}
				>
					{selecting ? "Done" : "Select"}
				</Button>
			{/snippet}
		</ScreenHeader>
	</div>

	{#if session.error?.code === "FOLDER_NOT_GRANTED" || library.error?.code === "FOLDER_NOT_GRANTED"}
		<Banner
			message="Folder access was lost. Reconnect to keep seeing statuses."
			actionLabel="Reconnect"
			onaction={() => goto("/onboarding")}
		/>
	{/if}

	{#if library.items.length > 0}
		<FilterChips
			value={library.filter}
			counts={library.counts}
			onchange={(value) => library.setFilter(value)}
		/>
		{#if selecting}
			<p class="text-primary -mt-2 text-xs font-medium">
				Tap statuses to select them{library.selected.size > 0
					? ` · ${formatCount(library.selected.size, "selected")}`
					: ""}
			</p>
		{:else}
			<p class="text-muted-foreground -mt-2 text-xs" aria-live="polite">
				{#if justChecked}
					Just checked
				{:else if session.monitoring.lastRunAt}
					Last checked {formatAge(session.monitoring.lastRunAt)}
				{:else}
					Not checked yet
				{/if}
			</p>
		{/if}
	{/if}

	{#if library.loading}
		<div
			class={gridClass}
			aria-busy="true"
			aria-label="Loading statuses"
		>
			{#each Array(columns * 3) as _, index (index)}
				<Skeleton class="aspect-square rounded-md" />
			{/each}
		</div>
	{:else if library.error}
		<EmptyState
			Icon={TriangleAlertIcon}
			title={library.error.title}
			body={library.error.body}
		>
			<Button variant="filled" onclick={() => library.load()}>
				Try again
			</Button>
		</EmptyState>
	{:else if library.items.length === 0}
		<EmptyState
			Icon={ImagesIcon}
			title="No statuses yet"
			body="View a status in WhatsApp, then come back. Only statuses you have opened appear here."
		>
			<Button variant="outlined" onclick={refresh}>Check folder</Button>
		</EmptyState>
	{:else if library.filtered.length === 0}
		<EmptyState
			Icon={ImagesIcon}
			title="Nothing in this filter"
			body="Try another filter."
		/>
	{:else}
		<PullToRefresh onrefresh={refresh}>
			<div class={gridClass}>
				{#each library.filtered as item (item.key)}
					<StatusCard
						{item}
						isNew={library.newKeys.has(item.key)}
						saved={library.savedKeys.has(item.key)}
						selected={library.selected.has(item.key)}
						selectionMode={selecting}
						onopen={open}
						ontoggle={toggle}
					/>
				{/each}
			</div>
		</PullToRefresh>
	{/if}
</main>

{#if library.selecting}
	<SelectionBar
		count={library.selected.size}
		bytes={library.selectedBytes}
		saving={library.saving || library.stopping}
		progress={library.saveProgress}
		onsave={saveSelection}
		onshare={shareSelected}
		oncancel={cancelSelection}
		onstop={() => library.cancelSave()}
	/>
{:else}
	<BottomNav />
{/if}
