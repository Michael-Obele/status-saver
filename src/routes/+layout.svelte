<script lang="ts">
	import "./layout.css";
	import "material/styles/base";
	import "material/styles/typography";
	import "material/elements/preupgrade.css";
	import favicon from "#lib/assets/favicon.svg";
	import { ModeWatcher, mode } from "mode-watcher";
	import ToastHost from "#lib/components/app/ToastHost.svelte";
	import type { LayoutProps } from "./$types";
	import { Library, setLibrary } from "#lib/state/library.svelte";
	import { Session, setSession } from "#lib/state/session.svelte";
	import { onMount } from "svelte";
	import { Capacitor } from "@capacitor/core";
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import { browser } from "$app/env";
	import { toast } from "#lib/toast.svelte";
	import { applyAppTheme, applyInitialTheme, normalizeSeed, readStoredSeed, storeSeed, FALLBACK_SEED } from "#lib/theme";
	import { deepLinkTarget } from "#lib/native/links";
	import DevToolsMount from "#lib/dev/DevToolsMount.svelte";
	import {
		backToStatuses,
		clearViewerFromStatuses,
		markViewerFromStatuses,
	} from "#lib/hooks/navigation";

	let { children }: LayoutProps = $props();

	const session = new Session();
	setSession(session);
	const library = new Library(session);
	setLibrary(library);

	let accentSeed = $state(readStoredSeed() ?? FALLBACK_SEED);
	let lastBackAt = 0;

	if (browser) {
		applyInitialTheme(
			document.documentElement.classList.contains("dark") ? "dark" : "light",
		);
	}

	function refreshAccent(): void {
		void session.bridge
			.getSystemAccent()
			.then(({ color }) => {
				const seed = normalizeSeed(color);
				if (!seed) return;
				accentSeed = seed;
				storeSeed(seed);
			})
			.catch(() => {});
	}

	onMount(() => {
		void session.refresh();
		refreshAccent();
	});

	$effect(() => {
		page.url.pathname;
		lastBackAt = 0;
	});

	$effect(() => {
		if (!page.url.pathname.startsWith("/viewer/"))
			clearViewerFromStatuses();
	});

	// Re-read the native source of truth after every resume.
	$effect(() => {
		function onVisibility(): void {
			if (document.visibilityState === "visible") {
				void session.refresh();
				refreshAccent();
			}
		}
		document.addEventListener("visibilitychange", onVisibility);
		return () =>
			document.removeEventListener("visibilitychange", onVisibility);
	});

	// Sync the Material scheme and the Android window. A legitimate effect: external systems.
	$effect(() => {
		const dark = mode.current === "dark";
		if (browser) {
			applyAppTheme(accentSeed, dark ? "dark" : "light");
			document.documentElement.classList.toggle("dark", dark);
			document.documentElement.style.colorScheme = dark ? "dark" : "light";
		}
		void session.bridge.setSystemBars({ dark }).catch(() => {});
	});

	// One save-progress listener for the app's lifetime.
	$effect(() => library.startListening());

	// Android back handling and deep links (notification taps).
	$effect(() => {
		if (!Capacitor.isNativePlatform()) return;
		let disposed = false;
		let handles: { remove: () => Promise<void> }[] = [];

		function closeOverlay(): boolean {
			const overlay = document.querySelector<HTMLElement & {
				close?: () => void;
				hide?: () => void;
			}>("m-menu[open]");
			if (overlay) {
				if (typeof overlay.hide === "function") overlay.hide();
				else overlay.close?.();
				return true;
			}
			const modal = document.querySelector<HTMLElement & {
				close?: () => void;
			}>("m-dialog[open], m-bottom-sheet[open], m-side-sheet[open]");
			if (modal) {
				if (typeof modal.close === "function") modal.close();
				return true;
			}
			for (const select of document.querySelectorAll<HTMLElement>("m-select")) {
				const root = select.shadowRoot;
				const field = root?.querySelector<HTMLElement>(".mtrl-select--open");
				if (!field) continue;
				const target =
					field.querySelector<HTMLElement>('input[role="combobox"]') ?? field;
				target.dispatchEvent(
					new KeyboardEvent("keydown", {
						key: "Escape",
						bubbles: true,
						cancelable: true,
						composed: true,
					}),
				);
				target.blur();
				return true;
			}
			return false;
		}

		void import("@capacitor/app").then(async ({ App }) => {
			const back = await App.addListener("backButton", () => {
				if (closeOverlay()) return;
				const backEvent = new CustomEvent("status-saver:back", {
					cancelable: true,
				});
				window.dispatchEvent(backEvent);
				if (backEvent.defaultPrevented) return;
				const path = page.url.pathname;
				if (path.startsWith("/viewer/")) {
					backToStatuses();
					return;
				}
				const isTabRoot =
					path === "/" ||
					path === "/statuses" ||
					path === "/saved" ||
					path === "/settings" ||
					path === "/onboarding";
				if (!isTabRoot) {
					history.back();
					return;
				}
				const now = Date.now();
				if (now - lastBackAt < 2000) void App.exitApp();
				else {
					lastBackAt = now;
					toast("Press back again to exit");
				}
			});

			const links = await App.addListener("appUrlOpen", ({ url }) => {
				const target = deepLinkTarget(url);
				if (!target) return;
				if (
					target.startsWith("/viewer/") &&
					page.url.pathname.startsWith("/viewer/")
				) {
					void goto(target, { replace: true });
					return;
				}
				if (page.url.pathname === "/statuses" && target.startsWith("/viewer/"))
					markViewerFromStatuses();
				void goto(target);
			});

			if (disposed) {
				void back.remove();
				void links.remove();
			} else {
				handles = [back, links];
			}
		});

		return () => {
			disposed = true;
			for (const handle of handles) void handle.remove();
		};
	});
</script>

<ModeWatcher defaultMode="system" />

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="status-bar-scrim" aria-hidden="true"></div>

{@render children()}
<ToastHost />

{#if import.meta.env.DEV}
	<DevToolsMount />
{/if}
