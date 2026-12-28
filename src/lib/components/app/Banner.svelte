<script lang="ts">
	import InfoIcon from "@lucide/svelte/icons/info";
	import TriangleAlertIcon from "@lucide/svelte/icons/triangle-alert";
	import { Button, IconButton, Tooltip } from "material/svelte";
	import { icon } from "#lib/icons";

	interface Props {
		message: string;
		tone?: "info" | "warning" | "error";
		actionLabel?: string;
		onaction?: () => void;
		dismissible?: boolean;
		ondismiss?: () => void;
	}

	let {
		message,
		tone = "warning",
		actionLabel,
		onaction,
		dismissible = false,
		ondismiss,
	}: Props = $props();
</script>

<div
	role="status"
	class={[
		"flex items-center gap-2 rounded-md border px-3 py-2 text-sm",
		tone === "error"
			? "border-error/30 bg-error-container text-on-error-container"
			: tone === "info"
				? "bg-muted border-border"
				: "border-warning/30 bg-warning/10",
	]}
>
	{#if tone === "info"}
		<InfoIcon class="size-5 shrink-0" aria-hidden="true" />
	{:else}
		<TriangleAlertIcon class="size-5 shrink-0" aria-hidden="true" />
	{/if}
	<p class="min-w-0 flex-1">{message}</p>
	{#if actionLabel}
		<Button
			size="s"
			variant="outlined"
			class="shrink-0"
			onclick={() => onaction?.()}
		>
			{actionLabel}
		</Button>
	{/if}
	{#if dismissible}
		<IconButton
			id="banner-dismiss"
			class="tap-48 shrink-0"
			icon={icon("x")}
			ariaLabel="Dismiss"
			onclick={() => ondismiss?.()}
		/>
		<Tooltip for="banner-dismiss" text="Dismiss" position="bottom" />
	{/if}
</div>
