<script lang="ts">
    import ExternalLinkIcon from "@lucide/svelte/icons/external-link";
    import LoaderCircleIcon from "@lucide/svelte/icons/loader-circle";
    import MicIcon from "@lucide/svelte/icons/mic";
    import TriangleAlertIcon from "@lucide/svelte/icons/triangle-alert";
    import VideoPlayer from "#lib/components/app/VideoPlayer.svelte";
    import ZoomableImage from "#lib/components/app/ZoomableImage.svelte";
    import { kindIcon } from "#lib/components/app/kind-icon";
    import { Button } from "#lib/components/ui/button";
    import * as Carousel from "#lib/components/ui/carousel/index.js";
    import type {
        CarouselAPI,
        CarouselOptions,
    } from "#lib/components/ui/carousel/context.js";
    import {
        Sheet,
        SheetContent,
        SheetDescription,
        SheetFooter,
        SheetHeader,
        SheetTitle,
    } from "#lib/components/ui/sheet";
    import { formatAge, formatBytes } from "#lib/format";
    import { kindLabel } from "#lib/media";
    import { toAppError } from "#lib/native/errors";
    import { getSession } from "#lib/state/session.svelte";
    import type { SavedItem, StatusKind } from "#lib/types";

    interface Props {
        open?: boolean;
        items: SavedItem[];
        startUri: string | null;
        onexternal: (item: SavedItem) => void;
    }

    let {
        open = $bindable(false),
        items,
        startUri,
        onexternal,
    }: Props = $props();

    const session = getSession();

    let api = $state<CarouselAPI>();
    let current = $state(0);
    let imageZoomed = $state(false);
    let previewUrl = $state<string | null>(null);
    let loading = $state(false);
    let error = $state<string | null>(null);

    const slides = $derived(items);
    const active = $derived(slides[current]);
    // The tapped item, read from startUri; 0 when it is not in the pager.
    const startIndex = $derived.by(() => {
        const index = startUri
            ? slides.findIndex((slide) => slide.uri === startUri)
            : -1;
        return index < 0 ? 0 : index;
    });
    const label = $derived(
        active
            ? `${kindLabel(active.kind)}, ${formatBytes(active.size)}`
            : "Saved file",
    );
    const stageClass = $derived.by(() => {
        switch (active?.kind) {
            case "image":
                return "h-[min(62dvh,36rem)]";
            case "audio":
                return "min-h-48";
            case "video":
                return "h-[min(58dvh,32rem)]";
            default:
                return "min-h-40";
        }
    });

    function isPreviewable(kind: StatusKind): boolean {
        return kind === "image" || kind === "video" || kind === "audio";
    }

    const carouselOptions: CarouselOptions = $derived({
        align: "center",
        containScroll: "trimSnaps",
        startIndex,
        // Read at gesture time: a zoomed image owns the pointer, and drags
        // starting on the video scrubber belong to the seek slider.
        watchDrag: (_api, evt) =>
            !imageZoomed &&
            !(evt.target instanceof Element &&
                evt.target.closest("[data-scrubber]")),
    });

    // Open on the tapped item; the options re-init when the pager or
    // startIndex changes, and this keeps the position in step once mounted.
    $effect(() => {
        if (!open) {
            // The sheet content unmounts, so the old embla instance is dead.
            api = undefined;
            return;
        }
        current = startIndex;
        api?.scrollTo(startIndex, true);
    });

    // Keep current in step with embla; reInit drops listeners, so re-register.
    $effect(() => {
        const carousel = api;
        if (!carousel) return;
        slides.length;
        carousel.reInit();
        const onSelect = () => {
            current = carousel.selectedScrollSnap();
        };
        onSelect();
        carousel.on("select", onSelect);
        carousel.on("reInit", onSelect);
        return () => {
            carousel.off("select", onSelect);
            carousel.off("reInit", onSelect);
        };
    });

    // A fresh slide starts unzoomed, so the carousel can drag again.
    $effect(() => {
        active?.uri;
        imageZoomed = false;
    });

    // One preview token per opening/slide. A token that arrives after the
    // sheet closed or the slide changed is released at once, and cleanup
    // releases the one this run holds, so nothing leaks across slides.
    $effect(() => {
        const isOpen = open;
        const currentItem = active;
        if (!isOpen || !currentItem || !isPreviewable(currentItem.kind)) {
            previewUrl = null;
            loading = false;
            error = null;
            return;
        }
        let cancelled = false;
        let heldToken: string | null = null;
        loading = true;
        error = null;
        previewUrl = null;
        void session.bridge
            .prepareSavedPreview({ uri: currentItem.uri })
            .then(({ url, token }) => {
                if (cancelled) {
                    void session.bridge.releasePreview({ token }).catch(() => {});
                    return;
                }
                heldToken = token;
                previewUrl = url;
                loading = false;
            })
            .catch((caught) => {
                if (cancelled) return;
                error = toAppError(caught).title;
                loading = false;
            });
        return () => {
            cancelled = true;
            if (heldToken) {
                void session.bridge
                    .releasePreview({ token: heldToken })
                    .catch(() => {});
                heldToken = null;
            }
            previewUrl = null;
            loading = false;
            error = null;
        };
    });

    function openExternally(): void {
        const chosen = active;
        if (!chosen) return;
        // Close first so the preview token is released before the app switch.
        open = false;
        onexternal(chosen);
    }
</script>

<Sheet bind:open>
    <SheetContent
        side="bottom"
        class="rounded-t-md pb-[calc(env(safe-area-inset-bottom)+1rem)] max-h-[92dvh] overflow-y-auto"
    >
        <SheetHeader>
            <SheetTitle>
                {active ? kindLabel(active.kind) : "Saved file"}
            </SheetTitle>
            <SheetDescription>
                {#if active}
                    Saved {formatAge(active.savedAt)} · {formatBytes(active.size)} ·
                    {active.album}
                {/if}
            </SheetDescription>
            <p
                class="text-muted-foreground text-xs tabular-nums"
                aria-live="polite"
            >
                {slides.length > 0 ? Math.min(current + 1, slides.length) : 0} of
                {slides.length}
            </p>
        </SheetHeader>

        {#if slides.length > 0}
            <Carousel.Root
                opts={carouselOptions}
                setApi={(next) => (api = next)}
                aria-label="Saved media"
            >
                <Carousel.Content class="-ms-0">
                    {#each slides as slide, i (slide.uri)}
                        {@const Icon = kindIcon(slide.kind)}
                        <Carousel.Item
                            class="px-4"
                            aria-label="{i + 1} of {slides.length}"
                        >
                            {#if slide.uri === active?.uri}
                                <div
                                    class={[
                                        "bg-black flex w-full items-center justify-center overflow-hidden rounded-md",
                                        stageClass,
                                    ]}
                                >
                                    {#if !isPreviewable(slide.kind)}
                                        <p class="px-6 text-center text-sm text-white/80">
                                            This file can't be previewed here.
                                        </p>
                                    {:else if error}
                                        <div
                                            class="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-white"
                                        >
                                            <TriangleAlertIcon
                                                class="size-8"
                                                aria-hidden="true"
                                            />
                                            <p class="text-sm font-medium">
                                                {error}
                                            </p>
                                            <p class="text-xs text-white/70">
                                                You can still open it in another
                                                app.
                                            </p>
                                        </div>
                                    {:else if loading || !previewUrl}
                                        <LoaderCircleIcon
                                            class="size-8 animate-spin text-white"
                                            aria-label="Loading media"
                                        />
                                    {:else if slide.kind === "image"}
                                        {#key slide.uri}
                                            <ZoomableImage
                                                src={previewUrl}
                                                alt={label}
                                                onzoomchange={(next) =>
                                                    (imageZoomed = next)}
                                            />
                                        {/key}
                                    {:else if slide.kind === "video"}
                                        <VideoPlayer
                                            src={previewUrl}
                                            poster={slide.thumbUrl}
                                            {label}
                                            onerror={() =>
                                                (error =
                                                    "Can't play this video here")}
                                        />
                                    {:else if slide.kind === "audio"}
                                        <div
                                            class="flex w-full max-w-sm flex-col items-center gap-6 px-6"
                                        >
                                            <div
                                                class="bg-accent text-accent-foreground flex size-20 items-center justify-center rounded-md"
                                            >
                                                <MicIcon
                                                    class="size-9"
                                                    aria-hidden="true"
                                                />
                                            </div>
                                            <audio
                                                src={previewUrl}
                                                controls
                                                class="w-full"
                                                aria-label={label}
                                                onerror={() =>
                                                    (error =
                                                        "Can't play this voice note here")}
                                            ></audio>
                                        </div>
                                    {/if}
                                </div>
                            {:else}
                                <div
                                    class="flex h-full min-h-48 items-center justify-center opacity-50"
                                >
                                    {#if slide.thumbUrl}
                                        <img
                                            src={slide.thumbUrl}
                                            alt=""
                                            class="max-h-full max-w-full rounded-md object-contain"
                                            draggable="false"
                                        />
                                    {:else}
                                        <span
                                            class="text-muted-foreground flex flex-col items-center gap-2 text-xs"
                                        >
                                            <Icon
                                                class="size-6"
                                                aria-hidden="true"
                                            />
                                            {kindLabel(slide.kind)}
                                        </span>
                                    {/if}
                                </div>
                            {/if}
                        </Carousel.Item>
                    {/each}
                </Carousel.Content>
            </Carousel.Root>
        {/if}

        {#if active}
            <SheetFooter>
                <Button
                    variant="outline"
                    class="h-12 w-full"
                    onclick={openExternally}
                >
                    <ExternalLinkIcon class="size-4" aria-hidden="true" />
                    Open in another app
                </Button>
            </SheetFooter>
        {/if}
    </SheetContent>
</Sheet>
