<script lang="ts">
    import { onMount, type Component } from "svelte";

    // The dev panel is only ever imported in development, so its code (and the
    // dev triggers it installs) never reaches a production bundle.
    let Tools = $state<Component | null>(null);

    onMount(() => {
        let alive = true;
        void import("./DevTools.svelte").then((module) => {
            if (alive) Tools = module.default;
        });
        return () => {
            alive = false;
        };
    });
</script>

{#if Tools}
    <Tools />
{/if}
