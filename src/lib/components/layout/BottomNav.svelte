<script lang="ts">
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import { NavigationBar, NavigationBarItem } from "material/svelte";
	import { icon } from "#lib/icons";
	import { getSession } from "#lib/state/session.svelte";

	const session = getSession();

	const tabs = [
		{ href: "/statuses", label: "Statuses", icon: "images" },
		{ href: "/saved", label: "Saved", icon: "bookmark" },
		{ href: "/settings", label: "Settings", icon: "settings" },
	] as const;

	const active = $derived(
		tabs.find((tab) => isActive(tab.href))?.href ?? "/statuses",
	);

	function isActive(href: string): boolean {
		return (
			page.url.pathname === href || page.url.pathname.startsWith(`${href}/`)
		);
	}
</script>

<div
	class="border-border bg-background/95 fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur"
	style="padding-bottom: max(0.25rem, env(safe-area-inset-bottom));"
>
	<NavigationBar
		value={active}
		ariaLabel="Main"
		class="mx-auto flex w-full max-w-md justify-center"
		onchange={(event) => {
			if (event.detail.value !== page.url.pathname)
				void goto(event.detail.value);
		}}
	>
		{#each tabs as tab (tab.href)}
			<NavigationBarItem
				value={tab.href}
				icon={icon(tab.icon)}
				selectedIcon={icon(tab.icon)}
				badge={tab.href === "/statuses" && session.newCount > 0
					? String(session.newCount)
					: undefined}
				badgeLabel={tab.href === "/statuses" && session.newCount > 0
					? `${session.newCount} new`
					: undefined}
			>
				{tab.label}
			</NavigationBarItem>
		{/each}
	</NavigationBar>
</div>
