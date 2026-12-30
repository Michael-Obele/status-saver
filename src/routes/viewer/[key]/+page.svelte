<script lang="ts">
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import { untrack } from "svelte";
	import { onDestroy, onMount } from "svelte";
	import MicIcon from "@lucide/svelte/icons/mic";
	import TriangleAlertIcon from "@lucide/svelte/icons/triangle-alert";
	import {
		Button,
		IconButton,
		LoadingIndicator,
		Menu,
		MenuItem,
		Tooltip,
	} from "material/svelte";
	import VideoPlayer from "#lib/components/app/VideoPlayer.svelte";
	import ZoomableImage from "#lib/components/app/ZoomableImage.svelte";
	import MediaPager from "#lib/components/app/MediaPager.svelte";
	import AppSheet from "#lib/components/app/AppSheet.svelte";
	import { kindIcon } from "#lib/components/app/kind-icon";
	import {
		formatBytes,
		formatDateTime,
		formatDuration,
		formatExpiry,
	} from "#lib/format";
	import { icon } from "#lib/icons";
	import {
		backToStatuses,
		clearViewerFromStatuses,
		isViewerClosing,
		noteViewerKey,
	} from "#lib/hooks/navigation";
	import { kindArticle, kindLabel } from "#lib/media";
	import { thumbCache } from "#lib/thumbCache";
	import { toAppError } from "#lib/native/errors";
	import { getLibrary } from "#lib/state/library.svelte";
	import { getSession } from "#lib/state/session.svelte";

	const library = getLibrary();
	const session = getSession();

	// SvelteKit already decodes route params; decoding again throws on a stray "%".
	const key = $derived(page.params.key ?? "");
	const item = $derived(library.byKey(key));

	// The pager pages through the same list the grid showed, and the route is
	// kept in step with it so back, deep links and saves always see one item.
	const slides = $derived.by(() => {
		const list = library.filtered;
		const open = library.byKey(key);
		// A deep link may point outside the current filter; keep it paged anyway.
		if (open && !list.some((slide) => slide.key === open.key))
			return [open, ...list];
		return list;
	});
	const routeIndex = $derived(slides.findIndex((slide) => slide.key === key));
	const activeIndex = $derived(routeIndex < 0 ? 0 : routeIndex);
	const total = $derived(slides.length);

	// Warm every slide's thumbnail (also covers deep links that never
	// mounted the statuses grid); keyed on slide keys only, so swiping
	// between slides does not re-trigger it.
	let prefetchSignature = "";
	$effect(() => {
		const keys = slides.map((slide) => slide.key);
		const signature = keys.join("\n");
		if (keys.length === 0 || signature === prefetchSignature) return;
		prefetchSignature = signature;
		thumbCache.prefetch(keys);
	});

	let previewUrl = $state<string | null>(null);
	let previewToken = $state<string | null>(null);
	let mediaError = $state<string | null>(null);
	let infoOpen = $state(false);
	let moreOpen = $state(false);
	let dialogEl = $state<HTMLElement | null>(null);
	let moreButton = $state<HTMLButtonElement | null>(null);

	const saved = $derived(item ? library.savedKeys.has(item.key) : false);

	onDestroy(() => clearViewerFromStatuses());

	onMount(async () => {
		dialogEl?.focus();
		await session.refresh();
		if (!library.byKey(key)) await library.load();
		else await library.refreshSavedKeys().catch(() => {});
	});

	$effect(() => {
		const current = item;
		if (!current) return;
		let cancelled = false;
		mediaError = null;
		void session.bridge
			.preparePreview({ key: current.key })
			.then(({ url, token }) => {
				if (cancelled) {
					void session.bridge.releasePreview({ token });
					return;
				}
				previewUrl = url;
				previewToken = token;
			})
			.catch((error) => {
				if (!cancelled) mediaError = toAppError(error).title;
			});
		return () => {
			cancelled = true;
			if (previewToken) {
				void session.bridge.releasePreview({ token: previewToken });
				previewToken = null;
			}
			previewUrl = null;
		};
	});

	$effect(() => {
		const currentKey = item?.key;
		if (currentKey) {
			noteViewerKey(currentKey);
			untrack(() => void library.markOpened(currentKey));
		}
	});

	const label = $derived(
		item
			? `${kindArticle(item.kind)}, ${formatBytes(item.size)}, ${formatExpiry(item.expiresAt) ?? "expires soon"}`
			: "Status",
	);

	function goToSlide(next: number): void {
		const slide = slides[next];
		if (!slide || slide.key === key) return;
		void goto(`/viewer/${encodeURIComponent(slide.key)}`, { replace: true });
	}

	function deepActiveElement(): Element | null {
		let active: Element | null = document.activeElement;
		while (active?.shadowRoot?.activeElement) {
			active = active.shadowRoot.activeElement;
		}
		return active;
	}

	function collectFocusable(root: Element | ShadowRoot): HTMLElement[] {
		const found: HTMLElement[] = [];
		const selector =
			'a[href], button, input, select, textarea, audio[controls], video[controls], [tabindex]:not([tabindex="-1"])';
		for (const el of root.querySelectorAll<HTMLElement>("*")) {
			if (el.shadowRoot) {
				const inner = collectFocusable(el.shadowRoot);
				if (inner.length > 0) {
					found.push(...inner);
					continue;
				}
			}
			if (
				el.matches(selector) &&
				!el.hasAttribute("disabled") &&
				(el.tabIndex ?? 0) >= 0 &&
				el.getClientRects().length > 0
			) {
				found.push(el);
			}
		}
		return found;
	}

	function onKeydown(event: KeyboardEvent): void {
		if (moreOpen || infoOpen) return;
		const target = event.target instanceof HTMLElement ? event.target : null;
		const onMediaControl =
			target?.closest("audio, video, input, m-slider, [role='slider']") !==
			null;
		if (event.key === "Escape") {
			event.preventDefault();
			event.stopPropagation();
			backToStatuses();
			return;
		}
		if (event.key === "ArrowLeft" && !onMediaControl) {
			event.preventDefault();
			goToSlide(activeIndex - 1);
			return;
		}
		if (event.key === "ArrowRight" && !onMediaControl) {
			event.preventDefault();
			goToSlide(activeIndex + 1);
			return;
		}
		if (event.key !== "Tab" || !dialogEl) return;
		const nodes = collectFocusable(dialogEl);
		if (nodes.length === 0) {
			event.preventDefault();
			dialogEl.focus();
			return;
		}
		const first = nodes[0];
		const last = nodes[nodes.length - 1];
		const active = deepActiveElement();
		if (event.shiftKey && (active === first || active === dialogEl)) {
			event.preventDefault();
			last.focus();
		} else if (!event.shiftKey && active === last) {
			event.preventDefault();
			first.focus();
		}
	}
</script>

<div
	class="bg-background flex h-dvh flex-col"
	role="dialog"
	aria-modal="true"
	aria-label="Status viewer"
	tabindex="-1"
	bind:this={dialogEl}
	onkeydown={onKeydown}
>
	<header class="inset-top-header flex items-center gap-1 px-2 pb-1">
		<IconButton
			id="viewer-back"
			class="tap-48 shrink-0"
			icon={icon("arrow-left")}
			ariaLabel="Back to statuses"
			onclick={() => backToStatuses()}
		/>
		<Tooltip for="viewer-back" text="Back to statuses" position="bottom" />
		<p class="flex-1 text-sm font-medium tabular-nums" aria-live="polite">
			{#if item && routeIndex >= 0}
				{routeIndex + 1} of {total}
			{:else}
				Status
			{/if}
		</p>
		{#if item}
			<button
				bind:this={moreButton}
				id="viewer-more-actions"
				type="button"
				class="icon-action shrink-0"
				aria-label="More actions"
			>
				{@html icon("ellipsis")}
				<span class="sr-only">More actions</span>
			</button>
			<Menu
				anchor={moreButton}
				open={moreOpen}
				position="bottom-end"
				onopen={() => (moreOpen = true)}
				onclose={() => (moreOpen = false)}
				onselect={(event) => {
					moreOpen = false;
					if (event.detail.value === "info") infoOpen = true;
					else if (event.detail.value === "share") void library.share(item);
				}}
			>
				<MenuItem value="info" icon={icon("info")}>Info</MenuItem>
				<MenuItem value="share" icon={icon("share")}>Share</MenuItem>
			</Menu>
		{/if}
	</header>

	<div
		class="relative flex min-h-0 flex-1 flex-col overflow-hidden"
		role="group"
		aria-label="Status media"
	>
		{#if slides.length > 0}
			<MediaPager
				count={slides.length}
				index={activeIndex}
				ariaLabel="Status media"
				class="min-h-0 flex-1"
				onindexchange={(next) => {
					// Note synchronously: a pager flush after back was pressed must
					// still land the grid restore on the slide the user stopped on.
					// But never navigate while closing — a teardown flush would
					// hijack the in-flight history.back() with a replace goto.
					const slide = slides[next];
					if (slide) noteViewerKey(slide.key);
					if (!isViewerClosing()) goToSlide(next);
				}}
			>
				{#snippet children(i)}
					{@const slide = slides[i]}
					{@const SlideIcon = kindIcon(slide.kind)}
					<div class="relative flex h-full items-center justify-center px-4">
						{#if slide.key === item?.key}
							{#if mediaError}
								<div
									class="flex flex-col items-center gap-3 text-center"
								>
									<TriangleAlertIcon
										class="text-warning size-10"
										aria-hidden="true"
									/>
									<p class="text-sm font-medium">{mediaError}</p>
									<p
										class="text-muted-foreground max-w-xs text-xs"
									>
										This format can't be played here. You
										can still save or share it.
									</p>
								</div>
							{:else if !previewUrl}
								<LoadingIndicator
									size={40}
									ariaLabel="Loading media"
								/>
							{:else if slide.kind === "video"}
								<VideoPlayer
									src={previewUrl}
									poster={slide.thumbUrl}
									{label}
									onerror={() =>
										(mediaError = "Can't play this video")}
								/>
							{:else if slide.kind === "audio"}
								<div
									class="flex w-full max-w-sm flex-col items-center gap-6"
								>
									<div
										class="bg-secondary-container text-on-secondary-container flex size-24 items-center justify-center rounded-full"
									>
										<MicIcon
											class="size-10"
											aria-hidden="true"
										/>
									</div>
									<audio
										src={previewUrl}
										controls
										class="w-full"
										aria-label={label}
										onerror={() =>
											(mediaError =
												"Can't play this voice note")}
									></audio>
								</div>
							{:else if slide.kind === "image"}
								{#key slide.key}
									<ZoomableImage
										src={previewUrl}
										alt={label}
									/>
								{/key}
							{:else}
								<p class="text-muted-foreground text-sm">
									This file can't be previewed here.
								</p>
							{/if}
						{:else}
							<div
								class="relative flex size-full items-center justify-center"
							>
								{#if slide.thumbUrl}
									<img
										src={slide.thumbUrl}
										alt=""
										class="max-h-full max-w-full rounded-md object-contain opacity-50"
										draggable="false"
									/>
								{:else}
									<SlideIcon
										class="text-muted-foreground size-10"
										aria-hidden="true"
									/>
								{/if}
								<span
									class="bg-inverse-surface/85 text-inverse-on-surface pointer-events-none absolute bottom-1.5 left-4 rounded-full px-2 py-0.5 text-xs leading-4 font-medium"
								>
									{kindLabel(slide.kind)}
								</span>
							</div>
						{/if}
					</div>
				{/snippet}
			</MediaPager>
		{:else if library.loading}
			<div class="flex flex-1 items-center justify-center">
				<LoadingIndicator size={40} ariaLabel="Loading" />
			</div>
		{:else}
			<div
				class="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center"
			>
				<TriangleAlertIcon
					class="text-muted-foreground size-10"
					aria-hidden="true"
				/>
				<h1 class="mtrl-title-large">This status expired</h1>
				<p class="text-muted-foreground max-w-xs text-sm">
					WhatsApp deleted it. Try the next one.
				</p>
				<Button variant="filled" onclick={() => backToStatuses()}>
					Back to statuses
				</Button>
			</div>
		{/if}
	</div>

	{#if item}
		<footer class="px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
			<p class="text-muted-foreground text-center text-xs">
				{[
					kindLabel(item.kind),
					formatBytes(item.size),
					formatExpiry(item.expiresAt),
				]
					.filter(Boolean)
					.join(" · ")}
			</p>
			<div class="mt-3 grid grid-cols-3 gap-2">
				<Button
					variant={saved ? "tonal" : "filled"}
					size="s"
					class="grid [--mtrl-button-toolbar-padding:10px]"
					icon={icon(saved ? "check" : "download")}
					onclick={() => library.save([item.key])}
					disabled={library.saving || saved}
				>
					{library.saving ? "Saving..." : saved ? "Saved" : "Save"}
				</Button>
				<Button
					variant="outlined"
					size="s"
					class="grid [--mtrl-button-toolbar-padding:10px]"
					icon={icon("share")}
					onclick={() => library.share(item)}
				>
					Share
				</Button>
				<Button
					variant="outlined"
					size="s"
					class="grid [--mtrl-button-toolbar-padding:10px]"
					icon={icon("info")}
					onclick={() => (infoOpen = true)}
				>
					Info
				</Button>
			</div>
		</footer>
	{/if}
</div>

<AppSheet
	open={infoOpen}
	headline="Status details"
	onclose={() => (infoOpen = false)}
>
	<div class="pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
		{#if item}
			<dl class="divide-border divide-y text-sm">
				<div class="flex items-center justify-between gap-4 py-3">
					<dt class="text-muted-foreground">Type</dt>
					<dd>{kindLabel(item.kind)}</dd>
				</div>
				<div class="flex items-center justify-between gap-4 py-3">
					<dt class="text-muted-foreground">Size</dt>
					<dd class="tabular-nums">{formatBytes(item.size)}</dd>
				</div>
				<div class="flex items-center justify-between gap-4 py-3">
					<dt class="text-muted-foreground">Added</dt>
					<dd>{formatDateTime(item.modifiedAt)}</dd>
				</div>
				<div class="flex items-center justify-between gap-4 py-3">
					<dt class="text-muted-foreground">Posted</dt>
					<dd>{formatDateTime(item.postedAt ?? item.modifiedAt)}</dd>
				</div>
				{#if item.durationMs != null}
					<div class="flex items-center justify-between gap-4 py-3">
						<dt class="text-muted-foreground">Duration</dt>
						<dd class="tabular-nums">{formatDuration(item.durationMs)}</dd>
					</div>
				{/if}
				{#if item.width != null && item.height != null}
					<div class="flex items-center justify-between gap-4 py-3">
						<dt class="text-muted-foreground">Resolution</dt>
						<dd class="tabular-nums">{item.width}×{item.height}</dd>
					</div>
				{/if}
				<div class="flex items-center justify-between gap-4 py-3">
					<dt class="text-muted-foreground">Expires</dt>
					<dd>{formatExpiry(item.expiresAt) ?? "Unknown"}</dd>
				</div>
				<div class="flex items-center justify-between gap-4 py-3">
					<dt class="text-muted-foreground">From</dt>
					<dd>
						{item.flavor === "business"
							? "WhatsApp Business"
							: "WhatsApp"}
					</dd>
				</div>
			</dl>
		{/if}
	</div>
</AppSheet>
