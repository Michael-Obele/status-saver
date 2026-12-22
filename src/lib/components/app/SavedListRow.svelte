<script lang="ts">
    import type { SavedItem } from "#lib/types";
    import { formatAge, formatBytes, formatDateTime } from "#lib/format";
    import { kindLabel } from "#lib/media";
    import { longPress } from "#lib/actions/longpress";
    import CheckIcon from "@lucide/svelte/icons/check";
    import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
    import ClockIcon from "@lucide/svelte/icons/clock";
    import { kindIcon } from "./kind-icon";

    interface Props {
        item: SavedItem;
        selected?: boolean;
        manageMode?: boolean;
        onopen: (item: SavedItem) => void;
        ontoggle: (item: SavedItem) => void;
    }

    let {
        item,
        selected = false,
        manageMode = false,
        onopen,
        ontoggle,
    }: Props = $props();

    const Icon = $derived(kindIcon(item.kind));

    const label = $derived(
        [
            kindLabel(item.kind),
            formatBytes(item.size),
            `saved ${formatDateTime(item.savedAt)}`,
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
    class={[
        "focus-visible:ring-ring flex min-h-[72px] w-full items-center gap-3 px-3 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:outline-none",
        selected ? "bg-accent/60" : "hover:bg-muted/40 active:bg-muted/60",
    ]}
    aria-label={label}
    aria-pressed={manageMode ? selected : undefined}
    onclick={activate}
    use:longPress={{ onlongpress: () => ontoggle(item) }}
    oncontextmenu={(event) => event.preventDefault()}
>
    <span
        class="bg-muted flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md"
    >
        {#if item.thumbUrl}
            <img
                src={item.thumbUrl}
                alt=""
                class="size-full object-cover"
                loading="lazy"
                decoding="async"
            />
        {:else}
            <Icon class="text-muted-foreground size-6" aria-hidden="true" />
        {/if}
    </span>

    <span class="min-w-0 flex-1">
        <span class="flex items-baseline gap-2">
            <span class="truncate text-sm font-medium">
                {kindLabel(item.kind)}
            </span>
            <span class="text-muted-foreground shrink-0 text-xs tabular-nums">
                {formatBytes(item.size)}
            </span>
        </span>
        <span
            class="text-muted-foreground mt-0.5 flex items-center gap-1 text-xs"
        >
            <ClockIcon class="size-3 shrink-0" aria-hidden="true" />
            <span class="shrink-0">Saved {formatAge(item.savedAt)}</span>
            <span aria-hidden="true">·</span>
            <span class="truncate">{item.album}</span>
        </span>
    </span>

    {#if manageMode}
        <span
            class={[
                "flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                selected
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border bg-muted text-transparent",
            ]}
            aria-hidden="true"
        >
            {#if selected}
                <CheckIcon class="size-3.5" />
            {/if}
        </span>
    {:else}
        <ChevronRightIcon
            class="text-muted-foreground size-4 shrink-0"
            aria-hidden="true"
        />
    {/if}
</button>
