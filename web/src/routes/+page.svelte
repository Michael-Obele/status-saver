<script lang="ts">
	import { ArrowUpRight, Download, ShieldCheck } from '@lucide/svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';

	const downloadUrl = 'https://github.com/Michael-Obele/status-saver/releases/latest';
	const releasesUrl = 'https://github.com/Michael-Obele/status-saver/releases';
	const repoUrl = 'https://github.com/Michael-Obele/status-saver';

	const steps = [
		'Open a status in WhatsApp.',
		'Find it in Status Saver.',
		"Tap Save. It's in your gallery."
	];

	const features = [
		{
			title: 'Save before they vanish',
			description: 'Keep a status as soon as you see it, before the 24-hour timer runs out.'
		},
		{
			title: 'New-status alerts',
			description: 'Get a quiet notification when someone posts a status. Set hours to mute it.'
		},
		{
			title: 'Works offline',
			description: 'Saving never needs a connection. It only talks to GitHub when you check for updates.'
		},
		{
			title: 'No account, no ads',
			description: 'Open the app and start saving. There is nothing to sign up for.'
		}
	];
</script>

<svelte:head>
	<title>Status Saver — Keep WhatsApp statuses on your phone</title>
</svelte:head>

<div class="min-h-screen flex flex-col">
	<header class="border-b border-border">
		<div class="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 sm:px-8">
			<a
				href="/"
				class="inline-flex min-h-11 items-center rounded-md text-lg font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
			>
				Status Saver
			</a>
			<nav aria-label="Main navigation">
				<Button
					href={downloadUrl}
					size="sm"
					class="h-11 rounded-full px-5 text-sm hover:bg-[#da7d59] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
				>
					<Download aria-hidden="true" />
					Download
				</Button>
			</nav>
		</div>
	</header>

	<main class="flex-1">
		<section class="mx-auto max-w-5xl px-5 pt-16 pb-20 sm:px-8 sm:pt-24 sm:pb-28">
			<p class="mb-4 text-sm font-medium text-primary">For Android</p>
			<h1 class="max-w-3xl text-4xl font-semibold tracking-tight leading-[1.12] sm:text-5xl">
				WhatsApp statuses disappear in a day. Keep the ones you want.
			</h1>
			<p class="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
				Status Saver saves statuses you open in WhatsApp straight to your gallery. Nothing leaves
				your phone.
			</p>
			<div class="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
				<Button
					href={downloadUrl}
					size="lg"
					class="h-12 rounded-full px-6 text-base hover:bg-[#da7d59] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
				>
					<Download aria-hidden="true" />
					Download for Android
				</Button>
				<a
					href={releasesUrl}
					class="inline-flex min-h-11 items-center rounded-md text-sm font-medium text-foreground underline underline-offset-4 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
				>
					All releases
				</a>
			</div>
		</section>

		<section aria-labelledby="how-it-works" class="border-t border-border">
			<div class="mx-auto max-w-5xl px-5 py-16 sm:px-8 sm:py-20">
				<h2 id="how-it-works" class="text-2xl font-semibold tracking-tight sm:text-3xl">
					How it works
				</h2>
				<ol class="mt-8 grid gap-4 sm:grid-cols-3">
					{#each steps as step, index (index)}
						<li>
							<Card.Root class="h-full rounded-xl border border-border bg-card shadow-none ring-0">
								<Card.Content class="gap-3">
									<span class="text-sm font-medium text-primary">{index + 1}</span>
									<p class="text-base leading-relaxed">{step}</p>
								</Card.Content>
							</Card.Root>
						</li>
					{/each}
				</ol>
			</div>
		</section>

		<section aria-labelledby="what-it-does" class="border-t border-border">
			<div class="mx-auto max-w-5xl px-5 py-16 sm:px-8 sm:py-20">
				<h2 id="what-it-does" class="text-2xl font-semibold tracking-tight sm:text-3xl">
					What it does
				</h2>
				<ul class="mt-8 grid gap-4 sm:grid-cols-2">
					{#each features as feature (feature.title)}
						<li>
							<Card.Root class="h-full rounded-xl border border-border bg-card shadow-none ring-0">
								<Card.Content class="gap-2">
									<h3 class="text-base font-semibold">{feature.title}</h3>
									<p class="text-sm leading-relaxed text-muted-foreground">
										{feature.description}
									</p>
								</Card.Content>
							</Card.Root>
						</li>
					{/each}
				</ul>
			</div>
		</section>

		<section aria-labelledby="privacy" class="border-t border-border">
			<div class="mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-20">
				<h2
					id="privacy"
					class="flex items-center gap-2.5 text-2xl font-semibold tracking-tight sm:text-3xl"
				>
					<ShieldCheck class="size-6 text-primary" aria-hidden="true" />
					Privacy
				</h2>
				<p class="mt-5 text-base leading-relaxed text-muted-foreground">
					There is no server and no account. Your files stay on your phone. The only time Status
					Saver uses the network is when you tap Check for updates to ask GitHub for a newer
					version.
				</p>
			</div>
		</section>
	</main>

	<footer class="border-t border-border">
		<div
			class="mx-auto flex max-w-5xl flex-col gap-4 px-5 py-10 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8"
		>
			<p>Status Saver is not affiliated with WhatsApp or Meta.</p>
			<div class="flex flex-wrap items-center gap-x-6 gap-y-2">
				<a
					href={repoUrl}
					class="inline-flex min-h-11 items-center gap-1 rounded-md text-foreground underline underline-offset-4 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
				>
					GitHub
					<ArrowUpRight class="size-4" aria-hidden="true" />
				</a>
				<span>Made for Android</span>
			</div>
		</div>
	</footer>
</div>
