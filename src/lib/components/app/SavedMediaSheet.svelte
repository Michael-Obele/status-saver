<script lang="ts">
	import MicIcon from "@lucide/svelte/icons/mic";
	import TriangleAlertIcon from "@lucide/svelte/icons/triangle-alert";
	import { Button, LoadingIndicator } from "material/svelte";
	import AppDialog from "#lib/components/app/AppDialog.svelte";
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
		ondelete: (item: SavedItem) => Promise<void>;
		onclose?: (uri: string | null) => void;
	}

	let {
		open = $bindable(false),
		items,
		startUri,
		onexternal,
		ondelete,
		onclose,
	}: Props = $props();

	const session = getSession();

	let current = $state(0);
	let previewUrl = $state<string | null>(null);
	let loading = $state(false);
	let error = $state<string | null>(null);
	let confirmDeleteOpen = $state(false);
	let pendingDelete = $state<SavedItem | null>(null);
	let deleting = $state(false);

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

	// Deleting the last slide empties the list: close rather than strand an
	// empty sheet. (safeCurrent already clamps next/previous otherwise.)
	$effect(() => {
		if (open && slides.length === 0) open = false;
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

	// Report the slide the user stopped on, not where they entered, so the
	// grid can centre that tile on close. safeCurrent tracks the pager
	// synchronously (scrollend/debounce both land before a human can tap
	// close); stoppedUri is the fallback if the list just emptied.
	function handleSheetClose(): void {
		const stopped = slides[safeCurrent]?.uri ?? stoppedUri;
		open = false;
		onclose?.(stopped);
	}

	function openExternally(): void {
		const chosen = active;
		if (!chosen) return;
		// Close first so the preview token is released before the app switch.
		open = false;
		onexternal(chosen);
	}

	function askDelete(): void {
		if (!active || deleting) return;
		pendingDelete = active;
		confirmDeleteOpen = true;
	}

	async function confirmDelete(): Promise<void> {
		const target = pendingDelete;
		if (!target || deleting) return;
		deleting = true;
		try {
			// The page owns the bridge call, reload and error toast.
			await ondelete(target);
		} catch {
			// Surfaced by the page; the slide is still here either way.
		} finally {
			deleting = false;
			confirmDeleteOpen = false;
			pendingDelete = null;
		}
	}
</script>

<AppSheet
	{open}
	headline={active ? kindLabel(active.kind) : "Saved file"}
	onclose={handleSheetClose}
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
									class="relative flex h-full min-h-48 items-center justify-center opacity-50"
								>
									{#if slide.thumbUrl}
										<img
											src={slide.thumbUrl}
											alt=""
											class="max-h-full max-w-full rounded-2xl object-contain"
											draggable="false"
										/>
										<span
											class="bg-inverse-surface/85 text-inverse-on-surface pointer-events-none absolute bottom-1.5 left-1.5 rounded-full px-2 py-0.5 text-xs leading-4 font-medium"
										>
											{kindLabel(slide.kind)}
										</span>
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
			<Button
				variant="text"
				size="m"
				class="mt-1 grid w-full"
				icon={icon("trash")}
				ariaLabel="Delete this file"
				style="--mtrl-button-text-color: var(--mtrl-sys-color-error)"
				disabled={deleting}
				onclick={askDelete}
			>
				Delete
			</Button>
		{/if}
	</div>
</AppSheet>

<AppDialog
	open={confirmDeleteOpen}
	headline="Delete this file?"
	onclose={() => {
		if (!deleting) confirmDeleteOpen = false;
	}}
>
	{#if pendingDelete}
		<p class="text-sm leading-relaxed">
			This removes this {kindLabel(pendingDelete.kind).toLowerCase()} ({formatBytes(
				pendingDelete.size,
			)}). It cannot be undone.
		</p>
	{/if}
	{#snippet actions()}
		<Button
			variant="text"
			disabled={deleting}
			onclick={() => (confirmDeleteOpen = false)}
		>
			Cancel
		</Button>
		<Button
			variant="text"
			style="--mtrl-button-text-color: var(--mtrl-sys-color-error)"
			disabled={deleting}
			onclick={confirmDelete}
		>
			{deleting ? "Deleting…" : "Delete"}
		</Button>
	{/snippet}
</AppDialog>
