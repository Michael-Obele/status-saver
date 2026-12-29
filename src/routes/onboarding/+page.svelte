<script lang="ts">
	import { goto } from "$app/navigation";
	import { onDestroy, onMount } from "svelte";
	import BellIcon from "@lucide/svelte/icons/bell";
	import FolderIcon from "@lucide/svelte/icons/folder";
	import ShieldCheckIcon from "@lucide/svelte/icons/shield-check";
	import { Button } from "material/svelte";
	import AppSheet from "#lib/components/app/AppSheet.svelte";
	import Notice from "#lib/components/app/Notice.svelte";
	import { icon } from "#lib/icons";
	import { toAppError } from "#lib/native/errors";
	import { getSession } from "#lib/state/session.svelte";
	import type { AppError, FolderFlavor } from "#lib/types";

	const session = getSession();
	let shownFlavor = $state<FolderFlavor>("whatsapp");
	const STATUS_PATH = $derived(
		`Android/media/${shownFlavor === "business" ? "com.whatsapp.w4b" : "com.whatsapp"}/WhatsApp/Media/.Statuses`,
	);
	const pathParts = $derived(STATUS_PATH.split("/"));

	let step = $state<"welcome" | "pick" | "save" | "notifications">("welcome");
	let whyOpen = $state(false);
	let picking = $state<FolderFlavor | null>(null);
	let error = $state<AppError | null>(null);
	let copied = $state(false);
	let copyTimer: ReturnType<typeof setTimeout> | undefined;
	let permissionNote = $state(false);

	onMount(() => {
		function onBack(event: Event): void {
			if (whyOpen) return;
			if (step === "welcome") return;
			event.preventDefault();
			step =
				step === "notifications"
					? "save"
					: step === "save"
						? "pick"
						: "welcome";
		}
		window.addEventListener("status-saver:back", onBack);
		return () => window.removeEventListener("status-saver:back", onBack);
	});

	onDestroy(() => clearTimeout(copyTimer));

	async function choose(flavor: FolderFlavor): Promise<void> {
		// Show the flavour being picked before Android's picker opens.
		shownFlavor = flavor;
		picking = flavor;
		error = null;
		try {
			await session.grantFolder(flavor);
			step = "save";
		} catch (caught) {
			const appError = toAppError(caught);
			// Backing out of Android's picker is not an error worth showing.
			if (appError.code !== "JOB_CANCELLED") error = appError;
		} finally {
			picking = null;
		}
	}

	async function copyPath(): Promise<void> {
		try {
			await navigator.clipboard.writeText(STATUS_PATH);
			copied = true;
			clearTimeout(copyTimer);
			copyTimer = setTimeout(() => (copied = false), 1500);
		} catch {
			// Clipboard access can be denied; the path is still readable on screen.
		}
	}

	async function chooseSaveFolder(): Promise<void> {
		error = null;
		try {
			await session.chooseSaveFolder();
		} catch (caught) {
			const appError = toAppError(caught);
			if (appError.code !== "JOB_CANCELLED") error = appError;
		}
	}

	async function useGallery(): Promise<void> {
		error = null;
		try {
			await session.useGalleryForSaves();
		} catch (caught) {
			error = toAppError(caught);
		}
	}

	async function enableNotifications(): Promise<void> {
		const granted = await session.requestNotifications();
		if (granted) await goto("/statuses");
		else permissionNote = true;
	}
</script>

<main
	class="inset-top-header mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]"
>
	{#if step === "welcome"}
		<div class="flex flex-1 flex-col justify-center gap-6 py-8">
			<div
				class="bg-primary-container text-on-primary-container flex size-20 items-center justify-center rounded-2xl"
			>
				<ShieldCheckIcon class="size-10" aria-hidden="true" />
			</div>
			<div class="space-y-3">
				<h1 class="mtrl-display-small">
					Keep the statuses you've already seen.
				</h1>
				<p class="text-muted-foreground mtrl-body-large">
					WhatsApp keeps a copy of each status after you view it, then
					deletes it after about a day. Status Saver shows those
					copies and saves the ones you like wherever you choose.
				</p>
			</div>
			<p class="text-muted-foreground flex items-center gap-2 text-sm">
				<ShieldCheckIcon class="size-4" aria-hidden="true" />
				<span>
					Your statuses and files stay on your phone. Only update checks
					contact GitHub, when you tap Check for updates.
				</span>
			</p>
		</div>
		<div class="space-y-2">
			<Button
				variant="filled"
				size="m"
				class="grid w-full"
				onclick={() => (step = "pick")}
			>
				Get started
			</Button>
			<Button
				variant="text"
				size="m"
				class="grid w-full"
				onclick={() => (whyOpen = true)}
			>
				Why do I need to pick a folder?
			</Button>
		</div>
	{:else if step === "pick"}
		<div class="flex flex-1 flex-col gap-6 py-8">
			<div class="space-y-2">
				<h1 class="mtrl-headline-medium">Find your status folder</h1>
				<p class="text-muted-foreground">
					Pick WhatsApp's hidden status folder. Android remembers your
					choice.
				</p>
			</div>

			<div class="bg-card border-border rounded-md border p-4">
				<p class="text-muted-foreground text-xs">Look for</p>
				<code
					class="mt-1.5 block font-mono text-sm [overflow-wrap:anywhere]"
				>
					{#each pathParts as part, index (index)}{#if index > 0}<wbr
							/>/{/if}{part}{/each}
				</code>
				<Button
					variant="tonal"
					size="s"
					class="mt-3"
					icon={icon(copied ? "check" : "copy")}
					onclick={copyPath}
				>
					{copied ? "Copied" : "Copy path"}
				</Button>
			</div>

			{#if error}
				<Notice title={error.title} body={error.body} />
			{/if}

			<div class="space-y-2">
				<Button
					variant="filled"
					size="m"
					class="grid w-full"
					icon={picking === "whatsapp" ? undefined : icon("folder")}
					onclick={() => choose("whatsapp")}
					disabled={picking !== null}
				>
					{picking === "whatsapp"
						? "Opening Android's picker..."
						: "Choose folder"}
				</Button>
				<Button
					variant="outlined"
					size="m"
					class="grid w-full"
					onclick={() => choose("business")}
					disabled={picking !== null}
				>
					{picking === "business"
						? "Opening Android's picker..."
						: "Choose the Business folder instead"}
				</Button>
			</div>

			<p class="text-muted-foreground text-xs">
				Can't see <code class="font-mono">.Statuses</code>? In the
				picker menu, turn on
				<strong>Show hidden files</strong>.
			</p>
		</div>
	{:else if step === "save"}
		<div class="flex flex-1 flex-col justify-center gap-6 py-8">
			<div
				class="bg-secondary-container text-on-secondary-container flex size-20 items-center justify-center rounded-2xl"
			>
				<FolderIcon class="size-10" aria-hidden="true" />
			</div>
			<div class="space-y-2">
				<h1 class="mtrl-headline-medium">
					Where should saved statuses go?
				</h1>
				<p class="text-muted-foreground">
					They go to Pictures/Status Saver by default. Pick another
					folder if you keep media somewhere else.
				</p>
			</div>
			<div class="bg-card border-border rounded-md border p-4">
				<p class="text-muted-foreground text-xs">Saving to</p>
				<p class="mt-1 text-sm font-medium [overflow-wrap:anywhere]">
					{session.saveDestination}
				</p>
			</div>
			{#if error}
				<Notice title={error.title} body={error.body} />
			{/if}
		</div>
		<div class="space-y-2">
			<Button
				variant="filled"
				size="m"
				class="grid w-full"
				onclick={() => (step = "notifications")}
			>
				Continue
			</Button>
			<Button
				variant="outlined"
				size="m"
				class="grid w-full"
				onclick={chooseSaveFolder}
			>
				Choose a folder
			</Button>
			{#if session.saveFolder}
				<Button
					variant="text"
					size="m"
					class="grid w-full"
					onclick={useGallery}
				>
					Use the gallery instead
				</Button>
			{/if}
		</div>
	{:else}
		<div class="flex flex-1 flex-col justify-center gap-6 py-8">
			<div
				class="bg-tertiary-container text-on-tertiary-container flex size-20 items-center justify-center rounded-2xl"
			>
				<BellIcon class="size-10" aria-hidden="true" />
			</div>
			<div class="space-y-2">
				<h1 class="mtrl-headline-medium">
					Tell me when new statuses arrive?
				</h1>
				<p class="text-muted-foreground">
					Status Saver checks as soon as a status notification
					arrives, with a periodic check as a backup. Android may
					delay a check to save battery.
				</p>
			</div>
			{#if permissionNote}
				<Notice
					title="Notifications are off"
					body="You can turn them on later in Settings. The app still works without them."
				/>
			{/if}
		</div>
		<div class="space-y-2">
			{#if permissionNote}
				<Button
					variant="filled"
					size="m"
					class="grid w-full"
					onclick={() => goto("/statuses")}
				>
					Continue
				</Button>
			{:else}
				<Button
					variant="filled"
					size="m"
					class="grid w-full"
					onclick={enableNotifications}
				>
					Turn on notifications
				</Button>
				<Button
					variant="text"
					size="m"
					class="grid w-full"
					onclick={() => goto("/statuses")}
				>
					Not now
				</Button>
			{/if}
		</div>
	{/if}
</main>

<AppSheet open={whyOpen} headline="Why pick a folder?" onclose={() => (whyOpen = false)}>
	<div class="space-y-5 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
		<p class="text-muted-foreground text-sm leading-relaxed">
			Android does not let one app read another app's files on its own. You
			choose the folder once in Android's file picker, and the app can read
			only that folder. It cannot see your photos, chats or anything else.
		</p>
		<Button
			variant="filled"
			size="m"
			class="grid w-full"
			onclick={() => (whyOpen = false)}
		>
			Got it
		</Button>
	</div>
</AppSheet>
