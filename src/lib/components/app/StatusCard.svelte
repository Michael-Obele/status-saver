<script lang="ts">
    import type { StatusItem } from "#lib/types";
    import { formatBytes, formatExpiry } from "#lib/format";
    import { kindArticle } from "#lib/media";
    import { longPress } from "#lib/actions/longpress";
    import BriefcaseIcon from "@lucide/svelte/icons/briefcase";
    import CheckIcon from "@lucide/svelte/icons/check";
    import MicIcon from "@lucide/svelte/icons/mic";
    import PlayIcon from "@lucide/svelte/icons/play";
    import { Badge } from "#lib/components/ui/badge";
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
        `${kindArticle(item.kind)}, ${formatBytes(item.size)}, ${formatExpiry(item.expiresAt) ?? "expires soon"}, ${isNew ? "not seen" : "seen"}, ${saved ? "saved" : "not saved"}`,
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
        "group bg-muted focus-visible:ring-ring relative aspect-square overflow-hidden rounded-md border text-left transition-transform focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.98]",
        selected
            ? "ring-primary ring-2 ring-offset-2 ring-offset-background"
            : "border-border/60",
    ]}
    aria-label={label}
    aria-pressed={selectionMode ? selected : undefined}
    onclick={activate}
    use:longPress={{ onlongpress: () => ontoggle(item) }}
    oncontextmenu={(event) => event.preventDefault()}
>
    <Thumb {item} />

    {#if item.flavor === "business"}
        <Badge
            variant="outline"
            class="bg-background/85 absolute top-1.5 left-1.5 size-6 rounded-md p-0 backdrop-blur"
        >
            <BriefcaseIcon aria-hidden="true" />
            <span class="sr-only">WhatsApp Business</span>
        </Badge>
    {/if}

    {#if selected}
        <Badge class="absolute top-1.5 right-1.5 size-6 rounded-md p-0">
            <CheckIcon aria-hidden="true" />
        </Badge>
    {:else if isNew && !saved}
        <Badge class="absolute top-1.5 right-1.5 px-1.5 text-[10px] font-semibold">
            New
        </Badge>
    {/if}

    {#if saved}
        <Badge
            variant="outline"
            class={[
                "bg-background/90 gap-0.5 px-1.5 text-[10px] font-semibold backdrop-blur",
                item.flavor === "business"
                    ? "absolute top-9 left-1.5"
                    : "absolute top-1.5 left-1.5",
            ]}
            aria-hidden="true"
        >
            <CheckIcon />
            <span>Saved</span>
        </Badge>
    {/if}

    {#if overlay}
        <Badge
            class="bg-foreground/70 text-background absolute bottom-1.5 left-1.5 gap-1 px-1.5 text-[10px] font-medium tabular-nums backdrop-blur"
        >
            {#if item.kind === "video"}
                <PlayIcon aria-hidden="true" />
            {:else if item.kind === "audio"}
                <MicIcon aria-hidden="true" />
            {/if}
            {overlay}
        </Badge>
    {/if}
</button>
