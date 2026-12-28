<script lang="ts">
	import MicIcon from "@lucide/svelte/icons/mic";
	import TriangleAlertIcon from "@lucide/svelte/icons/triangle-alert";
	import { Button, LoadingIndicator } from "material/svelte";
	import AppSheet from "#lib/components/app/AppSheet.svelte";
	import VideoPlayer from "#lib/components/app/VideoPlayer.svelte";
	import ZoomableImage from "#lib/components/app/ZoomableImage.svelte";
	import { kindIcon } from "#lib/components/app/kind-icon";
	import MediaPager from "#lib/components/app/MediaPager.svelte";
	import { formatAge, formatBytes } from "#lib/format";
	import { icon } from "#lib/icons";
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

	let current = $state(0);
	let previewUrl = $state<string | null>(null);
	let loading = $state(false);
	let error = $state<string | null>(null);

	const slides = $derived(items);
	const safeCurrent = $derived(
		Math.min(Math.max(current, 0), Math.max(0, slides.length - 1)),
	);
	const active = $derived(slides[safeCurrent]);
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
				return "h-[min(58dvh,32rem)]";
			case "audio":
				return "min-h-48";
			case "video":
				return "h-[min(54dvh,30rem)]";
			default:
				return "min-h-40";
		}
	});

	function isPreviewable(kind: StatusKind): boolean {
		return kind === "image" || kind === "video" || kind === "audio";
	}

	// Resume where the user stopped, not where they entered: reopening the
	// same start item restores the last slide of the previous session, while
	// a fresh tap on a different item starts at that item.
	let wasOpen = false;
	let sessionStartUri: string | null = null;
	let stoppedUri: string | null = null;
	let stoppedIndex = 0;
	let stoppedCount = 0;

	$effect(() => {
		const item = slides[safeCurrent];
		if (item) {
			stoppedUri = item.uri;
			stoppedIndex = safeCurrent;
			stoppedCount = slides.length;
		}
	});

	$effect(() => {
		const isOpen = open;
		if (isOpen && !wasOpen) {
			current =
				sessionStartUri !== null && startUri === sessionStartUri
					? resumeIndex()
					: startIndex;
			sessionStartUri = startUri;
		}
		wasOpen = isOpen;
	});

	function resumeIndex(): number {
		const index = stoppedUri
			? slides.findIndex((slide) => slide.uri === stoppedUri)
			: -1;
		if (index >= 0) return index;
		if (slides.length === stoppedCount) {
			return Math.min(
				Math.max(stoppedIndex, 0),
				Math.max(0, slides.length - 1),
			);
		}
		return startIndex;
	}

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

<AppSheet
	{open}
	headline={active ? kindLabel(active.kind) : "Saved file"}
	onclose={() => (open = false)}
>
	<div class="pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
		<p class="text-muted-foreground text-sm">
			{#if active}
				Saved {formatAge(active.savedAt)} · {formatBytes(active.size)} · {active.album}
			{/if}
		</p>
		<p
			class="text-muted-foreground mt-1 text-xs tabular-nums"
			aria-live="polite"
		>
			{slides.length > 0 ? safeCurrent + 1 : 0} of {slides.length}
		</p>

		{#if slides.length > 0}
			<div class="mt-3">
				<MediaPager
					count={slides.length}
					index={safeCurrent}
					ariaLabel="Saved media"
					onindexchange={(next) => (current = next)}
				>
					{#snippet children(i)}
						{@const slide = slides[i]}
						{@const Icon = kindIcon(slide.kind)}
						<div class="px-0.5">
							{#if i === safeCurrent}
								<div
									class={[
										"flex w-full items-center justify-center overflow-hidden rounded-2xl bg-black",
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
											<p class="text-sm font-medium">{error}</p>
											<p class="text-xs text-white/70">
												You can still open it in another app.
											</p>
										</div>
									{:else if loading || !previewUrl}
										<LoadingIndicator
											size={40}
											ariaLabel="Loading media"
										/>
									{:else if slide.kind === "image"}
										{#key slide.uri}
											<ZoomableImage
												src={previewUrl}
												alt={label}
											/>
										{/key}
									{:else if slide.kind === "video"}
										<VideoPlayer
											src={previewUrl}
											poster={slide.thumbUrl}
											{label}
											onerror={() =>
												(error = "Can't play this video here")}
										/>
									{:else if slide.kind === "audio"}
										<div
											class="flex w-full max-w-sm flex-col items-center gap-6 px-6"
										>
											<div
												class="bg-secondary-container text-on-secondary-container flex size-20 items-center justify-center rounded-full"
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
											class="max-h-full max-w-full rounded-2xl object-contain"
											draggable="false"
										/>
									{:else}
										<span
											class="text-muted-foreground flex flex-col items-center gap-2 text-xs"
										>
											<Icon class="size-6" aria-hidden="true" />
											{kindLabel(slide.kind)}
										</span>
									{/if}
								</div>
							{/if}
						</div>
					{/snippet}
				</MediaPager>
			</div>
		{/if}

		{#if active}
			<Button
				variant="outlined"
				size="m"
				class="mt-4 grid w-full"
				icon={icon("external-link")}
				onclick={openExternally}
			>
				Open in another app
			</Button>
		{/if}
	</div>
</AppSheet>
