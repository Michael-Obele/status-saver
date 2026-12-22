<script lang="ts">
    import { onMount } from "svelte";
    import FlaskConicalIcon from "@lucide/svelte/icons/flask-conical";
    import { Button } from "#lib/components/ui/button";
    import {
        Sheet,
        SheetContent,
        SheetDescription,
        SheetHeader,
        SheetTitle,
    } from "#lib/components/ui/sheet";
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

<Button
    variant="default"
    size="icon"
    class="bg-foreground text-background hover:bg-foreground/90 fixed right-3 z-[60] size-11 rounded-full shadow-lg"
    style="bottom: calc(env(safe-area-inset-bottom) + 5.5rem)"
    aria-label="Open dev triggers"
    data-dev-tools="button"
    onclick={() => (open = true)}
>
    <FlaskConicalIcon class="size-5" aria-hidden="true" />
</Button>

<Sheet bind:open>
    <SheetContent
        side="bottom"
        class="rounded-t-md pb-[calc(env(safe-area-inset-bottom)+1rem)] max-h-[85dvh] overflow-y-auto"
    >
        <SheetHeader>
            <SheetTitle>Dev triggers</SheetTitle>
            <SheetDescription>
                Development only. These tools do not ship in release builds.
            </SheetDescription>
        </SheetHeader>

        <div class="space-y-5 pb-2">
            <section class="space-y-2">
                <h3
                    class="text-muted-foreground text-xs font-medium tracking-wide uppercase"
                >
                    Demo data
                </h3>
                <div class="grid grid-cols-2 gap-2">
                    <Button
                        variant="outline"
                        class="h-10 justify-start px-2.5 text-xs"
                        onclick={() => seed("/saved")}
                    >
                        Seed demo + Saved
                    </Button>
                    <Button
                        variant="outline"
                        class="h-10 justify-start px-2.5 text-xs"
                        onclick={() => seed("/statuses")}
                    >
                        Seed demo + Statuses
                    </Button>
                    <Button
                        variant="outline"
                        class="h-10 justify-start px-2.5 text-xs"
                        onclick={() => seed("/saved", false)}
                    >
                        Seed saved only
                    </Button>
                    <Button
                        variant="outline"
                        class="h-10 justify-start px-2.5 text-xs"
                        onclick={reset}
                    >
                        Reset mock + reload
                    </Button>
                </div>
            </section>

            <section class="space-y-2">
                <h3
                    class="text-muted-foreground text-xs font-medium tracking-wide uppercase"
                >
                    Toasts
                </h3>
                <div class="grid grid-cols-3 gap-2">
                    <Button
                        variant="outline"
                        class="h-10 text-xs"
                        onclick={() => toastDemo("default")}
                    >
                        Default
                    </Button>
                    <Button
                        variant="outline"
                        class="h-10 text-xs"
                        onclick={() => toastDemo("success")}
                    >
                        Success
                    </Button>
                    <Button
                        variant="outline"
                        class="h-10 text-xs"
                        onclick={() => toastDemo("info")}
                    >
                        Info
                    </Button>
                    <Button
                        variant="outline"
                        class="h-10 text-xs"
                        onclick={() => toastDemo("warning")}
                    >
                        Warning
                    </Button>
                    <Button
                        variant="outline"
                        class="h-10 text-xs"
                        onclick={() => toastDemo("error")}
                    >
                        Error
                    </Button>
                    <Button
                        variant="outline"
                        class="h-10 text-xs"
                        onclick={() =>
                            toastDemo("success", { long: true, action: true })}
                    >
                        Long toast
                    </Button>
                </div>
            </section>

            <section class="space-y-2">
                <h3
                    class="text-muted-foreground text-xs font-medium tracking-wide uppercase"
                >
                    Failures
                </h3>
                <div class="grid gap-2">
                    <Button
                        variant="outline"
                        class="h-10 justify-start text-xs"
                        onclick={() =>
                            failNext("listSaved", "INTERNAL", "/saved")}
                    >
                        Fail next Saved load
                    </Button>
                    <Button
                        variant="outline"
                        class="h-10 justify-start text-xs"
                        onclick={() =>
                            failNext(
                                "listStatuses",
                                "FOLDER_NOT_GRANTED",
                                "/statuses",
                            )}
                    >
                        Fail next Status load
                    </Button>
                </div>
                <p class="text-muted-foreground text-xs">
                    The reload triggers the queued failure once, then normal
                    loading resumes.
                </p>
            </section>

            <section class="space-y-2">
                <h3
                    class="text-muted-foreground text-xs font-medium tracking-wide uppercase"
                >
                    Navigate
                </h3>
                <div class="grid grid-cols-2 gap-2">
                    <Button
                        variant="outline"
                        class="h-10 text-xs"
                        onclick={() => navigate("/statuses")}
                    >
                        Statuses
                    </Button>
                    <Button
                        variant="outline"
                        class="h-10 text-xs"
                        onclick={() => navigate("/saved")}
                    >
                        Saved
                    </Button>
                    <Button
                        variant="outline"
                        class="h-10 text-xs"
                        onclick={() => navigate("/settings")}
                    >
                        Settings
                    </Button>
                    <Button
                        variant="outline"
                        class="h-10 text-xs"
                        onclick={() => navigate("/onboarding")}
                    >
                        Onboarding
                    </Button>
                </div>
            </section>
        </div>
    </SheetContent>
</Sheet>
