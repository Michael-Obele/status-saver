# Status Saver for WhatsApp

An Android app that keeps the WhatsApp and WhatsApp Business statuses you have
already viewed. It reads the hidden `.Statuses` folder through Android's own
folder picker, shows the files in a grid, and saves the ones you choose to your
gallery at original quality. Light, dark and system themes that follow your
phone's wallpaper accent colour. Local only.

Not affiliated with WhatsApp or Meta.

## What it does

- Grant the status folder once with Android's picker, remembered across reboots.
- Pick up your phone's wallpaper accent colour for the Material theme.
- Browse photos, videos and voice notes, newest first, with filters.
- Preview in a pager, save one or many, share, and manage what you saved.
- Opt-in notifications when new status files appear, with quiet hours.
- No server, no account, no analytics. Internet access is used only to check for and download updates from GitHub when you tap Check for updates.

## Stack

- SvelteKit 3 + Svelte 5 (runes)
- Tailwind CSS 4 + material 3.23.15 (md3.io) Svelte components
- Capacitor 9 + Android, with one Kotlin plugin for SAF, media, gallery
  saving, state and background work

## Develop

```bash
bun install
bun run dev
```

The UI runs in a browser against a mock of the native bridge, so most work
needs no device. Final checks run on a phone: build the release APK, install
it, and use the app with a real status folder.

## Dev triggers

In `bun run dev`, a small flask button opens dev tools, and
`window.__statusSaver` exposes the same helpers (`seedDemo`, `resetDemo`,
`showToast`, `failNext`, `navigate`, `reload`, `info`). Example:
`await window.__statusSaver.seedDemo(); window.__statusSaver.reload("/saved")`.
None of this is included in production builds.

## Check and test

```bash
bun run check   # svelte-check
bun run test    # Vitest
```

## Build the Android shell

```bash
bun run build
bunx cap sync android
cd android && ./gradlew :app:assembleDebug
```

Kotlin unit tests:

```bash
cd android && ./gradlew :app:testDebugUnitTest
```

## Releases

Every push to `main` runs `.github/workflows/release.yml`, which:

- reads the conventional commits since the last tag (a `feat` bumps the minor
  version, a `!` or `BREAKING CHANGE` bumps the major, anything else bumps the
  patch) with `scripts/bump-version.mjs`;
- runs the checks and tests, builds and signs the APK;
- tags `v<version>`, pushes the version commit, and attaches
  `status-saver-<version>.apk` plus its `.sha256` to GitHub Releases.

`versionCode` is derived from `versionName` in `android/app/build.gradle`
(`major * 10000 + minor * 100 + patch`), so it never needs a manual bump.
Obtainium can follow the Releases page for updates.


## Where things live

```
src/lib/native/     the bridge, the browser mock and the error catalogue
src/lib/state/      Session and Library classes (runes)
src/lib/components/ material ui, app compositions, layout
src/routes/         onboarding, statuses, viewer, saved, settings
android/app/src/main/java/com/michaelobele/statusvault/
                    the Kotlin plugin and its saf, media, gallery, state,
                    work and notify packages
.github/workflows/  Release: version, signed APK, GitHub Releases
scripts/            bump-version.mjs, the semver bump the workflow calls
```

## Distribution

No Google Play and no IzzyOnDroid. Every push to main publishes a signed APK
on GitHub Releases (Obtainium can update it), with F-Droid as the
open-source store once the app is stable.

## Privacy

Data stays on the device. The only data touched is the status folder you grant.
Saved media goes to the public gallery only when you tap Save or Share.
