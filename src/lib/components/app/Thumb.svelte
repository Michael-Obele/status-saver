<script lang="ts">
    import { kindLabel } from "#lib/media";
    import { thumbCache } from "#lib/thumbCache";
    import type { StatusItem } from "#lib/types";
    import { kindIcon } from "./kind-icon";

    interface Props {
        item: StatusItem;
    }

    let { item }: Props = $props();

    let fetched = $state<{ key: string; url: string } | null>(null);
    // The URL that just failed to load, per key: hides the broken <img> while
    // one refetch heals it (list-time URLs go stale when the native cache is
    // cleared or evicted, even though the same path regenerates on demand).
    let broken = $state<{ key: string; url: string } | null>(null);
    // Plain (non-reactive) record of the broken URL already retried this
    // mount: a second error for it keeps the kind icon instead of looping.
    let retriedKey: string | null = null;
    let retriedUrl: string | null = null;

    const rawUrl = $derived(
        item.thumbUrl ??
            (fetched?.key === item.key
                ? fetched.url
                : thumbCache.peek(item.key)),
    );
    const url = $derived(
        rawUrl && !(broken?.key === item.key && broken.url === rawUrl)
            ? rawUrl
            : null,
    );

    const Icon = $derived(kindIcon(item.kind));

    function onThumbError(event: Event): void {
        const failedUrl = (
            event.currentTarget as HTMLImageElement
        ).getAttribute("src");
        if (!failedUrl || failedUrl !== url) return;
        broken = { key: item.key, url: failedUrl };
        // Already retried this URL this mount: stay on the icon, never loop.
        if (retriedKey === item.key && retriedUrl === failedUrl) return;
        thumbCache.invalidate(item.key);
    }

    $effect(() => {
        if (url) return;
        const key = item.key;
        if (broken?.key === key) {
            if (retriedKey === key && retriedUrl === broken.url) return;
            retriedKey = key;
            retriedUrl = broken.url;
        }
        let cancelled = false;
        void thumbCache
            .get(key)
            .then((result) => {
                if (cancelled) return;
                fetched = { key, url: result };
                if (broken?.key === key) broken = null;
            })
            .catch(() => {
                // Not cached: the next mount retries.
            });
        return () => {
            cancelled = true;
        };
    });
</script>

{#if url}
    <img
        src={url}
        alt=""
        class="absolute inset-0 size-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
        loading="lazy"
        decoding="async"
        onerror={onThumbError}
    />
{:else}
    <span
        class="text-muted-foreground absolute inset-0 flex flex-col items-center justify-center gap-1"
    >
        <Icon class="size-8" aria-hidden="true" />
        <span class="text-xs">{kindLabel(item.kind)}</span>
    </span>
{/if}
