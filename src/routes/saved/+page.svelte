<script module lang="ts">
	// Session-scoped (survives page unmounts in this SPA, never persisted):
	// the Saved tab last scroll offset, restored on re-enter.
	let lastSavedScrollY: number | null = null;
</script>

<script lang="ts">
	import { onMount } from "svelte";
	import { afterNavigate, goto } from "$app/navigation";
	import BookmarkIcon from "@lucide/svelte/icons/bookmark";
	import HardDriveIcon from "@lucide/svelte/icons/hard-drive";
	import TriangleAlertIcon from "@lucide/svelte/icons/triangle-alert";
	import {
		Button,
		Datepicker,
		IconButton,
		Menu,
		MenuItem,
		Select,
		SelectOption,
		TextField,
		Tooltip,
	} from "material/svelte";
	import { toast } from "#lib/toast.svelte";
	import AppDialog from "#lib/components/app/AppDialog.svelte";
	import EmptyState from "#lib/components/app/EmptyState.svelte";
	import FilterChips from "#lib/components/app/FilterChips.svelte";
	import SavedCard from "#lib/components/app/SavedCard.svelte";
	import SavedListRow from "#lib/components/app/SavedListRow.svelte";
	import SavedMediaSheet from "#lib/components/app/SavedMediaSheet.svelte";
	import Skeleton from "#lib/components/app/Skeleton.svelte";
	import BottomNav from "#lib/components/layout/BottomNav.svelte";
	import ScreenHeader from "#lib/components/layout/ScreenHeader.svelte";
	import {
		formatBytes,
		formatCount,
		formatIsoDate,
		parseIsoDayStart,
	} from "#lib/format";
	import { icon } from "#lib/icons";
	import { toAppError } from "#lib/native/errors";
	import {
		SAVED_COLUMNS,
		SAVED_SORTS,
		filterAndSortSaved,
		groupSavedByDate,
		isDateSort,
		isSavedColumns,
		isSavedDateRange,
		isSavedSort,
		normalizeSavedDateRange,
		savedCounts,
		savedTotals,
		type SavedColumns,
		type SavedDateRange,
		type SavedSort,
		type SavedView,
	} from "#lib/saved";
	import { getLibrary } from "#lib/state/library.svelte";
	import { getSession } from "#lib/state/session.svelte";
	import type { AppError, FilterKind, SavedItem } from "#lib/types";

	const session = getSession();
	const library = getLibrary();

	const SORT_KEY = "status-saver:saved-sort";
	const DATE_RANGE_KEY = "status-saver:saved-date-range";
	const VIEW_KEY = "status-saver:saved-view";
	const COLUMNS_KEY = "status-saver:saved-columns";

	const COLUMN_LABELS: Record<SavedColumns, string> = {
		2: "2 columns (large)",
		3: "3 columns (medium)",
		4: "4 columns (small)",
	};

	let items = $state.raw<SavedItem[]>([]);
	let loading = $state(true);
	let error = $state<AppError | null>(null);
	let filter = $state<FilterKind>("all");
	let query = $state("");
	let dateRange = $state.raw<SavedDateRange>({ from: null, to: null });
	let sort = $state<SavedSort>("newest");
	let view = $state<SavedView>("grid");
	let columns = $state<SavedColumns>(3);
	let selected = $state<Set<string>>(new Set());
	let manageMode = $state(false);
	let confirmOpen = $state(false);
	let mediaOpen = $state(false);
	let startUri = $state<string | null>(null);
	let columnsOpen = $state(false);
	let columnsButton = $state<HTMLButtonElement | null>(null);
	let deleting = $state(false);

	// Restore the recorded scroll offset on re-enter (tab switches are push
	// navigations, async list load starts from a short skeleton): retry
	// while the document is too short, cancel on first user gesture.
	let restoreTimers: ReturnType<typeof setTimeout>[] = [];
	let restoreRaf = 0;
	let restoreActive = false;

	function cancelSavedRestore(): void {
		for (const timer of restoreTimers) clearTimeout(timer);
		restoreTimers = [];
		if (restoreRaf) cancelAnimationFrame(restoreRaf);
		restoreRaf = 0;
		window.removeEventListener("pointerdown", cancelSavedRestore);
		window.removeEventListener("wheel", cancelSavedRestore);
		window.removeEventListener("touchmove", cancelSavedRestore);
		restoreActive = false;
	}

	function attemptSavedRestore(): void {
		const target = lastSavedScrollY;
		if (target === null || target <= 0 || !restoreActive) return;
		const maxY = document.documentElement.scrollHeight - window.innerHeight;
		if (maxY < target) return;
		if (Math.abs(window.scrollY - target) > 24) {
			window.scrollTo({ top: target, behavior: "instant" });
		}
		if (Math.abs(window.scrollY - target) <= 24) cancelSavedRestore();
	}

	function restoreSavedScroll(): void {
		const target = lastSavedScrollY;
		if (target === null || target <= 0 || restoreActive) return;
		restoreActive = true;
		window.addEventListener("pointerdown", cancelSavedRestore, { once: true });
		window.addEventListener("wheel", cancelSavedRestore, { once: true, passive: true });
		window.addEventListener("touchmove", cancelSavedRestore, { once: true, passive: true });
		attemptSavedRestore();
		restoreRaf = requestAnimationFrame(() => {
			restoreRaf = 0;
			attemptSavedRestore();
		});
		for (const ms of [150, 400]) {
			restoreTimers.push(setTimeout(attemptSavedRestore, ms));
		}
		restoreTimers.push(setTimeout(cancelSavedRestore, 650));
	}

	afterNavigate(() => restoreSavedScroll());

	// Centre a specific tile (the slide a closed carousel stopped on),
	// sharing the restore machinery above: one active restore at a time,
	// cancelled by the first user gesture. The scroll listener records
	// the resulting offset as the new lastSavedScrollY.
	function restoreSavedItem(uri: string): void {
		cancelSavedRestore();
		restoreActive = true;
		const attempt = () => {
			if (!restoreActive) return;
			const el = document.querySelector<HTMLElement>(
				`[data-saved-uri="${CSS.escape(uri)}"]`,
			);
			if (!el) return;
			const rect = el.getBoundingClientRect();
			const target =
				window.scrollY + rect.top - (window.innerHeight - rect.height) / 2;
			if (Math.abs(target - window.scrollY) > 24) {
				window.scrollTo({ top: target, behavior: "instant" });
			} else {
				cancelSavedRestore();
			}
		};
		window.addEventListener("pointerdown", cancelSavedRestore, { once: true });
		window.addEventListener("wheel", cancelSavedRestore, { once: true, passive: true });
		window.addEventListener("touchmove", cancelSavedRestore, { once: true, passive: true });
		attempt();
		restoreRaf = requestAnimationFrame(() => {
			restoreRaf = 0;
			attempt();
		});
		for (const ms of [150, 400]) {
			restoreTimers.push(setTimeout(attempt, ms));
		}
		restoreTimers.push(setTimeout(cancelSavedRestore, 650));
	}

	function onSheetClose(uri: string | null): void {
		if (!uri) return;
		// Deleted (or filtered out) since it was stopped on: stay put.
		if (!filtered.some((entry) => entry.uri === uri)) return;
		restoreSavedItem(uri);
	}

	const destination = $derived(session.saveDestination);
	const counts = $derived(savedCounts(items));
	const totals = $derived(savedTotals(items));
	const otherCount = $derived(
		items.length - counts.image - counts.video - counts.audio,
	);
	const filtered = $derived(
		filterAndSortSaved(items, filter, sort, dateRange, query),
	);
	const searchActive = $derived(query.trim().length > 0);
	const dateRangeActive = $derived(
		dateRange.from !== null || dateRange.to !== null,
	);
	// The picker's range value encodes as "from/to" (see material datepicker utils).
	const dateRangeValue = $derived(
		dateRange.from && dateRange.to ? `${dateRange.from}/${dateRange.to}` : "",
	);
	const dateRangeLabel = $derived.by(() => {
		const fmt = (iso: string) =>
			new Intl.DateTimeFormat(undefined, {
				day: "numeric",
				month: "short",
				year: "numeric",
			}).format(new Date(parseIsoDayStart(iso) ?? iso));
		if (dateRange.from && dateRange.to)
			return `${fmt(dateRange.from)} – ${fmt(dateRange.to)}`;
		if (dateRange.from) return `from ${fmt(dateRange.from)}`;
		if (dateRange.to) return `until ${fmt(dateRange.to)}`;
		return "";
	});
	// The chosen density applies at every width, so thumbnails really resize.
	const gridClass = $derived(
		columns === 2
			? "grid grid-cols-2 gap-2.5"
			: columns === 3
				? "grid grid-cols-3 gap-2"
				: "grid grid-cols-4 gap-1.5",
	);
	const selectedBytes = $derived(
		items
			.filter((item) => selected.has(item.uri))
			.reduce((total, item) => total + item.size, 0),
	);
	const allSelected = $derived(
		filtered.length > 0 && filtered.every((item) => selected.has(item.uri)),
	);
	const groups = $derived.by(() =>
		isDateSort(sort)
			? groupSavedByDate(filtered)
			: [{ key: "all", label: "", items: filtered }],
	);
	const kindLegend = $derived(
		[
			{ label: "Photos", count: counts.image, dot: "bg-primary" },
			{ label: "Videos", count: counts.video, dot: "bg-info" },
			{ label: "Voice", count: counts.audio, dot: "bg-success" },
		].filter((entry) => entry.count > 0),
	);

	// Hidden items can never stay selected (and so can never be deleted), and
	// an emptied selection must not leave the confirmation dialog open.
	$effect(() => {
		const visible = new Set(filtered.map((item) => item.uri));
		const next = [...selected].filter((uri) => visible.has(uri));
		if (next.length !== selected.size) selected = new Set(next);
		if (confirmOpen && selected.size === 0) confirmOpen = false;
	});

	onMount(async () => {
		restoreSavedScroll();
		try {
			const storedSort = localStorage.getItem(SORT_KEY);
			if (isSavedSort(storedSort)) sort = storedSort;
			const storedView = localStorage.getItem(VIEW_KEY);
			if (storedView === "grid" || storedView === "list") view = storedView;
			const storedColumns = Number(localStorage.getItem(COLUMNS_KEY));
			if (isSavedColumns(storedColumns)) columns = storedColumns;
			const storedRange = localStorage.getItem(DATE_RANGE_KEY);
			if (storedRange) {
				const parsed: unknown = JSON.parse(storedRange);
				if (isSavedDateRange(parsed))
					dateRange = normalizeSavedDateRange(parsed);
			}
		} catch {
			// A disabled or private store just keeps the defaults.
		}
		await session.refresh();
		await load();
	});

	onMount(() => {
		const recordScroll = () => {
			lastSavedScrollY = window.scrollY;
		};
		window.addEventListener("scroll", recordScroll, { passive: true });
		restoreSavedScroll();
		return () => {
			// No flush: SvelteKit resets scroll to top before destroying the
			// old page, so recording here would erase the live offset with 0.
			window.removeEventListener("scroll", recordScroll);
			cancelSavedRestore();
		};
	});

	onMount(() => {
		function onBack(event: Event): void {
			if (!manageMode) return;
			event.preventDefault();
			if (!deleting) exitManageMode();
		}
		window.addEventListener("status-saver:back", onBack);
		return () => window.removeEventListener("status-saver:back", onBack);
	});

	async function load(): Promise<void> {
		const hadItems = items.length > 0;
		const y = window.scrollY;
		// Reloads keep the current list rendered (no skeleton swap) so the
		// scroll offset cannot clamp/jump while the new list is in flight.
		if (!hadItems) loading = true;
		try {
			items = await session.bridge.listSaved();
			error = null;
		} catch (caught) {
			error = toAppError(caught);
		} finally {
			loading = false;
			if (hadItems) {
				// Known-event reload (deletes): re-clamp to the pre-load offset
				// next frame if the swap drifted it (bottom clamp is natural).
				requestAnimationFrame(() => {
					if (Math.abs(window.scrollY - y) > 24) {
						window.scrollTo({ top: y, behavior: "instant" });
					}
				});
			} else {
				// First load this mount: content now exists, settle the restore.
				restoreSavedScroll();
			}
		}
	}

	function setFilter(value: FilterKind): void {
		filter = value;
	}

	function setDateRange(next: SavedDateRange): void {
		dateRange = normalizeSavedDateRange(next);
		try {
			if (dateRange.from || dateRange.to)
				localStorage.setItem(DATE_RANGE_KEY, JSON.stringify(dateRange));
			else localStorage.removeItem(DATE_RANGE_KEY);
		} catch {
			// Persisting the range is a nicety, not a requirement.
		}
	}

	function clearDateRange(): void {
		setDateRange({ from: null, to: null });
	}

	function clearSearch(): void {
		query = "";
	}

	// Only a complete pair applies; an incomplete selection must not filter yet.
	function onDateRangeChange(event: {
		detail: { value: string; date: Date | Date[] | null };
	}): void {
		const { date, value } = event.detail;
		if (
			Array.isArray(date) &&
			date[0] instanceof Date &&
			date[1] instanceof Date
		) {
			setDateRange({
				from: formatIsoDate(date[0]),
				to: formatIsoDate(date[1]),
			});
			return;
		}
		const [from, to] = value.split("/");
		if (
			parseIsoDayStart(from) !== null &&
			parseIsoDayStart(to) !== null
		) {
			setDateRange({ from, to });
			return;
		}
		if (!value) clearDateRange();
	}

	function setSort(value: SavedSort): void {
		sort = value;
		try {
			localStorage.setItem(SORT_KEY, value);
		} catch {
			// Persisting the choice is a nicety, not a requirement.
		}
	}

	function setView(value: SavedView): void {
		view = value;
		try {
			localStorage.setItem(VIEW_KEY, value);
		} catch {
			// Same: the view still switches for this visit.
		}
	}

	function setColumns(value: SavedColumns): void {
		columns = value;
		try {
			localStorage.setItem(COLUMNS_KEY, String(value));
		} catch {
			// Persisting the density is a nicety, not a requirement.
		}
	}

	function exitManageMode(): void {
		manageMode = false;
		selected = new Set();
	}

	function toggleManageMode(): void {
		if (manageMode) exitManageMode();
		else manageMode = true;
	}

	function toggle(item: SavedItem): void {
		manageMode = true;
		const next = new Set(selected);
		if (next.has(item.uri)) next.delete(item.uri);
		else next.add(item.uri);
		selected = next;
	}

	function toggleSelectAll(): void {
		selected = allSelected
			? new Set()
			: new Set(filtered.map((item) => item.uri));
	}

	function openExternally(item: SavedItem): void {
		void session.bridge.openSaved({ uri: item.uri }).catch((caught) => {
			const appError = toAppError(caught);
			toast.error(appError.title, { description: appError.body });
		});
	}

	function open(item: SavedItem): void {
		if (
			item.kind === "image" ||
			item.kind === "video" ||
			item.kind === "audio"
		) {
			startUri = item.uri;
			mediaOpen = true;
			return;
		}
		openExternally(item);
	}

	async function openFolder(): Promise<void> {
		try {
			await session.openSaveFolder();
		} catch (caught) {
			const appError = toAppError(caught);
			toast.error(appError.title, { description: appError.body });
		}
	}

	async function deleteSelected(): Promise<void> {
		if (deleting) return;
		// Close first: the dialog must never linger over an empty selection.
		confirmOpen = false;
		const uris = [...selected];
		if (uris.length === 0) return;
		const count = uris.length;
		const bytes = selectedBytes;
		deleting = true;
		try {
			await session.bridge.deleteSaved({ uris });
			toast.success(`Deleted ${formatCount(count, "file")}`, {
				description: `Freed ${formatBytes(bytes)} from ${destination}`,
			});
			exitManageMode();
			await load();
			await library.refreshSavedKeys().catch(() => {});
		} catch (caught) {
			const appError = toAppError(caught);
			toast.error(appError.title, { description: appError.body });
		} finally {
			deleting = false;
		}
	}

	function cancelDelete(): void {
		confirmOpen = false;
	}

	// Single-file delete from the carousel sheet; mirrors deleteSelected's
	// toast + reload, minus manage-mode teardown (the sheet stays open and
	// its pager clamps to the next/previous slide as the list shrinks).
	async function deleteFromSheet(item: SavedItem): Promise<void> {
		if (deleting) return;
		deleting = true;
		try {
			await session.bridge.deleteSaved({ uris: [item.uri] });
			toast.success(`Deleted ${formatCount(1, "file")}`, {
				description: `Freed ${formatBytes(item.size)} from ${destination}`,
			});
			await load();
			await library.refreshSavedKeys().catch(() => {});
		} catch (caught) {
			const appError = toAppError(caught);
			toast.error(appError.title, { description: appError.body });
		} finally {
			deleting = false;
		}
	}

	function columnsIcon() {
		if (columns === 2) return icon("columns-2");
		if (columns === 3) return icon("columns-3");
		return icon("columns-4");
	}
</script>

<main
	class={[
		"mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4",
		manageMode
			? "pb-[calc(11.5rem_+_env(safe-area-inset-bottom))]"
			: "pb-[calc(5.75rem_+_env(safe-area-inset-bottom))]",
	]}
>
	<div
		class="border-border/60 bg-background/90 sticky top-0 z-40 -mx-4 border-b px-4 pb-2 backdrop-blur"
		style="padding-top: calc(env(safe-area-inset-top, 0px) + 0.75rem)"
	>
		<ScreenHeader title="Saved" subtitle="Files you kept on this phone.">
			{#snippet actions()}
				<Button
					variant={manageMode ? "tonal" : "text"}
					size="s"
					ariaLabel={manageMode
						? "Done selecting"
						: "Select saved files"}
					disabled={items.length === 0}
					onclick={toggleManageMode}
				>
					{manageMode ? "Done" : "Select"}
				</Button>
			{/snippet}
		</ScreenHeader>
	</div>

	{#if items.length > 0}
		<div class="bg-card border-border rounded-md border p-3.5">
			<div class="flex items-center gap-3">
				<div
					class="bg-secondary-container text-on-secondary-container flex size-11 shrink-0 items-center justify-center rounded-xl"
					aria-hidden="true"
				>
					<HardDriveIcon class="size-5" />
				</div>
				<div class="min-w-0 flex-1">
					<p class="truncate text-sm font-semibold tabular-nums">
						{formatBytes(totals.bytes)}
						<span class="text-muted-foreground font-normal">
							· {formatCount(totals.count, "file")}
						</span>
					</p>
					<p class="text-muted-foreground truncate text-xs">
						{destination}
					</p>
				</div>
				<Button
					variant="outlined"
					size="s"
					icon={icon("folder-open")}
					onclick={openFolder}
				>
					Open
				</Button>
			</div>

			<div
				class="bg-muted mt-3 flex h-1.5 overflow-hidden rounded-full"
				aria-hidden="true"
			>
				{#if counts.image > 0}
					<span class="bg-primary" style="flex-grow: {counts.image}"></span>
				{/if}
				{#if counts.video > 0}
					<span class="bg-info" style="flex-grow: {counts.video}"></span>
				{/if}
				{#if counts.audio > 0}
					<span class="bg-success" style="flex-grow: {counts.audio}"></span>
				{/if}
				{#if otherCount > 0}
					<span
						class="bg-muted-foreground"
						style="flex-grow: {otherCount}"
					></span>
				{/if}
			</div>
			{#if kindLegend.length > 0}
				<div
					class="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
				>
					{#each kindLegend as entry (entry.label)}
						<span class="inline-flex items-center gap-1.5">
							<span
								class={["size-2 rounded-full", entry.dot]}
								aria-hidden="true"
							></span>
							{entry.label} {entry.count}
						</span>
					{/each}
				</div>
			{/if}
		</div>

		<FilterChips value={filter} {counts} onchange={setFilter} />

		<TextField
			bind:value={query}
			type="search"
			variant="outlined"
			density="compact"
			label="Search saved files"
			ariaLabel="Search saved files"
			leadingIcon={icon("search")}
			trailingIcon={searchActive ? icon("x") : undefined}
			trailingIconLabel="Clear search"
			class="w-full"
			ontrailing={() => clearSearch()}
		/>

		<div class="flex items-center gap-2">
			<div class="min-w-0 flex-1">
				<Datepicker
					label="Saved between"
					variant="modal"
					selectionMode="range"
					class="w-full"
					value={dateRangeValue}
					onchange={onDateRangeChange}
				/>
			</div>
			{#if dateRangeActive}
				<Button
					variant="text"
					size="s"
					class="shrink-0"
					ariaLabel="Clear date range"
					onclick={clearDateRange}
				>
					Clear
				</Button>
			{/if}
		</div>

		<div class="flex items-center gap-2">
			<p
				class={[
					"text-muted-foreground min-w-0 flex-1 text-xs",
					dateRangeActive ? "" : "truncate",
				]}
				aria-live="polite"
			>
				{#if filter === "all" && !dateRangeActive && !searchActive}
					{formatCount(filtered.length, "file")}
				{:else}
					{filtered.length} of {items.length} files
				{/if}
				{#if searchActive}
					<span> · matching “{query.trim()}”</span>
				{/if}
				{#if dateRangeActive}
					<span> · {dateRangeLabel}</span>
				{/if}
			</p>
			<div class="flex shrink-0 items-center gap-1">
				<Select
					value={sort}
					variant="outlined"
					density="compact"
					label="Sort"
					class="w-[10.5rem]"
					onchange={(event) => {
						const next = event.detail.value;
						if (isSavedSort(next)) setSort(next);
					}}
				>
					{#each SAVED_SORTS as option (option.value)}
						<SelectOption value={option.value}>
							{option.label}
						</SelectOption>
					{/each}
				</Select>
				{#if view === "grid"}
					<button
						bind:this={columnsButton}
						id="saved-columns-menu"
						type="button"
						class="icon-action shrink-0"
						aria-label={`Grid columns: ${columns}`}
					>
						{@html columnsIcon()}
						<span class="sr-only">Grid columns: {columns}</span>
					</button>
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
				{/if}
				<IconButton
					id="saved-view-toggle"
					class="tap-48 shrink-0"
					icon={icon(view === "grid" ? "layout-list" : "layout-grid")}
					ariaLabel={view === "grid"
						? "Switch to list view"
						: "Switch to grid view"}
					onclick={() => setView(view === "grid" ? "list" : "grid")}
				/>
				<Tooltip
					for="saved-view-toggle"
					text={view === "grid"
						? "Switch to list view"
						: "Switch to grid view"}
					position="bottom"
				/>
			</div>
		</div>
	{/if}

	{#if loading}
		{#if view === "grid"}
			<div
				class={gridClass}
				aria-busy="true"
				aria-label="Loading saved files"
			>
				{#each Array(columns * 3) as _, index (index)}
					<Skeleton class="aspect-square rounded-md" />
				{/each}
			</div>
		{:else}
			<div
				class="space-y-2"
				aria-busy="true"
				aria-label="Loading saved files"
			>
				{#each Array(6) as _, index (index)}
					<Skeleton class="h-[72px] w-full rounded-md" />
				{/each}
			</div>
		{/if}
	{:else if error}
		<EmptyState Icon={TriangleAlertIcon} title={error.title} body={error.body}>
			<Button variant="filled" onclick={load}>Try again</Button>
		</EmptyState>
	{:else if items.length === 0}
		<EmptyState
			Icon={BookmarkIcon}
			title="Nothing saved yet"
			body="Tap Save on a status and it lands in {destination}."
		>
			<Button variant="filled" onclick={() => goto("/statuses")}>
				Browse statuses
			</Button>
		</EmptyState>
	{:else if filtered.length === 0 && searchActive}
		<EmptyState
			Icon={BookmarkIcon}
			title="No files match your search"
			body="Nothing is named “{query.trim()}”. Try another name or clear the search."
		>
			<Button variant="outlined" onclick={clearSearch}>
				Clear search
			</Button>
		</EmptyState>
	{:else if filtered.length === 0 && dateRangeActive}
		<EmptyState
			Icon={BookmarkIcon}
			title="Nothing in this date range"
			body="No files were saved between {dateRangeLabel}. Try another range or show everything."
		>
			<Button variant="outlined" onclick={clearDateRange}>
				Show all dates
			</Button>
		</EmptyState>
	{:else if filtered.length === 0}
		<EmptyState
			Icon={BookmarkIcon}
			title="Nothing in this filter"
			body="Try another filter or show everything."
		>
			<Button variant="outlined" onclick={() => setFilter("all")}>
				Show all
			</Button>
		</EmptyState>
	{:else}
		<div class="space-y-4">
			{#each groups as group (group.key)}
				<section class="space-y-2">
					{#if group.label}
						<h2
							class="text-muted-foreground flex items-baseline justify-between px-1 text-xs font-medium tracking-wide uppercase"
						>
							<span>{group.label}</span>
							<span class="tabular-nums">{group.items.length}</span>
						</h2>
					{/if}
					{#if view === "grid"}
						<div class={gridClass}>
							{#each group.items as item (item.uri)}
								<SavedCard
									{item}
									selected={selected.has(item.uri)}
									{manageMode}
									compact={columns === 4}
									onopen={open}
									ontoggle={toggle}
								/>
							{/each}
						</div>
					{:else}
						<div
							class="divide-border bg-card divide-y overflow-hidden rounded-md border"
						>
							{#each group.items as item (item.uri)}
								<SavedListRow
									{item}
									selected={selected.has(item.uri)}
									{manageMode}
									onopen={open}
									ontoggle={toggle}
								/>
							{/each}
						</div>
					{/if}
				</section>
			{/each}
		</div>
	{/if}
</main>

{#if manageMode && items.length > 0}
	<div
		class="bg-popover text-popover-foreground border-border fixed inset-x-0 bottom-0 z-50 border-t shadow-lg"
		style="padding-bottom: max(0.5rem, env(safe-area-inset-bottom));"
	>
		<div class="mx-auto max-w-md space-y-2 px-4 pt-2">
			<div class="flex items-center gap-2">
				<Button
					variant="outlined"
					size="s"
					icon={icon(allSelected ? "check-check" : "square-check-big")}
					disabled={filtered.length === 0}
					onclick={toggleSelectAll}
				>
					{allSelected ? "Clear" : "Select all"}
				</Button>
				<p class="flex-1 text-right text-xs" aria-live="polite">
					{#if selected.size > 0}
						<span class="text-sm font-medium">
							{selected.size} selected
						</span>
						<span class="text-muted-foreground tabular-nums">
							· {formatBytes(selectedBytes)}
						</span>
					{:else}
						<span class="text-muted-foreground">Tap files to select</span>
					{/if}
				</p>
			</div>
			<div class="flex gap-2">
				<Button
					variant="text"
					size="s"
					class="grid flex-1"
					disabled={deleting}
					onclick={exitManageMode}
				>
					Cancel
				</Button>
				<Button
					variant="filled"
					size="s"
					class="grid flex-1"
					icon={icon("trash")}
					style="--mtrl-sys-color-primary: var(--mtrl-sys-color-error); --mtrl-sys-color-on-primary: var(--mtrl-sys-color-on-error);"
					disabled={selected.size === 0 || deleting}
					onclick={() => (confirmOpen = true)}
				>
					Delete
				</Button>
			</div>
		</div>
	</div>
{:else}
	<BottomNav />
{/if}

<AppDialog
	open={confirmOpen}
	headline={`Delete ${formatCount(selected.size, "file")}?`}
	onclose={cancelDelete}
>
	<p class="text-sm leading-relaxed">
		This removes {formatCount(selected.size, "file")} ({formatBytes(
			selectedBytes,
		)}) from {destination}. It cannot be undone.
	</p>
	{#snippet actions()}
		<Button variant="text" onclick={cancelDelete}>Cancel</Button>
		<Button
			variant="text"
			style="--mtrl-button-text-color: var(--mtrl-sys-color-error)"
			onclick={deleteSelected}
		>
			Delete
		</Button>
	{/snippet}
</AppDialog>

<SavedMediaSheet
	bind:open={mediaOpen}
	items={filtered}
	{startUri}
	onexternal={openExternally}
	ondelete={deleteFromSheet}
	onclose={onSheetClose}
/>
