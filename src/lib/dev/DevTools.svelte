<script lang="ts">
	import { onMount } from "svelte";
	import { Button, Fab } from "material/svelte";
	import AppSheet from "#lib/components/app/AppSheet.svelte";
	import { icon } from "#lib/icons";
	import {
		getDevApi,
		installDevTriggers,
		type ToastDemoKind,
	} from "./triggers";

	let open = $state(false);

	onMount(installDevTriggers);

	function seed(page: "/saved" | "/statuses", statuses = true): void {
		const dev = getDevApi();
		void dev
			.seedDemo(statuses ? undefined : { statuses: false })
			.then(() => dev.reload(page));
	}

	function reset(): void {
		const dev = getDevApi();
		void dev.resetDemo().then(() => dev.reload("/"));
	}

	function toastDemo(
		kind: ToastDemoKind,
		options?: { long?: boolean; action?: boolean },
	): void {
		getDevApi().showToast(kind, options);
	}

	function failNext(
		method: "listSaved" | "listStatuses",
		code: string,
		page: string,
	): void {
		const dev = getDevApi();
		dev.failNext(method, code);
		dev.reload(page);
	}

	function navigate(path: string): void {
		open = false;
		void getDevApi().navigate(path);
	}
</script>

<div
	class="fixed right-3 z-[60]"
	style="bottom: calc(env(safe-area-inset-bottom) + 5.25rem)"
>
	<Fab
		icon={icon("flask-conical")}
		ariaLabel="Open dev triggers"
		data-dev-tools="button"
		onclick={() => (open = true)}
	/>
</div>

<AppSheet open={open} headline="Dev triggers" onclose={() => (open = false)}>
	<div class="space-y-5 pb-2">
		<p class="text-muted-foreground text-sm">
			Development only. These tools do not ship in release builds.
		</p>

		<section class="space-y-2">
			<h3 class="mtrl-label-large text-muted-foreground">Demo data</h3>
			<div class="grid grid-cols-2 gap-2">
				<Button
					variant="outlined"
					size="s"
					onclick={() => seed("/saved")}
				>
					Seed demo + Saved
				</Button>
				<Button
					variant="outlined"
					size="s"
					onclick={() => seed("/statuses")}
				>
					Seed demo + Statuses
				</Button>
				<Button
					variant="outlined"
					size="s"
					onclick={() => seed("/saved", false)}
				>
					Seed saved only
				</Button>
				<Button variant="outlined" size="s" onclick={reset}>
					Reset mock + reload
				</Button>
			</div>
		</section>

		<section class="space-y-2">
			<h3 class="mtrl-label-large text-muted-foreground">Snackbars</h3>
			<div class="grid grid-cols-3 gap-2">
				<Button
					variant="outlined"
					size="s"
					onclick={() => toastDemo("default")}
				>
					Default
				</Button>
				<Button
					variant="outlined"
					size="s"
					onclick={() => toastDemo("success")}
				>
					Success
				</Button>
				<Button
					variant="outlined"
					size="s"
					onclick={() => toastDemo("info")}
				>
					Info
				</Button>
				<Button
					variant="outlined"
					size="s"
					onclick={() => toastDemo("warning")}
				>
					Warning
				</Button>
				<Button
					variant="outlined"
					size="s"
					onclick={() => toastDemo("error")}
				>
					Error
				</Button>
				<Button
					variant="outlined"
					size="s"
					onclick={() => toastDemo("success", { long: true, action: true })}
				>
					Long + action
				</Button>
			</div>
		</section>

		<section class="space-y-2">
			<h3 class="mtrl-label-large text-muted-foreground">Failures</h3>
			<div class="grid gap-2">
				<Button
					variant="outlined"
					size="s"
					onclick={() => failNext("listSaved", "INTERNAL", "/saved")}
				>
					Fail next Saved load
				</Button>
				<Button
					variant="outlined"
					size="s"
					onclick={() =>
						failNext("listStatuses", "FOLDER_NOT_GRANTED", "/statuses")}
				>
					Fail next Status load
				</Button>
			</div>
			<p class="text-muted-foreground text-xs">
				The reload triggers the queued failure once, then normal loading
				resumes.
			</p>
		</section>

		<section class="space-y-2">
			<h3 class="mtrl-label-large text-muted-foreground">Navigate</h3>
			<div class="grid grid-cols-2 gap-2">
				<Button variant="outlined" size="s" onclick={() => navigate("/statuses")}>
					Statuses
				</Button>
				<Button variant="outlined" size="s" onclick={() => navigate("/saved")}>
					Saved
				</Button>
				<Button variant="outlined" size="s" onclick={() => navigate("/settings")}>
					Settings
				</Button>
				<Button variant="outlined" size="s" onclick={() => navigate("/onboarding")}>
					Onboarding
				</Button>
			</div>
		</section>
	</div>
</AppSheet>
