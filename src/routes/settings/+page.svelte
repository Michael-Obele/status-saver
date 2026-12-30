<script lang="ts">
	import { onMount } from "svelte";
	import { version } from "$app/env";
	import { App } from "@capacitor/app";
	import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
	import { setMode, userPrefersMode } from "mode-watcher";
	import {
		Button,
		ButtonGroup,
		ButtonGroupItem,
		Select,
		SelectOption,
		Switch,
		Timepicker,
	} from "material/svelte";
	import { saveNotificationsEnabled, setSaveNotificationsEnabled, toast } from "#lib/toast.svelte";
	import BottomNav from "#lib/components/layout/BottomNav.svelte";
	import ScreenHeader from "#lib/components/layout/ScreenHeader.svelte";
	import AppDialog from "#lib/components/app/AppDialog.svelte";
	import AppSheet from "#lib/components/app/AppSheet.svelte";
	import SettingsRow from "#lib/components/app/SettingsRow.svelte";
	import SettingsSection from "#lib/components/app/SettingsSection.svelte";
	import { formatBytes } from "#lib/format";
	import { thumbCache } from "#lib/thumbCache";
	import { toAppError } from "#lib/native/errors";
	import { getSession } from "#lib/state/session.svelte";
	import { checkForUpdate } from "#lib/update";
	import type { FolderFlavor } from "#lib/types";

	const session = getSession();

	let cacheBytes = $state(0);
	let notificationAccess = $state(false);
	let clearCacheOpen = $state(false);
	let clearSeenOpen = $state(false);
	let privacyOpen = $state(false);
	let policyOpen = $state(false);
	let licencesOpen = $state(false);
	let instantExplainOpen = $state(false);
	let busy = $state(false);
	let buildingThumbs = $state(false);
	// The timepicker has no closed-state field of its own (dialog only), so
	// our visible field buttons drive it via the `open` attribute.
	let quietStartOpen = $state(false);
	let quietEndOpen = $state(false);
	let savePopup = $state(true);

	type UpdateState =
		| { phase: "idle" }
		| { phase: "checking" }
		| { phase: "uptodate" }
		| { phase: "available"; version: string; apkUrl: string }
		| { phase: "downloading"; version: string; apkUrl: string };

	let update = $state<UpdateState>({ phase: "idle" });
	const updateDescription = $derived.by(() => {
		switch (update.phase) {
			case "checking":
				return "Checking for a newer version…";
			case "uptodate":
				return "You're up to date";
			case "available":
				return `Version ${update.version} is out`;
			case "downloading":
				return `Downloading version ${update.version}…`;
			default:
				return `Current version ${version}`;
		}
	});
	const updateActionLabel = $derived.by(() => {
		switch (update.phase) {
			case "checking":
				return "Checking…";
			case "downloading":
				return "Downloading…";
			case "available":
				return "Download";
			default:
				return "Check";
		}
	});
	const updateBusy = $derived(
		update.phase === "checking" || update.phase === "downloading",
	);

	onMount(async () => {
		savePopup = saveNotificationsEnabled();
		await session.refresh();
		// Guard each probe: one rejection must not skip the other or leave stale state.
		cacheBytes = await session.bridge
			.getCacheInfo()
			.then((info) => info.bytes)
			.catch(() => 0);
		notificationAccess = await session.bridge
			.hasNotificationAccess()
			.catch(() => false);
	});

	async function guard(action: () => Promise<void>): Promise<void> {
		try {
			await action();
		} catch (error) {
			const appError = toAppError(error);
			toast.error(appError.title, { description: appError.body });
		}
	}

	async function toggleNotifications(checked: boolean): Promise<void> {
		if (checked) {
			const granted = await session.requestNotifications();
			if (!granted) {
				toast.error("Notifications are off", {
					description:
						"Turn them on in Android settings to get new-status alerts.",
				});
			}
		} else {
			await guard(() => session.updateSettings({ enabled: false }));
		}
	}

	async function togglePersistentNotification(checked: boolean): Promise<void> {
		if (checked) {
			let denied = false;
			await guard(async () => {
				const { granted } =
					await session.bridge.requestNotificationPermission();
				denied = !granted;
			});
			await guard(() =>
				session.updateSettings({ persistentNotification: true }),
			);
			if (denied) {
				toast.error("Notifications are off", {
					description:
						"Turn them on in Android settings to get new-status alerts.",
					duration: 4000,
				});
			}
		} else {
			await guard(() =>
				session.updateSettings({ persistentNotification: false }),
			);
		}
	}

	async function toggleInstant(checked: boolean): Promise<void> {
		if (!checked) {
			await guard(() => session.updateSettings({ mode: "periodic" }));
			return;
		}
		notificationAccess = await session.bridge.hasNotificationAccess();
		if (!notificationAccess) {
			instantExplainOpen = true;
			return;
		}
		await guard(() => session.updateSettings({ mode: "instant" }));
	}

	async function openNotificationAccess(): Promise<void> {
		await session.bridge.openNotificationAccessSettings();
		instantExplainOpen = false;
	}

	async function updateQuietTime(
		which: "start" | "end",
		value: string,
	): Promise<void> {
		const other =
			which === "start"
				? session.settings.quietHours.end
				: session.settings.quietHours.start;
		if (value === other) {
			toast.error("Quiet hours need different start and end times");
			return;
		}
		const patch = which === "start" ? { start: value } : { end: value };
		await guard(() => session.updateSettings({ quietHours: patch }));
	}

	async function connectFolder(flavor: FolderFlavor): Promise<void> {
		try {
			await session.grantFolder(flavor);
			toast.success(
				flavor === "whatsapp"
					? "WhatsApp folder connected"
					: "Business folder connected",
			);
		} catch (error) {
			const appError = toAppError(error);
			// Backing out of Android's picker is not an error worth showing.
			if (appError.code !== "JOB_CANCELLED")
				toast.error(appError.title, { description: appError.body });
		}
	}

	async function chooseSaveFolder(): Promise<void> {
		try {
			const folder = await session.chooseSaveFolder();
			if (folder) toast.success("Saving to " + folder.displayPath);
		} catch (error) {
			const appError = toAppError(error);
			if (appError.code !== "JOB_CANCELLED") {
				toast.error(appError.title, { description: appError.body });
			}
		}
	}

	async function useGallery(): Promise<void> {
		await guard(async () => {
			await session.useGalleryForSaves();
			toast.success("Saving to the gallery again");
		});
	}

	async function openSaveFolder(): Promise<void> {
		await guard(() => session.openSaveFolder());
	}

	async function clearCache(): Promise<void> {
		busy = true;
		try {
			const { freedBytes } = await session.bridge.clearPreviewCache();
			// Resolved TS URLs now point at deleted files; drop them so the
			// next Thumb mount refetches (native regenerates on demand).
			thumbCache.invalidateAll();
			cacheBytes = (await session.bridge.getCacheInfo()).bytes;
			toast.success(`Freed ${formatBytes(freedBytes)}`);
		} catch (error) {
			const appError = toAppError(error);
			toast.error(appError.title, { description: appError.body });
		} finally {
			busy = false;
			clearCacheOpen = false;
		}
	}

	async function buildThumbs(): Promise<void> {
		if (buildingThumbs) return;
		buildingThumbs = true;
		try {
			const { built } = await session.bridge.buildThumbnailCache();
			cacheBytes = (await session.bridge.getCacheInfo()).bytes;
			toast.success(
				`Built ${built} thumbnail${built === 1 ? "" : "s"}`,
			);
		} catch (error) {
			const appError = toAppError(error);
			toast.error(appError.title, { description: appError.body });
		} finally {
			buildingThumbs = false;
		}
	}

	async function clearSeen(): Promise<void> {
		await guard(async () => {
			await session.clearSeen();
			toast.success("Seen history cleared");
		});
		clearSeenOpen = false;
	}

	function changeTheme(value: string | string[] | null): void {
		if (value === "system" || value === "light" || value === "dark") {
			setMode(value);
		}
	}

	async function onUpdateClick(): Promise<void> {
		if (updateBusy) return;
		if (update.phase === "available") {
			const { apkUrl, version: availableVersion } = update;
			update = { phase: "downloading", version: availableVersion, apkUrl };
			try {
				await session.bridge.downloadUpdate({ url: apkUrl });
				const result = await session.bridge.installUpdate();
				if (result.needsPermission) {
					toast.info(
						"Allow installs from Status Saver, then tap Download again",
						{ duration: 4000 },
					);
				}
			} catch (error) {
				const appError = toAppError(error);
				toast.error(appError.title, { description: appError.body });
			} finally {
				update = { phase: "available", version: availableVersion, apkUrl };
			}
			return;
		}
		update = { phase: "checking" };
		try {
			const info = await App.getInfo().catch(() => ({ version }));
			const result = await checkForUpdate(info.version || version);
			update =
				result.available && result.version && result.apkUrl
					? {
							phase: "available",
							version: result.version,
							apkUrl: result.apkUrl,
						}
					: { phase: "uptodate" };
		} catch (error) {
			update = { phase: "idle" };
			const appError = toAppError(error);
			toast.error(appError.title, { description: appError.body });
		}
	}
</script>

<main
	class="inset-top-header mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-4 pb-[calc(5.75rem_+_env(safe-area-inset-bottom))]"
>
	<ScreenHeader title="Settings" />

	<SettingsSection title="Appearance">
		<SettingsRow label="Theme" description="Follow Android, or pick one">
			<ButtonGroup
				value={userPrefersMode.current}
				kind="connected"
				selection="single"
				required
				variant="outlined"
				size="s"
				ariaLabel="Theme"
				onchange={(event) => changeTheme(event.detail.value)}
			>
				<ButtonGroupItem value="system">System</ButtonGroupItem>
				<ButtonGroupItem value="light">Light</ButtonGroupItem>
				<ButtonGroupItem value="dark">Dark</ButtonGroupItem>
			</ButtonGroup>
		</SettingsRow>
		<SettingsRow
			label="Accent color"
			description="Follows your phone's wallpaper on Android 12+"
		>
			<span
				class="border-border block size-7 rounded-full border"
				style="background-color: var(--mtrl-sys-color-primary)"
				aria-hidden="true"
			></span>
		</SettingsRow>
	</SettingsSection>

	<SettingsSection title="Notifications">
		<SettingsRow
			label="New statuses"
			description="An alert when new status files appear"
		>
			<Switch
				checked={session.settings.enabled}
				onchange={(event) => toggleNotifications(event.detail.checked)}
				ariaLabel="New status notifications"
			/>
		</SettingsRow>
		<SettingsRow
			label="Keep app running in background"
			description="Low-priority persistent notification for instant alerts"
		>
			<Switch
				checked={session.settings.persistentNotification}
				onchange={(event) =>
					togglePersistentNotification(event.detail.checked)}
				ariaLabel="Keep app running in background"
			/>
		</SettingsRow>
		<SettingsRow
			label="Check every"
			description={!session.settings.enabled
				? "Turn notifications on first"
				: session.settings.mode === "instant"
					? "Backup check if instant detection misses one"
					: "Android can delay a check"}
		>
			<Select
				value={String(session.settings.intervalMinutes)}
				variant="outlined"
				density="compact"
				ariaLabel="Check interval"
				class="w-[9.75rem]"
				disabled={!session.settings.enabled}
				onchange={(event) => {
					const value = event.detail.value;
					if (value)
						void guard(() =>
							session.updateSettings({
								intervalMinutes: Number(value),
							}),
						);
				}}
			>
				<SelectOption value="15">15 minutes</SelectOption>
				<SelectOption value="30">30 minutes</SelectOption>
				<SelectOption value="60">60 minutes</SelectOption>
			</Select>
		</SettingsRow>
		<SettingsRow
			label="Quiet hours"
			description="No alerts during this window"
		>
			<Switch
				checked={session.settings.quietHours.enabled}
				onchange={(event) =>
					void guard(() =>
						session.updateSettings({
							quietHours: {
								...session.settings.quietHours,
								enabled: event.detail.checked,
							},
						}),
					)}
				ariaLabel="Quiet hours"
			/>
		</SettingsRow>
		{#if session.settings.quietHours.enabled}
			<div class="space-y-3 px-3 py-3">
				<p class="text-sm font-medium">From and to</p>
				<div class="flex items-center gap-2">
					<button
						type="button"
						class="border-border bg-muted focus-visible:outline-primary flex min-h-12 min-w-0 flex-1 items-center rounded-md border px-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2"
						aria-haspopup="dialog"
						aria-label={`Quiet hours start, ${session.settings.quietHours.start}`}
						onclick={() => (quietStartOpen = true)}
					>
						<span class="flex min-w-0 flex-col">
							<span class="text-muted-foreground text-xs">Start</span>
							<span class="text-sm font-medium tabular-nums">
								{session.settings.quietHours.start}
							</span>
						</span>
					</button>
					<span class="text-muted-foreground shrink-0 text-xs">to</span>
					<button
						type="button"
						class="border-border bg-muted focus-visible:outline-primary flex min-h-12 min-w-0 flex-1 items-center rounded-md border px-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2"
						aria-haspopup="dialog"
						aria-label={`Quiet hours end, ${session.settings.quietHours.end}`}
						onclick={() => (quietEndOpen = true)}
					>
						<span class="flex min-w-0 flex-col">
							<span class="text-muted-foreground text-xs">End</span>
							<span class="text-sm font-medium tabular-nums">
								{session.settings.quietHours.end}
							</span>
						</span>
					</button>
				</div>
				<Timepicker
					label="Start"
					format="24h"
					open={quietStartOpen}
					value={session.settings.quietHours.start}
					onclose={() => (quietStartOpen = false)}
					onconfirm={(event) =>
						updateQuietTime("start", event.detail.value)}
				/>
				<Timepicker
					label="End"
					format="24h"
					open={quietEndOpen}
					value={session.settings.quietHours.end}
					onclose={() => (quietEndOpen = false)}
					onconfirm={(event) =>
						updateQuietTime("end", event.detail.value)}
				/>
			</div>
		{/if}
		<SettingsRow
			label="Only after I've seen the last batch"
			description="Hold the alert while older new statuses are unseen"
		>
			<Switch
				checked={session.settings.onlyAfterSeen}
				onchange={(event) =>
					void guard(() =>
						session.updateSettings({
							onlyAfterSeen: event.detail.checked,
						}),
					)}
				ariaLabel="Only notify after the last batch is seen"
			/>
		</SettingsRow>
		<SettingsRow
			label="Instant background detection"
			description={notificationAccess
				? "Scans as soon as WhatsApp posts a status notification"
				: "Needs notification access to scan instantly"}
		>
			<Switch
				checked={session.settings.mode === "instant"}
				onchange={(event) => toggleInstant(event.detail.checked)}
				ariaLabel="Instant background detection"
			/>
		</SettingsRow>
	</SettingsSection>

	<SettingsSection title="Saving">
		<SettingsRow
			label="Saved popup"
			description="Show a short popup after saving a status"
		>
			<Switch
				checked={savePopup}
				onchange={(event) => {
					savePopup = event.detail.checked;
					setSaveNotificationsEnabled(event.detail.checked);
				}}
				ariaLabel="Show popup after saving"
			/>
		</SettingsRow>
		<SettingsRow label="Save to" description={session.saveDestination}>
			<Button
				variant="outlined"
				size="s"
				onclick={chooseSaveFolder}
			>
				Change
			</Button>
		</SettingsRow>
		<SettingsRow
			label="Open the save folder"
			description="See the files in your gallery"
		>
			<Button variant="outlined" size="s" onclick={openSaveFolder}>
				Open
			</Button>
		</SettingsRow>
		{#if session.saveFolder}
			<SettingsRow
				label="Use the gallery instead"
				description="Files land in Pictures/Status Saver"
			>
				<Button variant="text" size="s" onclick={useGallery}>
					Reset
				</Button>
			</SettingsRow>
		{/if}
	</SettingsSection>

	<SettingsSection title="Folders">
		<SettingsRow
			label="WhatsApp"
			description={session.whatsapp ? "Connected" : "Not connected"}
		>
			<Button
				variant="outlined"
				size="s"
				onclick={() => connectFolder("whatsapp")}
			>
				{session.whatsapp ? "Change" : "Connect"}
			</Button>
		</SettingsRow>
		<SettingsRow
			label="WhatsApp Business"
			description={session.business ? "Connected" : "Not connected"}
		>
			<Button
				variant="outlined"
				size="s"
				onclick={() => connectFolder("business")}
			>
				{session.business ? "Change" : "Connect"}
			</Button>
		</SettingsRow>
	</SettingsSection>

	<SettingsSection title="Privacy">
		<SettingsRow
			label="Preview cache"
			description={formatBytes(cacheBytes)}
		>
			<Button
				variant="outlined"
				size="s"
				onclick={() => (clearCacheOpen = true)}
			>
				Clear
			</Button>
		</SettingsRow>
		<SettingsRow
			label="Build thumbnail cache"
			description="Pre-generate previews so scrolling is instant"
		>
			<Button
				variant="outlined"
				size="s"
				disabled={buildingThumbs || busy}
				onclick={buildThumbs}
			>
				{buildingThumbs ? "Building…" : "Build"}
			</Button>
		</SettingsRow>
		<SettingsRow
			label="Seen history"
			description="Which statuses were already opened"
		>
			<Button
				variant="outlined"
				size="s"
				onclick={() => (clearSeenOpen = true)}
			>
				Clear
			</Button>
		</SettingsRow>
		<SettingsRow
			label="Privacy"
			description="Statuses stay on your phone. Only updates use GitHub."
			onclick={() => (privacyOpen = true)}
		>
			<ChevronRightIcon
				class="text-muted-foreground size-4"
				aria-hidden="true"
			/>
		</SettingsRow>
	</SettingsSection>

	<SettingsSection title="About">
		<SettingsRow label="Version">
			<span class="text-muted-foreground text-sm tabular-nums">
				{version}
			</span>
		</SettingsRow>
		<SettingsRow label="App updates" description={updateDescription}>
			<Button
				variant="outlined"
				size="s"
				disabled={updateBusy}
				onclick={onUpdateClick}
			>
				{updateActionLabel}
			</Button>
		</SettingsRow>
		<SettingsRow label="Privacy policy" onclick={() => (policyOpen = true)}>
			<ChevronRightIcon
				class="text-muted-foreground size-4"
				aria-hidden="true"
			/>
		</SettingsRow>
		<SettingsRow
			label="Open-source licences"
			onclick={() => (licencesOpen = true)}
		>
			<ChevronRightIcon
				class="text-muted-foreground size-4"
				aria-hidden="true"
			/>
		</SettingsRow>
		<SettingsRow
			label="Affiliation"
			description="Not affiliated with WhatsApp or Meta."
		/>
	</SettingsSection>
</main>

<BottomNav />

<AppDialog
	open={clearCacheOpen}
	headline="Clear the preview cache?"
	onclose={() => (clearCacheOpen = false)}
>
	<p class="text-sm leading-relaxed">
		Thumbnails and previews are rebuilt when you need them. Your saved
		statuses are not touched.
	</p>
	{#snippet actions()}
		<Button variant="text" onclick={() => (clearCacheOpen = false)}>
			Cancel
		</Button>
		<Button variant="text" onclick={clearCache} disabled={busy}>
			Clear
		</Button>
	{/snippet}
</AppDialog>

<AppDialog
	open={clearSeenOpen}
	headline="Clear seen history?"
	onclose={() => (clearSeenOpen = false)}
>
	<p class="text-sm leading-relaxed">
		Every status will look new again, and notifications may announce the whole
		folder once.
	</p>
	{#snippet actions()}
		<Button variant="text" onclick={() => (clearSeenOpen = false)}>
			Cancel
		</Button>
		<Button
			variant="text"
			style="--mtrl-button-text-color: var(--mtrl-sys-color-error)"
			onclick={clearSeen}
		>
			Clear
		</Button>
	{/snippet}
</AppDialog>

<AppSheet
	open={privacyOpen}
	headline="Privacy"
	onclose={() => (privacyOpen = false)}
>
	<div class="space-y-4 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
		<p class="mtrl-title-medium">Your statuses and files never leave your phone.</p>
		<div class="text-muted-foreground space-y-2 text-sm leading-relaxed">
			<p>
				The only network use is GitHub: checking for and downloading
				updates, only when you tap Check for updates.
			</p>
			<p>
				No server, no account, no analytics. The only data it touches is
				the status folder you grant.
			</p>
			<p>No WhatsApp messages, chats or contacts are read.</p>
		</div>
	</div>
</AppSheet>

<AppSheet
	open={policyOpen}
	headline="Privacy policy"
	onclose={() => (policyOpen = false)}
>
	<div class="pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
		<div class="text-muted-foreground space-y-3 text-sm leading-relaxed">
			<p>
				There is no server, no account and no analytics. The app talks
				only to GitHub, and only when you tap Check for updates, to look
				for a newer version and download it.
			</p>
			<p>
				On your phone it keeps the folder grants you choose, which
				statuses you opened, your settings, and cached thumbnails and
				previews. None of that leaves the device.
			</p>
			<p>
				If you allow notification access, the service reads only the
				sending package name and the time, to start a scan. It never
				reads or stores notification text or attachments.
			</p>
			<p>
				Files leave the phone only when you tap Share and pick a
				destination yourself. WhatsApp messages, chats and contacts are
				never read.
			</p>
			<p>
				Settings can clear the preview cache and seen history. Android
				settings can revoke folder access. Uninstalling removes the
				app's private data; files you saved to your gallery stay until
				you delete them.
			</p>
		</div>
	</div>
</AppSheet>

<AppSheet
	open={licencesOpen}
	headline="Open-source licences"
	onclose={() => (licencesOpen = false)}
>
	<div class="pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
		<ul class="text-muted-foreground space-y-2 text-sm">
			<li class="flex justify-between gap-3">
				<span>Svelte and SvelteKit</span><span>MIT</span>
			</li>
			<li class="flex justify-between gap-3">
				<span>Tailwind CSS</span><span>MIT</span>
			</li>
			<li class="flex justify-between gap-3">
				<span>material (md3.io)</span><span>MIT</span>
			</li>
			<li class="flex justify-between gap-3">
				<span>Lucide icons</span><span>ISC</span>
			</li>
			<li class="flex justify-between gap-3">
				<span>Geist font</span><span>OFL-1.1</span>
			</li>
			<li class="flex justify-between gap-3">
				<span>mode-watcher</span><span>MIT</span>
			</li>
			<li class="flex justify-between gap-3">
				<span>Capacitor</span><span>MIT</span>
			</li>
			<li class="flex justify-between gap-3">
				<span>Kotlin</span><span>Apache-2.0</span>
			</li>
			<li class="flex justify-between gap-3">
				<span>AndroidX and WorkManager</span><span>Apache-2.0</span>
			</li>
		</ul>
	</div>
</AppSheet>

<AppSheet
	open={instantExplainOpen}
	headline="Instant detection needs extra access"
	onclose={() => (instantExplainOpen = false)}
>
	<div class="space-y-5 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
		<p class="text-muted-foreground text-sm leading-relaxed">
			Android grants notification access to all notifications, not just
			WhatsApp's. Status Saver for WhatsApp only reads the package name and
			the time, never the text, and only while this is on.
		</p>
		<div class="flex flex-col gap-2">
			<Button
				variant="filled"
				size="m"
				class="grid w-full"
				onclick={openNotificationAccess}
			>
				Open Android settings
			</Button>
			<Button
				variant="text"
				size="m"
				class="grid w-full"
				onclick={() => (instantExplainOpen = false)}
			>
				Not now
			</Button>
		</div>
	</div>
</AppSheet>
