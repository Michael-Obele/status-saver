<script lang="ts">
	import { Button, IconButton, Progress, Tooltip } from "material/svelte";
	import { formatBytes, formatCount } from "#lib/format";
	import { icon } from "#lib/icons";
	import type { SaveProgress } from "#lib/types";

	interface Props {
		count: number;
		bytes: number;
		saving?: boolean;
		progress?: SaveProgress | null;
		onsave: () => void;
		onshare: () => void;
		oncancel: () => void;
		onstop?: () => void;
	}

	let {
		count,
		bytes,
		saving = false,
		progress,
		onsave,
		onshare,
		oncancel,
		onstop,
	}: Props = $props();
</script>

<div
	class="bg-popover text-popover-foreground border-border fixed inset-x-0 bottom-0 z-50 border-t shadow-lg"
	style="padding-bottom: max(0.5rem, env(safe-area-inset-bottom));"
>
	<div class="mx-auto flex max-w-md flex-col gap-2 px-4 pt-2">
		{#if saving && progress}
			<div class="flex items-center gap-2">
				<Progress
					value={progress.completed}
					max={Math.max(1, progress.total)}
					ariaLabel="Saving statuses"
					class="w-full flex-1"
				/>
				<span class="text-muted-foreground text-xs tabular-nums">
					{progress.completed}/{progress.total}
				</span>
			</div>
		{/if}
		<div class="flex items-center gap-2">
			<div class="min-w-0 flex-1">
				<p class="text-sm font-medium">
					{formatCount(count, "selected", "selected")}
				</p>
				<p class="text-muted-foreground text-xs">
					{formatBytes(bytes)}
				</p>
			</div>
			<IconButton
				id="selection-bar-cancel"
				class="tap-48 shrink-0"
				icon={icon("x")}
				ariaLabel={saving ? "Stop saving" : "Cancel selection"}
				onclick={saving ? () => onstop?.() : oncancel}
			/>
			<Tooltip
				for="selection-bar-cancel"
				text={saving ? "Stop saving" : "Cancel selection"}
				position="top"
			/>
			<Button
				variant="outlined"
				size="s"
				icon={icon("share")}
				onclick={onshare}
				disabled={saving}
			>
				Share
			</Button>
			<Button
				variant="filled"
				size="s"
				icon={icon("download")}
				onclick={onsave}
				disabled={saving}
			>
				{saving ? "Saving..." : "Save"}
			</Button>
		</div>
	</div>
</div>
