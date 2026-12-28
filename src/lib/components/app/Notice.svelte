<script lang="ts">
	import TriangleAlertIcon from "@lucide/svelte/icons/triangle-alert";

	interface Props {
		title: string;
		body: string;
	}
	let { title, body }: Props = $props();
</script>

<div
	role="alert"
	class="border-error/30 bg-error-container text-on-error-container flex items-start gap-3 rounded-xl border p-3.5"
>
	<TriangleAlertIcon class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
	<div class="min-w-0 flex-1">
		<p class="text-sm font-semibold">{title}</p>
		<p class="mt-0.5 text-sm opacity-85">{body}</p>
	</div>
</div>
