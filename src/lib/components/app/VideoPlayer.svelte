<script lang="ts">
    import { onDestroy, untrack } from "svelte";
    import GaugeIcon from "@lucide/svelte/icons/gauge";
    import MaximizeIcon from "@lucide/svelte/icons/maximize";
    import MinimizeIcon from "@lucide/svelte/icons/minimize";
    import PauseIcon from "@lucide/svelte/icons/pause";
    import PlayIcon from "@lucide/svelte/icons/play";
    import RotateCcwIcon from "@lucide/svelte/icons/rotate-ccw";
    import RotateCwIcon from "@lucide/svelte/icons/rotate-cw";
    import Volume2Icon from "@lucide/svelte/icons/volume-2";
    import VolumeXIcon from "@lucide/svelte/icons/volume-x";
    import { Badge } from "#lib/components/ui/badge";
    import { Button, buttonVariants } from "#lib/components/ui/button";
    import {
        DropdownMenu,
        DropdownMenuContent,
        DropdownMenuRadioGroup,
        DropdownMenuRadioItem,
        DropdownMenuTrigger,
    } from "#lib/components/ui/dropdown-menu";
    import { Slider } from "#lib/components/ui/slider";
    import { cn } from "#lib/utils";

    interface Props {
        src: string;
        poster?: string | null;
        label: string;
        onerror?: () => void;
    }

    let { src, poster = null, label, onerror }: Props = $props();

    const SPEEDS = [0.5, 1, 1.25, 1.5, 2];

    let containerEl = $state<HTMLElement | null>(null);
    let videoEl = $state<HTMLVideoElement | null>(null);
    let previewEl = $state<HTMLVideoElement | null>(null);
    let duration = $state(0);
    let ratio = $state(16 / 9);
    let metadataLoaded = $state(false);
    let stageW = $state(0);
    let stageH = $state(0);
    let currentTime = $state(0);
    let previewTime = $state(0);
    let scrubbing = $state(false);
    let scrubDirty = $state(false);
    let isFullscreen = $state(false);
    let playing = $state(false);
    let started = $state(false);
    let muted = $state(false);
    let speed = $state(1);

    const displayTime = $derived(scrubbing ? previewTime : currentTime);
    const sliderValue = $derived(scrubbing ? previewTime : currentTime);
    const previewPct = $derived(duration > 0 ? (previewTime / duration) * 100 : 0);
    // JS-measured stage: largest box of the video's aspect that fits the stage.
    const boxW = $derived(
        ratio > 0 && stageW > 0 && stageH > 0 ? Math.min(stageW, stageH * ratio) : 0,
    );
    const boxH = $derived(boxW > 0 ? boxW / ratio : 0);

    // New source: pause the old one and reset every piece of player state.
    $effect(() => {
        src;
        untrack(() => {
            videoEl?.pause();
            duration = 0;
            ratio = 16 / 9;
            metadataLoaded = false;
            currentTime = 0;
            previewTime = 0;
            scrubbing = false;
            scrubDirty = false;
            playing = false;
            started = false;
            muted = false;
            speed = 1;
        });
    });

    // Size the stage from the poster until real video metadata lands.
    $effect(() => {
        const url = poster;
        if (!url) return;
        let cancelled = false;
        const img = new Image();
        img.onload = () => {
            if (cancelled || metadataLoaded) return;
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                ratio = img.naturalWidth / img.naturalHeight;
            }
        };
        img.src = url;
        return () => {
            cancelled = true;
            img.onload = null;
        };
    });

    onDestroy(() => videoEl?.pause());

    // While scrubbing, keep the muted preview video parked at the preview time.
    // Re-run on loadedmetadata/onseeked too: early seeks retry once data arrives.
    function seekPreview(): void {
        if (!scrubbing || !previewEl) return;
        if (Math.abs(previewEl.currentTime - previewTime) > 0.05) {
            try {
                previewEl.currentTime = previewTime;
            } catch {
                // Not seekable yet; loadedmetadata/onseeked retry.
            }
        }
    }

    $effect(() => {
        seekPreview();
    });

    // Fullscreen state follows the document (Esc exits bypass the button).
    $effect(() => {
        const sync = () => (isFullscreen = document.fullscreenElement === containerEl);
        sync();
        document.addEventListener("fullscreenchange", sync);
        return () => document.removeEventListener("fullscreenchange", sync);
    });

    function formatTime(seconds: number): string {
        if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
        const total = Math.floor(seconds);
        return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
    }

    function togglePlay(): void {
        if (!videoEl) return;
        if (videoEl.paused || videoEl.ended) {
            if (videoEl.ended) videoEl.currentTime = 0;
            void videoEl.play().catch(() => undefined);
        } else {
            videoEl.pause();
        }
    }

    function seekBy(delta: number): void {
        if (!videoEl || duration <= 0) return;
        // After a Home/End keyboard scrub, arrows continue from the preview.
        const base =
            scrubbing && scrubDirty ? previewTime : videoEl.currentTime;
        const next = Math.min(
            Math.max(0, base + delta),
            duration > 0 ? duration : Number.POSITIVE_INFINITY,
        );
        videoEl.currentTime = next;
        currentTime = next;
        previewTime = next;
        scrubbing = false;
        scrubDirty = false;
    }

    function toggleMute(): void {
        muted = !muted;
        if (videoEl) videoEl.muted = muted;
    }

    function setSpeed(value: string): void {
        const next = Number(value);
        if (!Number.isFinite(next) || next <= 0) return;
        speed = next;
        if (videoEl) videoEl.playbackRate = next;
    }

    async function toggleFullscreen(): Promise<void> {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await containerEl?.requestFullscreen();
        } catch {
            // Fullscreen can be refused (not allowed, no element); stay inline.
        }
    }

    function commitScrub(): void {
        // Not dirty: never seek. Still clear a press-only transient scrubbing flag.
        if (!scrubDirty) {
            scrubbing = false;
            return;
        }
        const target = previewTime;
        scrubbing = false;
        scrubDirty = false;
        if (videoEl) {
            videoEl.currentTime = target;
            currentTime = target;
        }
    }

    function onSliderPointerMove(event: PointerEvent): void {
        if (event.buttons > 0 && !scrubbing) scrubbing = true;
    }

    // Capture phase: arrows seek ±5 before the slider thumb can also step them.
    // Repeats allowed (hold to keep seeking); dropdown content portals outside.
    function onKeydownCapture(event: KeyboardEvent): void {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            event.stopPropagation();
            seekBy(event.key === "ArrowLeft" ? -5 : 5);
            return;
        }
        if ((event.key === "Home" || event.key === "End") && duration > 0) {
            event.preventDefault();
            event.stopPropagation();
            previewTime = event.key === "Home" ? 0 : duration;
            scrubbing = true;
            scrubDirty = true;
        }
    }

    function onKeydown(event: KeyboardEvent): void {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const target = event.target;
        const onButton =
            target instanceof Element && target.closest("button") !== null;
        if (event.key === "k" || event.key === "K") {
            event.preventDefault();
            event.stopPropagation();
            if (event.repeat) return;
            togglePlay();
        } else if (event.key === " " && !onButton) {
            event.preventDefault();
            event.stopPropagation();
            if (event.repeat) return;
            togglePlay();
        }
        // Space on a button keeps native button activation.
    }
</script>

<!-- Wrapper is the keyboard surface (Space/K/arrows); inner controls keep their own keys. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
    bind:this={containerEl}
    class="bg-black focus-visible:ring-ring flex h-full max-h-full w-full flex-col overflow-hidden rounded-md focus-visible:ring-2 focus-visible:outline-none"
    tabindex="0"
    role="group"
    aria-label={label}
    onkeydown={onKeydown}
    onkeydowncapture={onKeydownCapture}
>
    <div
        class="relative flex min-h-0 flex-1 items-center justify-center bg-black"
        bind:clientWidth={stageW}
        bind:clientHeight={stageH}
    >
        <div
            class={boxW > 0 ? "relative shrink-0" : "relative size-full"}
            style={boxW > 0 ? `width:${boxW}px;height:${boxH}px` : undefined}
        >
            <!-- Status videos have no caption track; the app does not pretend to have one. -->
            <video
                bind:this={videoEl}
                {src}
                poster={poster ?? undefined}
                {muted}
                playsinline
                preload="metadata"
                class="absolute inset-0 size-full object-contain"
                aria-label={label}
                onclick={togglePlay}
                {onerror}
                onloadedmetadata={() => {
                    if (!videoEl) return;
                    metadataLoaded = true;
                    duration = Number.isFinite(videoEl.duration) ? videoEl.duration : 0;
                    if (videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
                        ratio = videoEl.videoWidth / videoEl.videoHeight;
                    }
                    videoEl.playbackRate = speed;
                }}
                ontimeupdate={() => {
                    if (videoEl && !scrubbing) currentTime = videoEl.currentTime;
                }}
                onplay={() => {
                    playing = true;
                    started = true;
                }}
                onpause={() => (playing = false)}
                onended={() => (playing = false)}
            ></video>

            {#if !started}
                <Button
                    size="icon-lg"
                    class="absolute top-1/2 left-1/2 z-10 size-16 -translate-x-1/2 -translate-y-1/2 rounded-md shadow-lg"
                    aria-label="Play video"
                    onclick={togglePlay}
                >
                    <PlayIcon class="size-7" aria-hidden="true" />
                </Button>
                {#if duration > 0 && !scrubbing}
                    <Badge
                        variant="secondary"
                        class="absolute bottom-2 left-2 z-10 bg-black/70 text-white tabular-nums backdrop-blur"
                    >
                        {formatTime(duration)}
                    </Badge>
                {/if}
            {/if}
        </div>
    </div>

    <div class="bg-background/80 flex flex-col gap-1 px-2 py-1 backdrop-blur">
        <div class="flex items-center gap-2">
            <!-- Tracking only: the nested Slider owns the actual slider semantics. -->
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
                class="relative flex-1"
                data-scrubber
                onpointerdown={(event) => {
                    scrubbing = true;
                    try {
                        event.currentTarget.setPointerCapture(event.pointerId);
                    } catch {
                        // Capture unsupported/refused; pointerup inside still commits.
                    }
                }}
                onpointermove={onSliderPointerMove}
                onpointerup={commitScrub}
                onpointercancel={commitScrub}
                onfocusout={commitScrub}
            >
                <div
                    aria-hidden="true"
                    class={[
                        "pointer-events-none absolute bottom-full z-10 mb-2 w-40 -translate-x-1/2 transition-opacity",
                        scrubbing ? "opacity-100" : "opacity-0",
                    ]}
                    style="left: clamp(80px, {previewPct}%, calc(100% - 80px))"
                >
                    <div class="bg-black flex flex-col items-center gap-1 rounded-md p-1 shadow-lg">
                        <video
                            bind:this={previewEl}
                            {src}
                            muted
                            playsinline
                            preload="metadata"
                            tabindex="-1"
                            aria-hidden="true"
                            class="aspect-video w-40 rounded-md object-contain"
                            onloadedmetadata={seekPreview}
                            onseeked={seekPreview}
                        ></video>
                        <Badge
                            variant="secondary"
                            class="bg-black/70 text-xs text-white tabular-nums"
                        >
                            {formatTime(previewTime)}
                        </Badge>
                    </div>
                </div>
                <Slider
                    class="h-8"
                    type="single"
                    value={sliderValue}
                    max={duration}
                    step={0.1}
                    disabled={duration <= 0}
                    aria-label="Seek"
                    onValueChange={(value) => {
                        // Bits UI echoes snapped playback values; only a real grab moves the preview.
                        if (!scrubbing) return;
                        previewTime = value;
                        scrubDirty = true;
                    }}
                />
            </div>
            <span class="text-xs whitespace-nowrap tabular-nums" aria-live="off">
                {formatTime(displayTime)} / {formatTime(duration)}
            </span>
        </div>

        <div class="flex items-center gap-1">
            <Button
                variant="ghost"
                size="icon"
                class="size-11 shrink-0"
                aria-label={playing ? "Pause video" : "Play video"}
                onclick={togglePlay}
            >
                {#if playing}
                    <PauseIcon class="size-5" aria-hidden="true" />
                {:else}
                    <PlayIcon class="size-5" aria-hidden="true" />
                {/if}
            </Button>
            <Button
                variant="ghost"
                size="icon"
                class="size-11 shrink-0"
                aria-label="Back 5 seconds"
                disabled={duration <= 0}
                onclick={() => seekBy(-5)}
            >
                <RotateCcwIcon class="size-5" aria-hidden="true" />
            </Button>
            <Button
                variant="ghost"
                size="icon"
                class="size-11 shrink-0"
                aria-label="Forward 5 seconds"
                disabled={duration <= 0}
                onclick={() => seekBy(5)}
            >
                <RotateCwIcon class="size-5" aria-hidden="true" />
            </Button>
            <Button
                variant="ghost"
                size="icon"
                class="size-11 shrink-0"
                aria-label={muted ? "Unmute" : "Mute"}
                aria-pressed={muted}
                onclick={toggleMute}
            >
                {#if muted}
                    <VolumeXIcon class="size-5" aria-hidden="true" />
                {:else}
                    <Volume2Icon class="size-5" aria-hidden="true" />
                {/if}
            </Button>
            <span class="flex-1"></span>
            <DropdownMenu>
                <DropdownMenuTrigger
                    class={cn(
                        buttonVariants({ variant: "ghost", size: "icon" }),
                        "size-11 shrink-0",
                    )}
                    aria-label="Playback speed"
                >
                    <GaugeIcon class="size-5" aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuRadioGroup value={String(speed)} onValueChange={setSpeed}>
                        {#each SPEEDS as rate (rate)}
                            <DropdownMenuRadioItem value={String(rate)}>
                                {rate}x
                            </DropdownMenuRadioItem>
                        {/each}
                    </DropdownMenuRadioGroup>
                </DropdownMenuContent>
            </DropdownMenu>
            <Button
                variant="ghost"
                size="icon"
                class="size-11 shrink-0"
                aria-label="Toggle fullscreen"
                aria-pressed={isFullscreen}
                onclick={() => void toggleFullscreen()}
            >
                {#if isFullscreen}
                    <MinimizeIcon class="size-5" aria-hidden="true" />
                {:else}
                    <MaximizeIcon class="size-5" aria-hidden="true" />
                {/if}
            </Button>
        </div>
    </div>
</div>
