<script lang="ts">
    import {
        ArrowRight,
        ArrowUpRight,
        Bell,
        Download,
        FolderOpen,
        Images,
        Share,
        ShieldCheck,
        Smartphone,
    } from "@lucide/svelte";
    import favicon from "#lib/assets/favicon.svg";
    import { Button } from "#lib/components/ui/button/index.js";
    import * as Card from "#lib/components/ui/card/index.js";

    const downloadUrl =
        "https://github.com/Michael-Obele/status-saver/releases/latest";
    const releasesUrl =
        "https://github.com/Michael-Obele/status-saver/releases";
    const repoUrl = "https://github.com/Michael-Obele/status-saver";

    const steps = [
        {
            number: "01",
            title: "Grant folder access once",
            description:
                "Choose your WhatsApp Statuses folder with Android's folder picker. Status Saver remembers the permission.",
        },
        {
            number: "02",
            title: "Browse what you've viewed",
            description:
                "Find photos, videos, and voice notes together, newest first. Filter by the type of media you want.",
        },
        {
            number: "03",
            title: "Save or share",
            description:
                "Save one or many items to your gallery at original quality, or share them from the preview.",
        },
    ];
</script>

<svelte:head>
    <title>Status Saver — Keep WhatsApp statuses on your phone</title>
</svelte:head>

<div class="flex min-h-screen flex-col">
    <header class="border-b border-border">
        <div
            class="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8"
        >
            <a
                href="/"
                aria-current="page"
                class="inline-flex min-h-11 items-center gap-2.5 rounded-md text-lg font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
                <img
                    src={favicon}
                    alt=""
                    width="36"
                    height="36"
                    class="size-9 rounded-xl"
                />
                <span>Status Saver</span>
            </a>
            <nav
                aria-label="Main navigation"
                class="flex items-center gap-3 sm:gap-5"
            >
                <a
                    href="#how-it-works"
                    class="hidden min-h-11 items-center rounded-md text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:inline-flex"
                >
                    How it works
                </a>
                <Button
                    href={downloadUrl}
                    size="sm"
                    class="h-11 rounded-full px-5 hover:bg-primary-contrast focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                    <Download aria-hidden="true" />
                    Download
                </Button>
            </nav>
        </div>
    </header>

    <main class="flex-1">
        <section
            aria-labelledby="hero-title"
            class="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20 lg:py-24"
        >
            <div class="grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-14">
                <div>
                    <p
                        class="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-primary-contrast"
                    >
                        A private status saver for Android
                    </p>
                    <h1
                        id="hero-title"
                        class="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl"
                    >
                        Statuses disappear.
                        <span class="mt-2 block text-primary-contrast">
                            Keep the ones you want.
                        </span>
                    </h1>
                    <p
                        class="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground"
                    >
                        Browse statuses you've viewed in WhatsApp or WhatsApp
                        Business. Save the photos, videos, and voice notes you
                        choose, right to your phone.
                    </p>
                    <div
                        class="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3"
                    >
                        <Button
                            href={downloadUrl}
                            size="lg"
                            class="h-12 rounded-full px-6 hover:bg-primary-contrast focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                        >
                            <Download aria-hidden="true" />
                            Get the latest release
                        </Button>
                        <a
                            href={releasesUrl}
                            class="inline-flex min-h-11 items-center gap-1 rounded-md text-sm font-medium text-foreground underline underline-offset-4 hover:text-primary-contrast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                        >
                            All releases
                            <ArrowUpRight class="size-4" aria-hidden="true" />
                        </a>
                    </div>
                    <p class="mt-3 text-sm text-muted-foreground">
                        Android APK on GitHub Releases. No account needed.
                    </p>
                </div>

                <Card.Root
                    class="rounded-3xl border border-border bg-card shadow-none ring-0"
                >
                    <Card.Content class="gap-6 p-6 sm:p-8">
                        <div class="flex items-start gap-4">
                            <span
                                class="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary-contrast"
                            >
                                <ShieldCheck
                                    class="size-6"
                                    aria-hidden="true"
                                />
                            </span>
                            <div>
                                <p
                                    class="text-xs font-semibold uppercase tracking-[0.14em] text-primary-contrast"
                                >
                                    Private by design
                                </p>
                                <h2
                                    class="mt-2 text-xl font-semibold tracking-tight sm:text-2xl"
                                >
                                    Your media stays on your phone.
                                </h2>
                            </div>
                        </div>

                        <div
                            class="rounded-2xl border border-border bg-background p-4 sm:p-5"
                        >
                            <p
                                class="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground"
                            >
                                On your device
                            </p>
                            <div class="mt-4 flex flex-col gap-3">
                                <div class="flex items-center gap-3">
                                    <span
                                        class="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary-contrast"
                                    >
                                        <FolderOpen
                                            class="size-5"
                                            aria-hidden="true"
                                        />
                                    </span>
                                    <div>
                                        <p class="font-medium">Status folder</p>
                                        <p
                                            class="text-sm text-muted-foreground"
                                        >
                                            You choose access
                                        </p>
                                    </div>
                                </div>
                                <ArrowRight
                                    class="ml-3 size-4 rotate-90 text-muted-foreground"
                                    aria-hidden="true"
                                />
                                <div class="flex items-center gap-3">
                                    <span
                                        class="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary-contrast"
                                    >
                                        <Images
                                            class="size-5"
                                            aria-hidden="true"
                                        />
                                    </span>
                                    <div>
                                        <p class="font-medium">Your gallery</p>
                                        <p
                                            class="text-sm text-muted-foreground"
                                        >
                                            Only when saved
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <p
                            class="text-sm leading-relaxed text-muted-foreground"
                        >
                            No server, account, or analytics. Saving works
                            offline; you choose what gets saved or shared.
                        </p>
                    </Card.Content>
                </Card.Root>
            </div>

            <ul
                aria-label="Compatibility and privacy highlights"
                class="mt-12 grid gap-5 border-y border-border py-6 sm:grid-cols-3 sm:gap-0"
            >
                <li class="flex items-center gap-3 sm:px-5">
                    <Smartphone
                        class="size-5 shrink-0 text-primary-contrast"
                        aria-hidden="true"
                    />
                    <span class="text-sm font-medium">
                        WhatsApp + WhatsApp Business
                    </span>
                </li>
                <li
                    class="flex items-center gap-3 sm:border-l sm:border-border sm:px-5"
                >
                    <Images
                        class="size-5 shrink-0 text-primary-contrast"
                        aria-hidden="true"
                    />
                    <span class="text-sm font-medium">
                        Photos, videos, and voice notes
                    </span>
                </li>
                <li
                    class="flex items-center gap-3 sm:border-l sm:border-border sm:px-5"
                >
                    <ShieldCheck
                        class="size-5 shrink-0 text-primary-contrast"
                        aria-hidden="true"
                    />
                    <span class="text-sm font-medium">
                        No account or analytics
                    </span>
                </li>
            </ul>
        </section>

        <section
            id="how-it-works"
            aria-labelledby="how-heading"
            class="border-t border-border"
        >
            <div class="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
                <div class="max-w-2xl">
                    <p
                        class="text-xs font-semibold uppercase tracking-[0.16em] text-primary-contrast"
                    >
                        Simple setup
                    </p>
                    <h2
                        id="how-heading"
                        class="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl"
                    >
                        Access once. Save any time.
                    </h2>
                    <p
                        class="mt-3 text-base leading-relaxed text-muted-foreground"
                    >
                        Grant access to the folder you choose, then keep the
                        statuses you want with a tap.
                    </p>
                </div>
                <ol class="mt-8 grid gap-4 sm:grid-cols-3">
                    {#each steps as step (step.number)}
                        <li>
                            <Card.Root
                                class="h-full rounded-2xl border border-border bg-card shadow-none ring-0"
                            >
                                <Card.Content class="gap-4 p-6">
                                    <span
                                        class="grid size-10 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary-contrast"
                                    >
                                        {step.number}
                                    </span>
                                    <h3
                                        class="text-lg font-semibold tracking-tight"
                                    >
                                        {step.title}
                                    </h3>
                                    <p
                                        class="text-sm leading-relaxed text-muted-foreground"
                                    >
                                        {step.description}
                                    </p>
                                </Card.Content>
                            </Card.Root>
                        </li>
                    {/each}
                </ol>
            </div>
        </section>

        <section
            aria-labelledby="features-heading"
            class="border-t border-border"
        >
            <div class="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
                <div class="max-w-2xl">
                    <p
                        class="text-xs font-semibold uppercase tracking-[0.16em] text-primary-contrast"
                    >
                        Made for everyday use
                    </p>
                    <h2
                        id="features-heading"
                        class="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl"
                    >
                        Everything you need. Nothing extra.
                    </h2>
                </div>
                <ul class="mt-8 grid gap-4 sm:grid-cols-2">
                    <li>
                        <Card.Root
                            class="h-full rounded-2xl border border-border bg-card shadow-none ring-0"
                        >
                            <Card.Content class="gap-4 p-6">
                                <Images
                                    class="size-5 text-primary-contrast"
                                    aria-hidden="true"
                                />
                                <div>
                                    <h3 class="text-base font-semibold">
                                        Browse with filters
                                    </h3>
                                    <p
                                        class="mt-2 text-sm leading-relaxed text-muted-foreground"
                                    >
                                        See viewed photos, videos, and voice
                                        notes newest first, then filter by type.
                                    </p>
                                </div>
                            </Card.Content>
                        </Card.Root>
                    </li>
                    <li>
                        <Card.Root
                            class="h-full rounded-2xl border border-border bg-card shadow-none ring-0"
                        >
                            <Card.Content class="gap-4 p-6">
                                <Download
                                    class="size-5 text-primary-contrast"
                                    aria-hidden="true"
                                />
                                <div>
                                    <h3 class="text-base font-semibold">
                                        Save one or many
                                    </h3>
                                    <p
                                        class="mt-2 text-sm leading-relaxed text-muted-foreground"
                                    >
                                        Choose a single item or several and save
                                        them at original quality to your
                                        gallery.
                                    </p>
                                </div>
                            </Card.Content>
                        </Card.Root>
                    </li>
                    <li>
                        <Card.Root
                            class="h-full rounded-2xl border border-border bg-card shadow-none ring-0"
                        >
                            <Card.Content class="gap-4 p-6">
                                <Share
                                    class="size-5 text-primary-contrast"
                                    aria-hidden="true"
                                />
                                <div>
                                    <h3 class="text-base font-semibold">
                                        Share from the preview
                                    </h3>
                                    <p
                                        class="mt-2 text-sm leading-relaxed text-muted-foreground"
                                    >
                                        Preview a status, then share it directly
                                        without hunting through folders.
                                    </p>
                                </div>
                            </Card.Content>
                        </Card.Root>
                    </li>
                    <li>
                        <Card.Root
                            class="h-full rounded-2xl border border-border bg-card shadow-none ring-0"
                        >
                            <Card.Content class="gap-4 p-6">
                                <Bell
                                    class="size-5 text-primary-contrast"
                                    aria-hidden="true"
                                />
                                <div>
                                    <h3 class="text-base font-semibold">
                                        Alerts on your schedule
                                    </h3>
                                    <p
                                        class="mt-2 text-sm leading-relaxed text-muted-foreground"
                                    >
                                        Opt in to new-status notifications and
                                        set quiet hours when you want a break.
                                    </p>
                                </div>
                            </Card.Content>
                        </Card.Root>
                    </li>
                </ul>
            </div>
        </section>

        <section
            aria-labelledby="privacy-heading"
            class="border-t border-border"
        >
            <div class="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
                <div
                    class="grid gap-6 rounded-3xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-10"
                >
                    <div>
                        <ShieldCheck
                            class="size-6 text-primary-contrast"
                            aria-hidden="true"
                        />
                        <h2
                            id="privacy-heading"
                            class="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl"
                        >
                            Private by design
                        </h2>
                        <p
                            class="mt-3 text-base leading-relaxed text-muted-foreground"
                        >
                            The status folder you grant is the only status data
                            the app reads.
                        </p>
                    </div>
                    <div
                        class="flex flex-col gap-4 text-base leading-relaxed text-muted-foreground"
                    >
                        <p>
                            Status Saver has no server, account, or analytics.
                            Saved media goes to your public gallery only when
                            you tap Save or Share.
                        </p>
                        <p>
                            Saving works offline. The app uses the internet only
                            when you tap Check for updates to check for and
                            download a newer version from GitHub.
                        </p>
                    </div>
                </div>
            </div>
        </section>

        <section
            aria-labelledby="download-heading"
            class="border-t border-border"
        >
            <div class="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
                <div
                    class="flex flex-col gap-6 rounded-3xl border border-border bg-card p-6 sm:p-8 md:flex-row md:items-center md:justify-between"
                >
                    <div class="max-w-2xl">
                        <p
                            class="text-xs font-semibold uppercase tracking-[0.16em] text-primary-contrast"
                        >
                            For Android
                        </p>
                        <h2
                            id="download-heading"
                            class="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl"
                        >
                            Ready to keep the statuses you choose?
                        </h2>
                        <p
                            class="mt-3 text-base leading-relaxed text-muted-foreground"
                        >
                            Get the latest version from GitHub Releases. No No
                            account required. Just install and save.
                        </p>
                    </div>
                    <div class="flex shrink-0 flex-wrap items-center gap-4">
                        <Button
                            href={downloadUrl}
                            size="lg"
                            class="h-12 rounded-full px-6 hover:bg-primary-contrast focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                        >
                            <Download aria-hidden="true" />
                            Get latest release
                        </Button>
                        <a
                            href={releasesUrl}
                            class="inline-flex min-h-11 items-center gap-1 rounded-md text-sm font-medium text-foreground underline underline-offset-4 hover:text-primary-contrast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                        >
                            All releases
                            <ArrowUpRight class="size-4" aria-hidden="true" />
                        </a>
                    </div>
                </div>
            </div>
        </section>
    </main>

    <footer class="border-t border-border">
        <div
            class="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8"
        >
            <p>Status Saver is not affiliated with WhatsApp or Meta.</p>
            <div class="flex flex-wrap items-center gap-x-6 gap-y-2">
                <a
                    href={repoUrl}
                    class="inline-flex min-h-11 items-center gap-1 rounded-md text-foreground underline underline-offset-4 hover:text-primary-contrast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                    GitHub
                    <ArrowUpRight class="size-4" aria-hidden="true" />
                </a>
                <span class="inline-flex min-h-11 items-center">
                    Made for Android
                </span>
            </div>
        </div>
    </footer>
</div>
