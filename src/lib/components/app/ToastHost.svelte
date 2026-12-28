<script lang="ts">
	import ToastItem from "#lib/components/app/ToastItem.svelte";
	import { toastState, type ToastEntry } from "#lib/toast.svelte";

	function remove(id: number): void {
		toastState.items = toastState.items.filter((entry) => entry.id !== id);
	}

	function runAction(entry: ToastEntry): void {
		entry.action?.onClick();
		remove(entry.id);
	}
</script>

{#each toastState.items as entry (entry.id)}
	<ToastItem
		{entry}
		onaction={() => runAction(entry)}
		onclose={() => remove(entry.id)}
	/>
{/each}
