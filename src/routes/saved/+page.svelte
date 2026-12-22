<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import ArrowUpDownIcon from "@lucide/svelte/icons/arrow-up-down";
    import BookmarkIcon from "@lucide/svelte/icons/bookmark";
    import CheckCheckIcon from "@lucide/svelte/icons/check-check";
    import Columns2Icon from "@lucide/svelte/icons/columns-2";
    import Columns3Icon from "@lucide/svelte/icons/columns-3";
    import Columns4Icon from "@lucide/svelte/icons/columns-4";
    import FolderOpenIcon from "@lucide/svelte/icons/folder-open";
    import HardDriveIcon from "@lucide/svelte/icons/hard-drive";
    import LayoutGridIcon from "@lucide/svelte/icons/layout-grid";
    import LayoutListIcon from "@lucide/svelte/icons/layout-list";
    import SquareCheckBigIcon from "@lucide/svelte/icons/square-check-big";
    import TrashIcon from "@lucide/svelte/icons/trash";
    import TriangleAlertIcon from "@lucide/svelte/icons/triangle-alert";
    import { toast } from "#lib/toast.svelte";
    import EmptyState from "#lib/components/app/EmptyState.svelte";
    import FilterChips from "#lib/components/app/FilterChips.svelte";
    import SavedCard from "#lib/components/app/SavedCard.svelte";
    import SavedListRow from "#lib/components/app/SavedListRow.svelte";
    import SavedMediaSheet from "#lib/components/app/SavedMediaSheet.svelte";
    import BottomNav from "#lib/components/layout/BottomNav.svelte";
    import ScreenHeader from "#lib/components/layout/ScreenHeader.svelte";
    import {
        AlertDialog,
        AlertDialogContent,
        AlertDialogDescription,
        AlertDialogFooter,
        AlertDialogHeader,
        AlertDialogTitle,
    } from "#lib/components/ui/alert-dialog";
    import { Button } from "#lib/components/ui/button";
    import {
        DropdownMenu,
        DropdownMenuContent,
        DropdownMenuLabel,
        DropdownMenuRadioGroup,
        DropdownMenuRadioItem,
        DropdownMenuTrigger,
    } from "#lib/components/ui/dropdown-menu";
    import {
        Select,
        SelectContent,
        SelectItem,
        SelectTrigger,
        SelectValue,
    } from "#lib/components/ui/select";
    import { Skeleton } from "#lib/components/ui/skeleton";
    import { formatBytes, formatCount } from "#lib/format";
    import { toAppError } from "#lib/native/errors";
    import {
        SAVED_COLUMNS,
        SAVED_SORTS,
        filterAndSortSaved,
        groupSavedByDate,
        isDateSort,
        isSavedColumns,
        isSavedSort,
        savedCounts,
        savedTotals,
        type SavedColumns,
        type SavedSort,
        type SavedView,
    } from "#lib/saved";
    import { getLibrary } from "#lib/state/library.svelte";
    import { getSession } from "#lib/state/session.svelte";
    import type { AppError, FilterKind, SavedItem } from "#lib/types";

    const session = getSession();
    const library = getLibrary();

    const SORT_KEY = "status-saver:saved-sort";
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
    let sort = $state<SavedSort>("newest");
    let view = $state<SavedView>("grid");
    let columns = $state<SavedColumns>(3);
    let selected = $state<Set<string>>(new Set());
    let manageMode = $state(false);
    let confirmOpen = $state(false);
    let mediaOpen = $state(false);
    let startUri = $state<string | null>(null);

    const destination = $derived(session.saveDestination);
    const counts = $derived(savedCounts(items));
    const totals = $derived(savedTotals(items));
    const otherCount = $derived(
        items.length - counts.image - counts.video - counts.audio,
    );
    const filtered = $derived(filterAndSortSaved(items, filter, sort));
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
        filtered.length > 0 &&
            filtered.every((item) => selected.has(item.uri)),
    );
    const groups = $derived.by(() =>
        isDateSort(sort)
            ? groupSavedByDate(filtered)
            : [{ key: "all", label: "", items: filtered }],
    );
    const kindLegend = $derived(
        [
            { label: "Photos", count: counts.image, dot: "bg-primary" },
            { label: "Videos", count: counts.video, dot: "bg-warning" },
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
        try {
            const storedSort = localStorage.getItem(SORT_KEY);
            if (isSavedSort(storedSort)) sort = storedSort;
            const storedView = localStorage.getItem(VIEW_KEY);
            if (storedView === "grid" || storedView === "list") view = storedView;
            const storedColumns = Number(localStorage.getItem(COLUMNS_KEY));
            if (isSavedColumns(storedColumns)) columns = storedColumns;
        } catch {
            // A disabled or private store just keeps the defaults.
        }
        await session.refresh();
        await load();
    });

    async function load(): Promise<void> {
        loading = true;
        try {
            items = await session.bridge.listSaved();
            error = null;
        } catch (caught) {
            error = toAppError(caught);
        } finally {
            loading = false;
        }
    }

    function setFilter(value: FilterKind): void {
        filter = value;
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
        // Close first: the dialog must never linger over an empty selection.
        confirmOpen = false;
        const uris = [...selected];
        if (uris.length === 0) return;
        const count = uris.length;
        const bytes = selectedBytes;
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
        }
    }

    function cancelDelete(): void {
        confirmOpen = false;
    }
</script>

<main
    class={[
        "mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4",
        manageMode
            ? "pb-[calc(11rem_+_env(safe-area-inset-bottom))]"
            : "pb-[calc(5.5rem_+_env(safe-area-inset-bottom))]",
    ]}
>
    <div
        class="sticky top-0 z-40 -mx-4 border-b border-border/60 bg-background/90 px-4 pb-2 backdrop-blur"
        style="padding-top: calc(env(safe-area-inset-top, 0px) + 0.75rem)"
    >
        <ScreenHeader
            title="Saved"
            subtitle="Files you kept on this phone."
        >
            {#snippet actions()}
                <Button
                    variant={manageMode ? "secondary" : "ghost"}
                    size="sm"
                    class="h-11 rounded-md px-3"
                    aria-pressed={manageMode}
                    aria-label={manageMode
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
        <div class="bg-card rounded-lg border p-3">
            <div class="flex items-center gap-3">
                <div
                    class="bg-accent text-accent-foreground flex size-10 shrink-0 items-center justify-center rounded-md"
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
                    variant="outline"
                    class="h-11 shrink-0"
                    onclick={openFolder}
                >
                    <FolderOpenIcon class="size-4" aria-hidden="true" />
                    Open
                </Button>
            </div>

            <div
                class="bg-muted mt-3 flex h-1.5 overflow-hidden rounded-full"
                aria-hidden="true"
            >
                {#if counts.image > 0}
                    <span
                        class="bg-primary"
                        style="flex-grow: {counts.image}"
                    ></span>
                {/if}
                {#if counts.video > 0}
                    <span
                        class="bg-warning"
                        style="flex-grow: {counts.video}"
                    ></span>
                {/if}
                {#if counts.audio > 0}
                    <span
                        class="bg-success"
                        style="flex-grow: {counts.audio}"
                    ></span>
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
                                class={["size-1.5 rounded-full", entry.dot]}
                                aria-hidden="true"
                            ></span>
                            {entry.label} {entry.count}
                        </span>
                    {/each}
                </div>
            {/if}
        </div>

        <FilterChips value={filter} {counts} onchange={setFilter} />

        <div class="flex items-center gap-2">
            <p
                class="text-muted-foreground min-w-0 flex-1 truncate text-xs"
                aria-live="polite"
            >
                {#if filter === "all"}
                    {formatCount(filtered.length, "file")}
                {:else}
                    {filtered.length} of {items.length} files
                {/if}
            </p>
            <div class="flex shrink-0 items-center gap-2">
                <Select
                    type="single"
                    items={[...SAVED_SORTS]}
                    value={sort}
                    onValueChange={(value) => {
                        if (isSavedSort(value)) setSort(value);
                    }}
                >
                    <SelectTrigger
                        class="h-11 min-w-[10.5rem] rounded-md"
                        aria-label="Sort saved files"
                    >
                        <ArrowUpDownIcon class="size-4" aria-hidden="true" />
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {#each SAVED_SORTS as option (option.value)}
                            <SelectItem value={option.value}>
                                {option.label}
                            </SelectItem>
                        {/each}
                    </SelectContent>
                </Select>
                {#if view === "grid"}
                    <DropdownMenu>
                        <DropdownMenuTrigger>
                            {#snippet child({ props })}
                                <Button
                                    {...props}
                                    variant="outline"
                                    size="icon"
                                    class="size-11 shrink-0 rounded-md"
                                    aria-label={`Grid columns: ${columns}`}
                                >
                                    {#if columns === 2}
                                        <Columns2Icon
                                            class="size-4"
                                            aria-hidden="true"
                                        />
                                    {:else if columns === 3}
                                        <Columns3Icon
                                            class="size-4"
                                            aria-hidden="true"
                                        />
                                    {:else}
                                        <Columns4Icon
                                            class="size-4"
                                            aria-hidden="true"
                                        />
                                    {/if}
                                </Button>
                            {/snippet}
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" class="w-52">
                            <DropdownMenuLabel>Grid columns</DropdownMenuLabel>
                            <DropdownMenuRadioGroup
                                value={String(columns)}
                                onValueChange={(value) => {
                                    const next = Number(value);
                                    if (isSavedColumns(next)) setColumns(next);
                                }}
                            >
                                {#each SAVED_COLUMNS as option (option)}
                                    <DropdownMenuRadioItem
                                        value={String(option)}
                                        closeOnSelect={true}
                                    >
                                        {COLUMN_LABELS[option]}
                                    </DropdownMenuRadioItem>
                                {/each}
                            </DropdownMenuRadioGroup>
                        </DropdownMenuContent>
                    </DropdownMenu>
                {/if}
                <Button
                    variant="outline"
                    size="icon"
                    class="size-11 shrink-0 rounded-md"
                    aria-label={view === "grid"
                        ? "Switch to list view"
                        : "Switch to grid view"}
                    onclick={() => setView(view === "grid" ? "list" : "grid")}
                >
                    {#if view === "grid"}
                        <LayoutListIcon class="size-4" aria-hidden="true" />
                    {:else}
                        <LayoutGridIcon class="size-4" aria-hidden="true" />
                    {/if}
                </Button>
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
                    <Skeleton class="h-[72px] w-full rounded-lg" />
                {/each}
            </div>
        {/if}
    {:else if error}
        <EmptyState
            Icon={TriangleAlertIcon}
            title={error.title}
            body={error.body}
        >
            <Button class="h-11" onclick={load}>Try again</Button>
        </EmptyState>
    {:else if items.length === 0}
        <EmptyState
            Icon={BookmarkIcon}
            title="Nothing saved yet"
            body="Tap Save on a status and it lands in {destination}."
        >
            <Button class="h-11" onclick={() => goto("/statuses")}>
                Browse statuses
            </Button>
        </EmptyState>
    {:else if filtered.length === 0}
        <EmptyState
            Icon={BookmarkIcon}
            title="Nothing in this filter"
            body="Try another filter or show everything."
        >
            <Button variant="outline" class="h-11" onclick={() => setFilter("all")}>
                Show all
            </Button>
        </EmptyState>
    {:else}
        <div class="space-y-4">
            {#each groups as group (group.key)}
                <section class="space-y-2">
                    {#if group.label}
                        <h2
                            class="text-muted-foreground flex items-baseline justify-between text-xs font-medium tracking-wide uppercase"
                        >
                            <span>{group.label}</span>
                            <span class="tabular-nums">
                                {group.items.length}
                            </span>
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
                            class="divide-border bg-card divide-y overflow-hidden rounded-lg border"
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
        class="bg-popover text-popover-foreground fixed inset-x-0 bottom-0 z-50 border-t shadow-lg"
        style="padding-bottom: max(0.5rem, env(safe-area-inset-bottom));"
    >
        <div class="mx-auto max-w-md space-y-2 px-4 pt-2">
            <div class="flex items-center gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    class="h-10 gap-1.5"
                    disabled={filtered.length === 0}
                    onclick={toggleSelectAll}
                >
                    {#if allSelected}
                        <CheckCheckIcon class="size-4" aria-hidden="true" />
                        Clear
                    {:else}
                        <SquareCheckBigIcon
                            class="size-4"
                            aria-hidden="true"
                        />
                        Select all
                    {/if}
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
                        <span class="text-muted-foreground">
                            Tap files to select
                        </span>
                    {/if}
                </p>
            </div>
            <div class="flex gap-2">
                <Button
                    variant="ghost"
                    class="h-11 flex-1"
                    onclick={exitManageMode}
                >
                    Cancel
                </Button>
                <Button
                    variant="destructive"
                    class="h-11 flex-1"
                    disabled={selected.size === 0}
                    onclick={() => (confirmOpen = true)}
                >
                    <TrashIcon class="size-4" aria-hidden="true" />
                    Delete
                </Button>
            </div>
        </div>
    </div>
{:else}
    <BottomNav />
{/if}

<AlertDialog bind:open={confirmOpen}>
    <AlertDialogContent>
        <AlertDialogHeader>
            <AlertDialogTitle>
                Delete {formatCount(selected.size, "file")}?
            </AlertDialogTitle>
            <AlertDialogDescription>
                This removes {formatCount(selected.size, "file")} ({formatBytes(
                    selectedBytes,
                )}) from {destination}. It cannot be undone.
            </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
            <Button variant="outline" class="h-11" onclick={cancelDelete}>
                Cancel
            </Button>
            <Button
                variant="destructive"
                class="h-11"
                onclick={deleteSelected}
            >
                <TrashIcon class="size-4" aria-hidden="true" />
                Delete
            </Button>
        </AlertDialogFooter>
    </AlertDialogContent>
</AlertDialog>

<SavedMediaSheet
    bind:open={mediaOpen}
    items={filtered}
    {startUri}
    onexternal={openExternally}
/>
