<script module lang="ts">
	// Session-scoped (survives page unmounts in this SPA, never persisted):
	// the Statuses tab last scroll offset, restored on re-enter.
	let lastStatusesScrollY: number | null = null;
</script>

<script lang="ts">
	import { onDestroy, onMount } from "svelte";
	import { afterNavigate, goto } from "$app/navigation";
	import ImagesIcon from "@lucide/svelte/icons/images";
	import TriangleAlertIcon from "@lucide/svelte/icons/triangle-alert";
	import { Button, IconButton, Menu, MenuItem, Tooltip } from "material/svelte";
	import { saveNotificationsEnabled, toast } from "#lib/toast.svelte";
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
	} from "#lib/hooks/navigation";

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

	// Combined restore: exact recorded Y first, then the viewer's stopped-slide
	// key (consume-once) only when that tile is off-screen at the entry Y.
	// First attempt waits for rAF (flushed column layout); retries jump
	// instantly; 900ms cancels; first user gesture cancels all.
	let restoreTimers: ReturnType<typeof setTimeout>[] = [];
	let restoreRaf = 0;
	let restoreKey: string | null = null;
	let yRestoreActive = false;
	let yRestoreAttempted = false;

	function cancelPendingRestore(): void {
		for (const timer of restoreTimers) clearTimeout(timer);
		restoreTimers = [];
		if (restoreRaf) cancelAnimationFrame(restoreRaf);
		restoreRaf = 0;
		window.removeEventListener("pointerdown", cancelPendingRestore);
		window.removeEventListener("wheel", cancelPendingRestore);
		window.removeEventListener("touchmove", cancelPendingRestore);
		restoreKey = null;
		yRestoreActive = false;
	}

	function attemptYRestore(): void {
		const target = lastStatusesScrollY;
		if (target === null || target <= 0 || !yRestoreActive) return;
		const maxY = document.documentElement.scrollHeight - window.innerHeight;
		if (maxY < target) return; // document not tall enough yet; retries cover it
		if (Math.abs(window.scrollY - target) > 24) {
			window.scrollTo({ top: target, behavior: "instant" });
		}
		// Never cancel on placed: SvelteKit's post-mount scroll-to-top can land
		// after the first successful jump, so the retries must stay armed.
	}

	function attemptRestore(key: string): void {
		if (restoreKey !== key) return;
		const el = document.querySelector<HTMLElement>(
			`[data-status-key="${CSS.escape(key)}"]`,
		);
		if (!el) return; // retries cover late tile rendering
		const rect = el.getBoundingClientRect();
		if (rect.bottom > 0 && rect.top < window.innerHeight) {
			// Stopped tile is in view at the entry Y (barely moved or already
			// centred): leave the viewport where it is and finish the restore.
			cancelPendingRestore();
			return;
		}
		const target =
			window.scrollY + rect.top - (window.innerHeight - rect.height) / 2;
		window.scrollTo({ top: target, behavior: "instant" });
		// Later Y ticks must not fight the centring; the next key tick sees
		// the tile in view and cancels all.
		yRestoreActive = false;
	}

	function attemptRestoreTick(): void {
		attemptYRestore();
		if (restoreKey !== null) attemptRestore(restoreKey);
	}

	function restoreOnEnter(): void {
		if (yRestoreAttempted) return;
		const key = consumePendingScrollKey();
		const target = lastStatusesScrollY;
		const hasY = target !== null && target > 0;
		if (key === null && !hasY) return;
		yRestoreAttempted = true;
		yRestoreActive = hasY;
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
		restoreRaf = requestAnimationFrame(() => {
			restoreRaf = 0;
			attemptRestoreTick();
		});
		for (const ms of [150, 400, 800]) {
			restoreTimers.push(setTimeout(attemptRestoreTick, ms));
		}
		// Attempts finished: deregister the gesture listeners and clear state.
		restoreTimers.push(setTimeout(cancelPendingRestore, 900));
	}

	afterNavigate(() => restoreOnEnter());

	onMount(async () => {
		try {
			const storedColumns = Number(localStorage.getItem(COLUMNS_KEY));
			if (isSavedColumns(storedColumns)) columns = storedColumns;
		} catch {
			// A disabled or private store just keeps the default.
		}
		restoreOnEnter();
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

	let recordScroll: (() => void) | null = null;

	onMount(() => {
		recordScroll = () => {
			// Tab re-enter is a push navigation: SvelteKit scrolls to top after
			// onMount, so ignore scroll events while a restore is in flight or
			// its own instant scroll event would erase the recorded offset.
			if (yRestoreActive || restoreKey !== null) return;
			lastStatusesScrollY = window.scrollY;
		};
		window.addEventListener("scroll", recordScroll, { passive: true });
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
		// No flush here: SvelteKit resets scroll to top before destroying the
		// old page, so window.scrollY is already 0 and would erase the
		// offset the live scroll listener recorded.
		if (recordScroll) window.removeEventListener("scroll", recordScroll);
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
		if (saveNotificationsEnabled() && parts.length > 0)
			toast(parts.join(" · "), {
				description: session.saveDestination,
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
	class="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-4 pb-[calc(5.75rem_+_env(safe-area-inset-bottom))]"
>
	<div
		class="border-border/60 bg-background/95 sticky top-0 z-40 -mx-4 border-b px-4 pb-3 backdrop-blur"
		style="padding-top: calc(env(safe-area-inset-top, 0px) + 0.75rem)"
	>
		<ScreenHeader
			title="Statuses"
			subtitle="Recent updates from WhatsApp"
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
		<section aria-label="Status library" class="flex flex-col gap-3">
			<div class="flex min-h-11 items-center justify-between gap-3">
				<div class="min-w-0">
					<h2 class="text-sm font-semibold tracking-tight">Your updates</h2>
					<p class="text-muted-foreground text-xs" aria-live="polite">
						{#if selecting}
							Tap updates to select them{library.selected.size > 0
								? ` · ${formatCount(library.selected.size, "selected")}`
								: ""}
						{:else if justChecked}
							Checked just now
						{:else if session.monitoring.lastRunAt}
							Checked {formatAge(session.monitoring.lastRunAt)}
						{:else}
							Not checked yet
						{/if}
					</p>
				</div>
				{#if library.newKeys.size > 0}
					<span class="bg-primary-container text-on-primary-container shrink-0 rounded-full px-3 py-1 text-xs font-semibold tabular-nums">
						{library.newKeys.size} new
					</span>
				{/if}
			</div>
			<FilterChips
				value={library.filter}
				counts={library.counts}
				onchange={(value) => library.setFilter(value)}
			/>
		</section>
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
